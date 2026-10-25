import { create } from "zustand";
import { generateLocalKey, keyFromPrf, open, seal, type Sealed } from "../lib/crypto";
import { kv, requestPersistence } from "../lib/db";
import { clearOtpCache } from "../lib/otp";
import { entryFingerprint, newId, type NewEntry, type OtpEntry } from "../lib/types";
import { assertDevice, registerDevice, type DeviceLock } from "../lib/webauthn";

export type Mode = "none" | "device";
export type Lang = "fr" | "en";

export interface Settings {
  lang: Lang;
  /** Délai avant verrouillage quand l'app passe en arrière-plan (mode téléphone). 0 = immédiat. */
  autoLockSeconds: number;
  lastBackupAt?: number;
}

interface Config {
  v: 1;
  mode: Mode;
  device?: DeviceLock;
  /** Clé AES non exportable : mode sans verrouillage, ou mode téléphone sans PRF. */
  localKey?: CryptoKey;
  settings: Settings;
}

type Status = "loading" | "onboarding" | "locked" | "unlocked" | "unsupported";

interface VaultState {
  status: Status;
  mode: Mode;
  prf: boolean;
  settings: Settings;
  entries: OtpEntry[];
  init(): Promise<void>;
  setup(mode: Mode): Promise<void>;
  unlock(): Promise<void>;
  lock(): void;
  addEntries(list: NewEntry[]): Promise<{ added: number; skipped: number }>;
  updateEntry(id: string, patch: Partial<Pick<OtpEntry, "issuer" | "label">>): Promise<void>;
  removeEntry(id: string): Promise<void>;
  nextHotp(id: string): Promise<void>;
  changeMode(mode: Mode): Promise<void>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  reset(): Promise<void>;
}

const VAULT_AAD = "ibauth-vault:v1";
const defaultLang = (): Lang => (navigator.language?.toLowerCase().startsWith("fr") ? "fr" : "en");

// La clé du coffre ne vit qu'en mémoire, jamais dans l'état React ni sur le disque.
let vaultKey: CryptoKey | null = null;
let config: Config | null = null;

async function writeVault(entries: OtpEntry[], key: CryptoKey, cfg?: Config) {
  const sealed = await seal(key, JSON.stringify(entries), VAULT_AAD);
  await kv.setMany(cfg ? { vault: sealed, config: cfg } : { vault: sealed });
}

async function readVault(key: CryptoKey): Promise<OtpEntry[]> {
  const sealed = await kv.get<Sealed>("vault");
  if (!sealed) return [];
  return JSON.parse(await open(key, sealed, VAULT_AAD));
}

/** Prépare la clé pour un mode donné (crée l'identifiant téléphone si besoin). */
async function prepareMode(mode: Mode): Promise<{ key: CryptoKey; device?: DeviceLock; localKey?: CryptoKey }> {
  if (mode === "none") {
    const localKey = await generateLocalKey();
    return { key: localKey, localKey };
  }
  const { lock, prfOutput } = await registerDevice();
  if (lock.prf && prfOutput) return { key: await keyFromPrf(prfOutput), device: lock };
  const localKey = await generateLocalKey();
  return { key: localKey, device: lock, localKey };
}

export const useVault = create<VaultState>((set, get) => ({
  status: "loading",
  mode: "none",
  prf: false,
  settings: { lang: defaultLang(), autoLockSeconds: 30 },
  entries: [],

  async init() {
    if (!window.indexedDB || !crypto?.subtle) return set({ status: "unsupported" });
    try {
      config = (await kv.get<Config>("config")) ?? null;
    } catch {
      return set({ status: "unsupported" });
    }
    if (!config) return set({ status: "onboarding" });
    set({ mode: config.mode, prf: !!config.device?.prf, settings: config.settings });
    if (config.mode === "none") {
      vaultKey = config.localKey!;
      set({ entries: await readVault(vaultKey), status: "unlocked" });
    } else set({ status: "locked" });
  },

  async setup(mode) {
    const prepared = await prepareMode(mode);
    config = {
      v: 1,
      mode,
      device: prepared.device,
      localKey: prepared.localKey,
      settings: get().settings,
    };
    vaultKey = prepared.key;
    await writeVault([], vaultKey, config);
    void requestPersistence();
    set({ mode, prf: !!prepared.device?.prf, entries: [], status: "unlocked" });
  },

  async unlock() {
    if (!config) return;
    if (config.mode === "none") {
      vaultKey = config.localKey!;
    } else {
      const out = await assertDevice(config.device!);
      if (config.device!.prf) {
        if (!out) throw new Error("prf_missing");
        vaultKey = await keyFromPrf(out);
      } else vaultKey = config.localKey!;
    }
    set({ entries: await readVault(vaultKey), status: "unlocked" });
  },

  lock() {
    if (get().mode !== "device") return;
    vaultKey = null;
    clearOtpCache();
    set({ entries: [], status: "locked" });
  },

  async addEntries(list) {
    const current = get().entries;
    const seen = new Set(current.map(entryFingerprint));
    const added: OtpEntry[] = [];
    for (const e of list) {
      const fp = entryFingerprint(e);
      if (seen.has(fp)) continue;
      seen.add(fp);
      added.push({ ...e, id: newId(), createdAt: Date.now() });
    }
    if (added.length) {
      const entries = [...current, ...added];
      await writeVault(entries, vaultKey!);
      set({ entries });
    }
    return { added: added.length, skipped: list.length - added.length };
  },

  async updateEntry(id, patch) {
    const entries = get().entries.map((e) => (e.id === id ? { ...e, ...patch } : e));
    await writeVault(entries, vaultKey!);
    set({ entries });
  },

  async removeEntry(id) {
    const entries = get().entries.filter((e) => e.id !== id);
    await writeVault(entries, vaultKey!);
    set({ entries });
  },

  async nextHotp(id) {
    const entries = get().entries.map((e) => (e.id === id ? { ...e, counter: e.counter + 1 } : e));
    await writeVault(entries, vaultKey!);
    set({ entries });
  },

  async changeMode(mode) {
    if (!config || !vaultKey) return;
    const prepared = await prepareMode(mode);
    const next: Config = { ...config, mode, device: prepared.device, localKey: prepared.localKey };
    await writeVault(get().entries, prepared.key, next);
    config = next;
    vaultKey = prepared.key;
    set({ mode, prf: !!prepared.device?.prf });
  },

  async updateSettings(patch) {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    if (config) {
      config = { ...config, settings };
      await kv.set("config", config);
    }
  },

  async reset() {
    await kv.clear();
    config = null;
    vaultKey = null;
    clearOtpCache();
    set({ status: "onboarding", entries: [], mode: "none", prf: false });
  },
}));
