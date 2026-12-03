"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import jsQR from "jsqr";
import { useT } from "@/lib/i18n";

/** In-app QR scanner: BarcodeDetector where the browser has it, jsQR everywhere else. Calls onScan once with the text. */
export default function QrScanner({ onScan, onClose }: { onScan: (text: string) => void; onClose: () => void }) {
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let stop = false, stream: MediaStream | null = null, raf = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const v = video.current!; v.srcObject = stream; await v.play();
        const BD = (window as any).BarcodeDetector;
        const det = BD ? new BD({ formats: ["qr_code"] }) : null;
        const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true })!;
        const tick = async () => {
          if (stop) return;
          if (v.readyState >= 2) {
            let text: string | null = null;
            try {
              if (det) { const r = await det.detect(v); text = r[0]?.rawValue ?? null; }
              else { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const d = cx.getImageData(0, 0, cv.width, cv.height); text = jsQR(d.data, d.width, d.height)?.data ?? null; }
            } catch { /* keep scanning */ }
            if (text) { stop = true; onScan(text); return; }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch { setErr(t("Camera is not available. Allow camera access, or open the QR link with your phone's camera app.")); }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((x) => x.stop()); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fixed inset-0 z-[3000] grid place-items-center bg-slate-900/70 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl !bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between"><b className="text-slate-900">{t("Scan shelter QR code")}</b><button aria-label="Close" onClick={onClose}><X className="h-5 w-5" /></button></div>
        {err ? <p className="text-sm text-rose-600">{err}</p> : <div className="relative overflow-hidden rounded-xl bg-black"><video ref={video} playsInline muted className="aspect-square w-full object-cover" /><div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/80" /></div>}
        <p className="mt-2 text-xs text-slate-500">{t("Point the camera at the QR code on the shelter wall.")}</p>
      </div>
    </div>
  );
}
