const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Normalise une clé saisie à la main : espaces, tirets, minuscules et padding sont tolérés. */
export function normalizeBase32(input: string): string {
  return input.toUpperCase().replace(/[\s\-_]/g, "").replace(/=+$/g, "");
}

export function isValidBase32(input: string): boolean {
  const s = normalizeBase32(input);
  return s.length >= 8 && /^[A-Z2-7]+$/.test(s);
}

export function base32Decode(input: string): Uint8Array {
  const s = normalizeBase32(input);
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of s) {
    const idx = ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error("invalid_base32");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
