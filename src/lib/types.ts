export type Algorithm = "SHA1" | "SHA256" | "SHA512";
export type OtpType = "totp" | "hotp";

/** Un compte 2FA tel qu'il est stocké (chiffré) dans le coffre. */
export interface OtpEntry {
  id: string;
  type: OtpType;
  issuer: string;
  label: string;
  /** Clé secrète en base32 normalisée. */
  secret: string;
  algorithm: Algorithm;
  digits: number;
  /** Période TOTP en secondes. */
  period: number;
  /** Compteur HOTP. */
  counter: number;
  createdAt: number;
}

export type NewEntry = Omit<OtpEntry, "id" | "createdAt">;

export function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Deux comptes sont identiques s'ils partagent le même secret, émetteur et identifiant. */
export function entryFingerprint(e: Pick<OtpEntry, "secret" | "issuer" | "label">): string {
  return `${e.secret}|${e.issuer.toLowerCase()}|${e.label.toLowerCase()}`;
}
