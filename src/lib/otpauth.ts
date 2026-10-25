import { isValidBase32, normalizeBase32 } from "./base32";
import type { Algorithm, NewEntry, OtpType } from "./types";

export class OtpParseError extends Error {}

function parseAlgorithm(v: string | null): Algorithm {
  const a = (v ?? "SHA1").toUpperCase().replace("-", "");
  if (a === "SHA1" || a === "SHA256" || a === "SHA512") return a;
  throw new OtpParseError("unsupported_algorithm");
}

/**
 * Lit un lien otpauth:// (format Google « Key Uri », utilisé par Keycloak/IBKeys) :
 * otpauth://totp/Emetteur:compte?secret=XXXX&issuer=Emetteur&algorithm=SHA1&digits=6&period=30
 */
export function parseOtpauthUri(uri: string): NewEntry {
  let url: URL;
  try {
    url = new URL(uri.trim());
  } catch {
    throw new OtpParseError("invalid_uri");
  }
  if (url.protocol !== "otpauth:") throw new OtpParseError("invalid_uri");

  // Selon le navigateur, le type est dans host ("totp") ou en tête de pathname ("//totp/...").
  let rest = `${url.host}${url.pathname}`.replace(/^\/+/, "");
  const slash = rest.indexOf("/");
  const type = (slash === -1 ? rest : rest.slice(0, slash)).toLowerCase() as OtpType;
  rest = slash === -1 ? "" : rest.slice(slash + 1);
  if (type !== "totp" && type !== "hotp") throw new OtpParseError("unsupported_type");

  const labelRaw = decodeURIComponent(rest);
  const p = url.searchParams;
  const secret = normalizeBase32(p.get("secret") ?? "");
  if (!isValidBase32(secret)) throw new OtpParseError("invalid_secret");

  let issuer = (p.get("issuer") ?? "").trim();
  let label = labelRaw.trim();
  const colon = labelRaw.indexOf(":");
  if (colon !== -1) {
    const prefix = labelRaw.slice(0, colon).trim();
    label = labelRaw.slice(colon + 1).trim();
    if (!issuer) issuer = prefix;
  }

  const digits = Number(p.get("digits") ?? 6);
  const period = Number(p.get("period") ?? 30);
  if (![6, 7, 8].includes(digits)) throw new OtpParseError("unsupported_digits");
  if (!Number.isInteger(period) || period < 1 || period > 600) throw new OtpParseError("invalid_period");

  const counter = Number(p.get("counter") ?? 0);
  if (type === "hotp" && (!Number.isInteger(counter) || counter < 0)) throw new OtpParseError("invalid_counter");

  return {
    type,
    issuer,
    label,
    secret,
    algorithm: parseAlgorithm(p.get("algorithm")),
    digits,
    period,
    counter: type === "hotp" ? counter : 0,
  };
}

export function buildOtpauthUri(e: NewEntry): string {
  const name = e.issuer ? `${e.issuer}:${e.label}` : e.label;
  const params = new URLSearchParams({ secret: e.secret, algorithm: e.algorithm, digits: String(e.digits) });
  if (e.issuer) params.set("issuer", e.issuer);
  if (e.type === "totp") params.set("period", String(e.period));
  else params.set("counter", String(e.counter));
  return `otpauth://${e.type}/${encodeURIComponent(name)}?${params.toString()}`;
}
