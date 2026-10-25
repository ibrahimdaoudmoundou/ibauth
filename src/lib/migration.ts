import { base32Encode } from "./base32";
import { OtpParseError } from "./otpauth";
import type { Algorithm, NewEntry } from "./types";

/**
 * Décode les QR codes d'export de Google Authenticator :
 * otpauth-migration://offline?data=<protobuf en base64>
 *
 * MigrationPayload { repeated OtpParameters otp_parameters = 1; int32 version = 2;
 *   int32 batch_size = 3; int32 batch_index = 4; int32 batch_id = 5; }
 * OtpParameters { bytes secret = 1; string name = 2; string issuer = 3; Algorithm algorithm = 4;
 *   DigitCount digits = 5; OtpType type = 6; int64 counter = 7; }
 */

class Reader {
  pos = 0;
  constructor(private buf: Uint8Array) {}
  get done() {
    return this.pos >= this.buf.length;
  }
  varint(): number {
    let result = 0;
    let mul = 1;
    for (let i = 0; i < 10; i++) {
      if (this.pos >= this.buf.length) throw new OtpParseError("invalid_migration");
      const b = this.buf[this.pos++];
      result += (b & 0x7f) * mul;
      if ((b & 0x80) === 0) return result;
      mul *= 128;
    }
    throw new OtpParseError("invalid_migration");
  }
  bytes(): Uint8Array {
    const len = this.varint();
    if (this.pos + len > this.buf.length) throw new OtpParseError("invalid_migration");
    const out = this.buf.subarray(this.pos, this.pos + len);
    this.pos += len;
    return out;
  }
  skip(wire: number) {
    if (wire === 0) this.varint();
    else if (wire === 2) this.bytes();
    else if (wire === 1) this.pos += 8;
    else if (wire === 5) this.pos += 4;
    else throw new OtpParseError("invalid_migration");
  }
}

const ALGOS: Record<number, Algorithm> = { 0: "SHA1", 1: "SHA1", 2: "SHA256", 3: "SHA512" };
const dec = new TextDecoder();

function parseOtp(buf: Uint8Array): NewEntry | null {
  const r = new Reader(buf);
  let secret: Uint8Array = new Uint8Array();
  let name = "";
  let issuer = "";
  let algo = 1;
  let digits = 1;
  let type = 2;
  let counter = 0;
  while (!r.done) {
    const tag = r.varint();
    const field = Math.floor(tag / 8);
    const wire = tag & 7;
    if (field === 1 && wire === 2) secret = r.bytes();
    else if (field === 2 && wire === 2) name = dec.decode(r.bytes());
    else if (field === 3 && wire === 2) issuer = dec.decode(r.bytes());
    else if (field === 4 && wire === 0) algo = r.varint();
    else if (field === 5 && wire === 0) digits = r.varint();
    else if (field === 6 && wire === 0) type = r.varint();
    else if (field === 7 && wire === 0) counter = r.varint();
    else r.skip(wire);
  }
  const algorithm = ALGOS[algo];
  if (!algorithm || secret.length === 0) return null; // MD5 et entrées vides : ignorées
  let label = name;
  const colon = name.indexOf(":");
  if (colon !== -1) {
    if (!issuer) issuer = name.slice(0, colon).trim();
    label = name.slice(colon + 1).trim();
  }
  const isHotp = type === 1;
  return {
    type: isHotp ? "hotp" : "totp",
    issuer,
    label,
    secret: base32Encode(secret),
    algorithm,
    digits: digits === 2 ? 8 : 6,
    period: 30,
    counter: isHotp ? counter : 0,
  };
}

function base64ToBytes(b64: string): Uint8Array {
  const s = b64.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
  const bin = atob(s + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function isMigrationUri(text: string) {
  return text.trim().toLowerCase().startsWith("otpauth-migration://");
}

export function parseMigrationUri(uri: string): NewEntry[] {
  let data: string | null;
  try {
    data = new URL(uri.trim()).searchParams.get("data");
  } catch {
    throw new OtpParseError("invalid_migration");
  }
  if (!data) throw new OtpParseError("invalid_migration");
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(data);
  } catch {
    throw new OtpParseError("invalid_migration");
  }
  const r = new Reader(bytes);
  const entries: NewEntry[] = [];
  while (!r.done) {
    const tag = r.varint();
    const field = Math.floor(tag / 8);
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      const e = parseOtp(r.bytes());
      if (e) entries.push(e);
    } else r.skip(wire);
  }
  if (entries.length === 0) throw new OtpParseError("invalid_migration");
  return entries;
}
