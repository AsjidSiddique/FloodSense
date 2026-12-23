"use client";
import { useEffect, useRef, useState } from "react";
import { WifiOff } from "lucide-react";
import { useT } from "@/lib/i18n";

/** Shown when the device is offline, or when a weak connection made the app show its saved copy of the data. */
export default function OfflineBanner() {
  const { t } = useT();
  const [off, setOff] = useState(false);
  const [stale, setStale] = useState<number | null>(null);
  useEffect(() => {
    const u = () => { setOff(!navigator.onLine); if (navigator.onLine) setStale(null); }; u();
    const s = (e: Event) => setStale((e as CustomEvent<number>).detail);
    const clear = () => setStale(null);
    window.addEventListener("online", u); window.addEventListener("offline", u); window.addEventListener("fs-stale", s); window.addEventListener("fs-fresh", clear);
    const timer = setInterval(() => setStale((v) => (v && navigator.onLine ? null : v)), 30000);   // online again: hide after the next check
    return () => { window.removeEventListener("online", u); window.removeEventListener("offline", u); window.removeEventListener("fs-stale", s); window.removeEventListener("fs-fresh", clear); clearInterval(timer); };
  }, []);
  const box = useRef<HTMLDivElement>(null);
  const show = off || !!stale;
  // The banner is fixed to the top. Instead of floating over the header, it tells the page how tall it is (--offline-h): the page and the
  // sticky header move down by exactly that much, so nothing is covered (see globals.css).
  useEffect(() => {
    const root = document.documentElement;
    if (!show || !box.current) { root.style.removeProperty("--offline-h"); return; }
    const set = () => root.style.setProperty("--offline-h", `${box.current?.offsetHeight ?? 0}px`);
    set();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(set) : null;
    ro?.observe(box.current); window.addEventListener("resize", set);
    return () => { ro?.disconnect(); window.removeEventListener("resize", set); root.style.removeProperty("--offline-h"); };
  }, [show, off, stale]);
  if (!show) return null;
  const when = stale ? new Date(stale).toLocaleString([], { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }) : "";
  return (
    <div ref={box} role="status" className="fixed inset-x-0 top-0 z-[2500] flex items-center justify-center gap-2 bg-amber-500 px-3 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] text-center text-xs font-semibold leading-snug text-white">
      <WifiOff className="h-3.5 w-3.5 shrink-0" /> {off ? t("You are offline. Showing the last saved data.") : `${t("Weak connection. Showing saved data from")} ${when}`}
    </div>
  );
}
