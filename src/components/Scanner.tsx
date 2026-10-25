import { useEffect, useRef, useState } from "react";
import { useT } from "../lib/i18n";
import { decodeCanvas } from "../lib/qr";

/** Vue caméra qui appelle onResult avec le texte du premier QR code détecté. */
export function Scanner({ onResult, onError }: { onResult: (text: string) => void; onError: (msg: string) => void }) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const done = useRef(false);
  const cb = useRef({ onResult, onError });
  cb.current = { onResult, onError };

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const canvas = document.createElement("canvas");

    async function loop() {
      if (stopped || done.current) return;
      const v = video.current;
      if (v && v.readyState >= 2 && v.videoWidth) {
        // On analyse le carré central, réduit à 560 px : rapide et suffisant pour un QR à l'écran.
        const side = Math.min(v.videoWidth, v.videoHeight);
        const size = Math.min(560, side);
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, size, size);
        const text = await decodeCanvas(canvas);
        if (text && !done.current && !stopped) {
          done.current = true;
          navigator.vibrate?.(30);
          cb.current.onResult(text);
          return;
        }
      }
      timer = setTimeout(loop, 160);
    }

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (stopped) return stream.getTracks().forEach((tr) => tr.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        setReady(true);
        loop();
      } catch {
        if (!stopped) cb.current.onError(t.cameraError);
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [t.cameraError]);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-card bg-black ring-1 ring-white/10">
      <video ref={video} className="size-full object-cover" playsInline muted />
      <div className="pointer-events-none absolute inset-[14%]">
        {/* Coins du cadre de visée */}
        {["top-0 left-0 border-t-4 border-l-4 rounded-tl-xl", "top-0 right-0 border-t-4 border-r-4 rounded-tr-xl", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-xl", "bottom-0 right-0 border-b-4 border-r-4 rounded-br-xl"].map((c) => (
          <span key={c} className={`absolute size-9 border-teal-300 ${c}`} />
        ))}
        {ready && <span className="absolute inset-x-2 top-0 h-0.5 animate-scan rounded-full bg-amber shadow-[0_0_12px_#F5A623]" />}
      </div>
      <p className="absolute inset-x-0 bottom-3 text-center text-sm font-medium text-white drop-shadow">{t.scanHint}</p>
    </div>
  );
}
