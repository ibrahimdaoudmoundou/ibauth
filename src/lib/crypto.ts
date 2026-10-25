/** Utilitaires Web Crypto : AES-256-GCM, PBKDF2 (sauvegardes) et HKDF (clé issue de WebAuthn PRF). */

export const enc = new TextEncoder();
export const dec = new TextDecoder();

export function randomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

export function toB64(bytes: Uint8Array | ArrayBuffer): string {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

export function toB64url(bytes: Uint8Array | ArrayBuffer): string {
  return toB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64url(s: string): Uint8Array {
  const b = s.replace(/-/g, "+").replace(/_/g, "/");
  return fromB64(b + "===".slice((b.length + 3) % 4));
}

/** Clé locale non exportable : elle ne peut jamais être lue, seulement utilisée par ce navigateur. */
export function generateLocalKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export interface Sealed {
  iv: string;
  ct: string;
}

export async function seal(key: CryptoKey, plaintext: string, aad?: string): Promise<Sealed> {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource, ...(aad ? { additionalData: enc.encode(aad) } : {}) },
    key,
    enc.encode(plaintext),
  );
  return { iv: toB64(iv), ct: toB64(ct) };
}

export async function open(key: CryptoKey, sealed: Sealed, aad?: string): Promise<string> {
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64(sealed.iv) as BufferSource, ...(aad ? { additionalData: enc.encode(aad) } : {}) },
    key,
    fromB64(sealed.ct) as BufferSource,
  );
  return dec.decode(pt);
}

export const PBKDF2_ITERATIONS = 600_000;

export async function keyFromPassphrase(passphrase: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS) {
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase.normalize("NFKC")), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Dérive la clé du coffre à partir du secret PRF renvoyé par l'authentificateur du téléphone. */
export async function keyFromPrf(prfOutput: ArrayBuffer | Uint8Array) {
  const base = await crypto.subtle.importKey("raw", prfOutput as BufferSource, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("IBAuth vault v1") as BufferSource, info: enc.encode("vault-key") as BufferSource },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
