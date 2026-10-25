import { fromB64url, randomBytes, toB64url } from "./crypto";

/**
 * Verrouillage par le téléphone (empreinte, Face ID, code PIN) via WebAuthn.
 *
 * - Si l'authentificateur prend en charge l'extension PRF, il renvoie un secret stable
 *   qui sert à dériver la clé de chiffrement du coffre : sans le déverrouillage du
 *   téléphone, le coffre est indéchiffrable.
 * - Sinon (anciens navigateurs), on fait un « verrou » : la vérification de l'utilisateur
 *   est exigée avant d'ouvrir le coffre, chiffré par une clé locale non exportable.
 */

export interface DeviceLock {
  credentialId: string; // base64url
  salt: string; // base64url, sel PRF
  prf: boolean;
}

export class WebAuthnError extends Error {}

export async function isDeviceLockAvailable(): Promise<boolean> {
  try {
    return (
      window.isSecureContext &&
      typeof PublicKeyCredential !== "undefined" &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch {
    return false;
  }
}

function prfResult(cred: PublicKeyCredential): ArrayBuffer | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ext = cred.getClientExtensionResults() as any;
  const first = ext?.prf?.results?.first;
  return first ? (first as ArrayBuffer) : null;
}

function mapError(e: unknown): never {
  const name = (e as Error)?.name;
  if (name === "NotAllowedError" || name === "AbortError") throw new WebAuthnError("cancelled");
  if (name === "InvalidStateError") throw new WebAuthnError("already_registered");
  throw new WebAuthnError("failed");
}

/** Vérifie l'utilisateur et renvoie le secret PRF s'il est disponible. */
export async function assertDevice(lock: Pick<DeviceLock, "credentialId" | "salt">): Promise<ArrayBuffer | null> {
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32) as BufferSource,
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: fromB64url(lock.credentialId) as BufferSource }],
        userVerification: "required",
        timeout: 60_000,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        extensions: { prf: { eval: { first: fromB64url(lock.salt) } } } as any,
      },
    })) as PublicKeyCredential | null;
  } catch (e) {
    mapError(e);
  }
  if (!cred) throw new WebAuthnError("failed");
  return prfResult(cred);
}

/** Crée l'identifiant lié au téléphone. Renvoie le verrou et, si possible, le secret PRF. */
export async function registerDevice(): Promise<{ lock: DeviceLock; prfOutput: ArrayBuffer | null }> {
  const salt = randomBytes(32);
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        rp: { name: "IBAuth", id: location.hostname },
        user: { id: randomBytes(16) as BufferSource, name: "IBAuth", displayName: "IBAuth · coffre 2FA" },
        challenge: randomBytes(32) as BufferSource,
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred",
        },
        attestation: "none",
        timeout: 60_000,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        extensions: { prf: { eval: { first: salt } } } as any,
      },
    })) as PublicKeyCredential | null;
  } catch (e) {
    mapError(e);
  }
  if (!cred) throw new WebAuthnError("failed");

  const lock: DeviceLock = { credentialId: toB64url(cred.rawId), salt: toB64url(salt), prf: false };
  let prfOutput = prfResult(cred);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const enabled = (cred.getClientExtensionResults() as any)?.prf?.enabled;
  // Beaucoup de plateformes ne renvoient le secret PRF qu'à l'authentification : on la fait tout de suite.
  if (!prfOutput && enabled !== false) prfOutput = await assertDevice(lock);
  lock.prf = !!prfOutput;
  return { lock, prfOutput };
}
