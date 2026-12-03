"use client";
import { useRouter } from "next/navigation";
import { BellRing, ChevronRight, TriangleAlert, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { SEV_RANK, useAlerts } from "@/lib/alerts/center";
import { useSwipeDismiss } from "@/lib/alerts/swipe";

export const SEV_BG = {
  severe: "bg-gradient-to-r from-rose-700 via-rose-600 to-red-600 text-white",
  high: "bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 text-white",
  moderate: "bg-gradient-to-r from-amber-400 to-yellow-300 text-amber-950",
  info: "bg-gradient-to-r from-sky-600 to-blue-600 text-white",
} as const;

/**
 * ONE slim banner for all unread alerts (never a pile). Shows the most severe newest one with "+N more".
 * Tap = open its details. Swipe left or right (or X) = send it away and the next one slides in.
 */
export default function AlertStrip() {
  const { t, locale } = useT();
  const router = useRouter();
  const { strip, dismiss, markRead, unread } = useAlerts();
  const top = strip[0];
  const sw = useSwipeDismiss(() => { if (top) dismiss(top.key); });
  if (!top) return null;
  const more = strip.length - 1;
  const title = locale === "ur" ? top.title_ur : top.title_en;
  const body = locale === "ur" ? top.body_ur : top.body_en;
  const open = () => { if (sw.moved()) return; markRead(top.key); router.push(`/inbox?open=${encodeURIComponent(top.key)}`); };
  return (
    <div role="alert" key={top.key} style={sw.style} {...sw.handlers} className={`animate-fadeUp relative flex cursor-pointer select-none items-center gap-3 px-3 py-2 text-sm sm:px-4 ${SEV_BG[top.sev]}`}>
      <span className="sev-pulse grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/25">{SEV_RANK[top.sev] >= 2 ? <TriangleAlert className="h-4 w-4" /> : <BellRing className="h-4 w-4" />}</span>
      <button type="button" onClick={open} className="min-w-0 flex-1 text-start">
        <span className="block truncate font-bold leading-tight">{title}</span>
        <span className="block truncate text-xs opacity-90">{top.city} · {body}</span>
      </button>
      {more > 0 && <span className="shrink-0 rounded-full bg-black/20 px-2 py-0.5 text-[11px] font-bold">+{more} {t("more")}</span>}
      <button type="button" onClick={open} className="hidden shrink-0 items-center gap-0.5 rounded-lg bg-white/20 px-2 py-1 text-xs font-semibold hover:bg-white/30 sm:flex">{t("Details")}<ChevronRight className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={(e) => { e.stopPropagation(); dismiss(top.key); }} onPointerDown={(e) => e.stopPropagation()} aria-label={t("Dismiss")} className="shrink-0 rounded p-1 hover:bg-black/10"><X className="h-4 w-4" /></button>
      {unread > 1 && <span className="sr-only">{unread} unread alerts</span>}
    </div>
  );
}
