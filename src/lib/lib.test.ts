import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode } from "./base32";
import { createBackup, readBackup, readUriList } from "./backup";
import { parseMigrationUri } from "./migration";
import { hotp, totp } from "./otp";
import { buildOtpauthUri, parseOtpauthUri } from "./otpauth";
import type { OtpEntry } from "./types";

const ascii = (s: string) => base32Encode(new TextEncoder().encode(s));

describe("base32", () => {
  it("aller-retour", () => {
    const b = crypto.getRandomValues(new Uint8Array(37));
    expect(base32Decode(base32Encode(b))).toEqual(b);
  });
  it("tolère espaces et minuscules (clé affichée par Keycloak)", () => {
    expect(base32Decode("jbsw y3dp ehpk 3pxp")).toEqual(base32Decode("JBSWY3DPEHPK3PXP"));
  });
});

describe("HOTP RFC 4226", () => {
  const s = ascii("12345678901234567890");
  const expected = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"];
  it.each(expected.map((c, i) => [i, c]))("compteur %i", async (i, c) => {
    expect(await hotp(s, i as number)).toBe(c);
  });
});

describe("TOTP RFC 6238", () => {
  const s1 = ascii("12345678901234567890");
  const s256 = ascii("12345678901234567890123456789012");
  const s512 = ascii("1234567890123456789012345678901234567890123456789012345678901234");
  const cases: [number, string, string, string][] = [
    [59, "94287082", "46119246", "90693936"],
    [1111111109, "07081804", "68084774", "25091201"],
    [1234567890, "89005924", "91819424", "93441116"],
    [20000000000, "65353130", "77737706", "47863826"],
  ];
  it.each(cases)("t=%i", async (t, a, b, c) => {
    expect(await totp(s1, t * 1000, 30, "SHA1", 8)).toBe(a);
    expect(await totp(s256, t * 1000, 30, "SHA256", 8)).toBe(b);
    expect(await totp(s512, t * 1000, 30, "SHA512", 8)).toBe(c);
  });
});

describe("otpauth://", () => {
  it("lit un QR Keycloak / IBKeys", () => {
    const e = parseOtpauthUri(
      "otpauth://totp/ibtech:ibrahim?secret=JBSWY3DPEHPK3PXP&digits=6&algorithm=SHA1&issuer=ibtech&period=30",
    );
    expect(e).toMatchObject({ type: "totp", issuer: "ibtech", label: "ibrahim", digits: 6, period: 30, algorithm: "SHA1" });
  });
  it("gère les libellés encodés et HmacSHA256", () => {
    const e = parseOtpauthUri("otpauth://totp/IB%20Keys%3Ajean%40ibtech.click?secret=JBSWY3DPEHPK3PXP&algorithm=SHA256&digits=8");
    expect(e).toMatchObject({ issuer: "IB Keys", label: "jean@ibtech.click", algorithm: "SHA256", digits: 8 });
  });
  it("HOTP avec compteur", () => {
    const e = parseOtpauthUri("otpauth://hotp/X:y?secret=JBSWY3DPEHPK3PXP&counter=5");
    expect(e).toMatchObject({ type: "hotp", counter: 5 });
  });
  it("refuse un secret invalide", () => {
    expect(() => parseOtpauthUri("otpauth://totp/a?secret=!!")).toThrow();
    expect(() => parseOtpauthUri("https://evil.example")).toThrow();
  });
  it("aller-retour build/parse", () => {
    const e = parseOtpauthUri("otpauth://totp/IBKeys:moi?secret=JBSWY3DPEHPK3PXP&issuer=IBKeys");
    expect(parseOtpauthUri(buildOtpauthUri(e))).toEqual(e);
  });
});

// Encodeur protobuf minimal pour fabriquer un QR de transfert Google Authenticator.
function varint(n: number): number[] {
  const out: number[] = [];
  while (n > 127) {
    out.push((n & 0x7f) | 0x80);
    n = Math.floor(n / 128);
  }
  out.push(n);
  return out;
}
function field(no: number, value: number | Uint8Array | string): number[] {
  if (typeof value === "number") return [...varint(no * 8), ...varint(value)];
  const b = typeof value === "string" ? new TextEncoder().encode(value) : value;
  return [...varint(no * 8 + 2), ...varint(b.length), ...b];
}

describe("otpauth-migration:// (Google Authenticator)", () => {
  it("décode plusieurs comptes", () => {
    const secret = new TextEncoder().encode("12345678901234567890");
    const otp1 = new Uint8Array([...field(1, secret), ...field(2, "Google:moi@gmail.com"), ...field(3, "Google"), ...field(4, 1), ...field(5, 1), ...field(6, 2)]);
    const otp2 = new Uint8Array([...field(1, secret), ...field(2, "compte"), ...field(4, 2), ...field(5, 2), ...field(6, 1), ...field(7, 42)]);
    const payload = new Uint8Array([...field(1, otp1), ...field(1, otp2), ...field(2, 1), ...field(3, 1)]);
    const data = encodeURIComponent(btoa(String.fromCharCode(...payload)));
    const list = parseMigrationUri(`otpauth-migration://offline?data=${data}`);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ issuer: "Google", label: "moi@gmail.com", type: "totp", digits: 6, secret: ascii("12345678901234567890") });
    expect(list[1]).toMatchObject({ label: "compte", type: "hotp", counter: 42, algorithm: "SHA256", digits: 8 });
  });
});

describe("sauvegarde chiffrée", () => {
  const entry: OtpEntry = {
    id: "x", createdAt: 1, type: "totp", issuer: "IBKeys", label: "moi", secret: "JBSWY3DPEHPK3PXP",
    algorithm: "SHA1", digits: 6, period: 30, counter: 0,
  };
  it("aller-retour et mauvaise phrase de passe", async () => {
    const file = await createBackup([entry], "phrase très secrète");
    expect(JSON.stringify(file)).not.toContain("JBSWY3DP");
    const back = await readBackup(JSON.stringify(file), "phrase très secrète");
    expect(back[0]).toMatchObject({ issuer: "IBKeys", secret: "JBSWY3DPEHPK3PXP" });
    await expect(readBackup(JSON.stringify(file), "mauvaise")).rejects.toThrow("wrong_passphrase");
  }, 30_000);
  it("liste de liens otpauth", () => {
    expect(readUriList("otpauth://totp/A:b?secret=JBSWY3DPEHPK3PXP\n\nfoo\n")).toHaveLength(1);
  });
});
