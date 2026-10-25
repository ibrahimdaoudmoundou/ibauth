import { base32Decode } from "./base32";
import type { Algorithm, OtpEntry } from "./types";

const HASH: Record<Algorithm, string> = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" };
const keyCache = new Map<string, Promise<CryptoKey>>();

function hmacKey(secret: string, algorithm: Algorithm): Promise<CryptoKey> {
  const id = `${algorithm}:${secret}`;
  let p = keyCache.get(id);
  if (!p) {
    const raw = base32Decode(secret);
    p = crypto.subtle.importKey("raw", raw as BufferSource, { name: "HMAC", hash: HASH[algorithm] }, false, ["sign"]);
    keyCache.set(id, p);
  }
  return p;
}

/** Vide le cache des clés HMAC (au verrouillage du coffre). */
export function clearOtpCache() {
  keyCache.clear();
}

/** HOTP — RFC 4226. */
export async function hotp(secret: string, counter: number, algorithm: Algorithm = "SHA1", digits = 6): Promise<string> {
  const key = await hmacKey(secret, algorithm);
  const msg = new ArrayBuffer(8);
  const view = new DataView(msg);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const offset = sig[sig.length - 1] & 0x0f;
  const bin =
    ((sig[offset] & 0x7f) << 24) | (sig[offset + 1] << 16) | (sig[offset + 2] << 8) | sig[offset + 3];
  return (bin % 10 ** digits).toString().padStart(digits, "0");
}

/** TOTP — RFC 6238. */
export function totp(secret: string, timeMs: number, period = 30, algorithm: Algorithm = "SHA1", digits = 6) {
  return hotp(secret, Math.floor(timeMs / 1000 / period), algorithm, digits);
}

export function codeFor(entry: OtpEntry, timeMs: number): Promise<string> {
  return entry.type === "hotp"
    ? hotp(entry.secret, entry.counter, entry.algorithm, entry.digits)
    : totp(entry.secret, timeMs, entry.period, entry.algorithm, entry.digits);
}

/** Secondes restantes avant le prochain code TOTP. */
export function secondsLeft(period: number, timeMs: number): number {
  return period - (Math.floor(timeMs / 1000) % period);
}

/** "123456" → "123 456", "12345678" → "1234 5678". */
export function formatCode(code: string): string {
  if (code.length === 6) return `${code.slice(0, 3)} ${code.slice(3)}`;
  if (code.length === 8) return `${code.slice(0, 4)} ${code.slice(4)}`;
  return code;
}
