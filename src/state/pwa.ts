import { create } from "zustand";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaState {
  installEvent: InstallPrompt | null;
  installed: boolean;
  needRefresh: boolean;
  update: (() => void) | null;
  /** Lance l'installation native. Renvoie true si la personne a accepté. */
  install(): Promise<boolean>;
}

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  window.matchMedia("(display-mode: window-controls-overlay)").matches ||
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (navigator as any).standalone === true;

export const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const isAndroid = () => /android/i.test(navigator.userAgent);

export const usePwa = create<PwaState>((set, get) => ({
  installEvent: null,
  installed: isStandalone(),
  needRefresh: false,
  update: null,
  async install() {
    const ev = get().installEvent;
    if (!ev) return false;
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    set({ installEvent: null, installed: outcome === "accepted" });
    return outcome === "accepted";
  },
}));

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  usePwa.setState({ installEvent: e as InstallPrompt });
});
window.addEventListener("appinstalled", () => usePwa.setState({ installEvent: null, installed: true }));

/* Mémorise un refus pour ne pas reproposer l'installation à chaque ouverture (7 jours). */
const KEY = "ibauth:install-dismissed";
const SNOOZE = 7 * 24 * 3600 * 1000;

export function installDismissedRecently(): boolean {
  try {
    return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < SNOOZE;
  } catch {
    return false;
  }
}

export function dismissInstall() {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* stockage indisponible */
  }
}
