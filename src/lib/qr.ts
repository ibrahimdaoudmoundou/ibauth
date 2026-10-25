import { isMigrationUri, parseMigrationUri } from "./migration";
import { OtpParseError, parseOtpauthUri } from "./otpauth";
import type { NewEntry } from "./types";

/** Transforme le contenu d'un QR code en comptes 2FA. */
export function entriesFromText(text: string): NewEntry[] {
  const s = text.trim();
  if (isMigrationUri(s)) return parseMigrationUri(s);
  if (s.toLowerCase().startsWith("otpauth://")) return [parseOtpauthUri(s)];
  throw new OtpParseError("not_otp");
}

type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
let detector: Detector | null | undefined;

async function nativeDetector(): Promise<Detector | null> {
  if (detector !== undefined) return detector;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const BD = (globalThis as any).BarcodeDetector;
    detector = BD && (await BD.getSupportedFormats()).includes("qr_code") ? new BD({ formats: ["qr_code"] }) : null;
  } catch {
    detector = null;
  }
  return detector ?? null;
}

/** Lit un QR code sur un canvas (détecteur natif si disponible, sinon jsQR). */
export async function decodeCanvas(canvas: HTMLCanvasElement, thorough = false): Promise<string | null> {
  const native = await nativeDetector();
  if (native) {
    try {
      const found = await native.detect(canvas);
      if (found[0]?.rawValue) return found[0].rawValue;
    } catch {
      /* repli sur jsQR */
    }
  }
  const { default: jsQR } = await import("jsqr");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const res = jsQR(img.data, img.width, img.height, { inversionAttempts: thorough ? "attemptBoth" : "dontInvert" });
  return res?.data ?? null;
}

/** Lit un QR code dans une image (capture d'écran, photo), en essayant plusieurs tailles. */
export async function decodeImageFile(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const max of [1400, 900, 2200]) {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const text = await decodeCanvas(canvas, true);
      if (text) return text;
    }
    return null;
  } finally {
    bitmap.close();
  }
}
