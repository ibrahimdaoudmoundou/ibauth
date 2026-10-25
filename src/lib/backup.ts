import { PBKDF2_ITERATIONS, fromB64, keyFromPassphrase, open, randomBytes, seal, toB64 } from "./crypto";
import { isMigrationUri, parseMigrationUri } from "./migration";
import { parseOtpauthUri } from "./otpauth";
import type { NewEntry, OtpEntry } from "./types";

/** Format de sauvegarde IBAuth (.ibauth), chiffré par une phrase de passe. */
export interface BackupFile {
  format: "ibauth-backup";
  version: 1;
  app: "IBAuth";
  createdAt: string;
  count: number;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  cipher: { name: "AES-GCM"; iv: string };
  data: string;
}

const AAD = "ibauth-backup:v1";

export class BackupError extends Error {}

function strip(e: OtpEntry | NewEntry): NewEntry {
  const { type, issuer, label, secret, algorithm, digits, period, counter } = e;
  return { type, issuer, label, secret, algorithm, digits, period, counter };
}

export async function createBackup(entries: OtpEntry[], passphrase: string): Promise<BackupFile> {
  const salt = randomBytes(16);
  const key = await keyFromPassphrase(passphrase, salt, PBKDF2_ITERATIONS);
  const payload = JSON.stringify({ entries: entries.map(strip) });
  const sealed = await seal(key, payload, AAD);
  return {
    format: "ibauth-backup",
    version: 1,
    app: "IBAuth",
    createdAt: new Date().toISOString(),
    count: entries.length,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations: PBKDF2_ITERATIONS, salt: toB64(salt) },
    cipher: { name: "AES-GCM", iv: sealed.iv },
    data: sealed.ct,
  };
}

export function isEncryptedBackup(text: string): boolean {
  try {
    return JSON.parse(text)?.format === "ibauth-backup";
  } catch {
    return false;
  }
}

function validEntry(e: unknown): e is NewEntry {
  const x = e as NewEntry;
  return (
    !!x &&
    (x.type === "totp" || x.type === "hotp") &&
    typeof x.secret === "string" &&
    typeof x.label === "string" &&
    typeof x.issuer === "string" &&
    ["SHA1", "SHA256", "SHA512"].includes(x.algorithm) &&
    [6, 7, 8].includes(x.digits) &&
    Number.isInteger(x.period) &&
    Number.isInteger(x.counter)
  );
}

export async function readBackup(text: string, passphrase: string): Promise<NewEntry[]> {
  let file: BackupFile;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError("invalid_file");
  }
  if (file.format !== "ibauth-backup" || file.version !== 1) throw new BackupError("invalid_file");
  const iterations = file.kdf?.iterations;
  if (!Number.isInteger(iterations) || iterations < 100_000 || iterations > 10_000_000)
    throw new BackupError("invalid_file");
  const key = await keyFromPassphrase(passphrase, fromB64(file.kdf.salt), iterations);
  let json: string;
  try {
    json = await open(key, { iv: file.cipher.iv, ct: file.data }, AAD);
  } catch {
    throw new BackupError("wrong_passphrase");
  }
  const entries = JSON.parse(json)?.entries;
  if (!Array.isArray(entries)) throw new BackupError("invalid_file");
  return entries.filter(validEntry).map(strip);
}

/** Fichiers texte d'autres applis : une ligne otpauth:// (ou otpauth-migration://) par compte. */
export function readUriList(text: string): NewEntry[] {
  const out: NewEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    const l = line.trim();
    if (!l) continue;
    try {
      if (isMigrationUri(l)) out.push(...parseMigrationUri(l));
      else if (l.toLowerCase().startsWith("otpauth://")) out.push(parseOtpauthUri(l));
    } catch {
      /* ligne ignorée */
    }
  }
  return out;
}

export function backupFileName(): string {
  return `ibauth-sauvegarde-${new Date().toISOString().slice(0, 10)}.ibauth`;
}
