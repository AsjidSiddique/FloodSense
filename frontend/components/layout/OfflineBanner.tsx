"use client";
import { useEffect, useState } from "react";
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
  if (!off && !stale) return null;
  const when = stale ? new Date(stale).toLocaleString([], { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }) : "";
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[2500] flex items-center justify-center gap-2 bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white">
      <WifiOff className="h-3.5 w-3.5" /> {off ? t("You are offline. Showing the last saved data.") : `${t("Weak connection. Showing saved data from")} ${when}`}
    </div>
  );
}
