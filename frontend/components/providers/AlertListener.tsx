"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BellRing, ChevronRight, X } from "lucide-react";
import { useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { usePwa } from "@/lib/pwa/pwa";
import { armAudioUnlock, getTone, playTone } from "@/lib/alerts/sound";
import { ackBroadcast, getAlertCity, registerDevice, setAlertCity } from "@/lib/alerts/device";
import { AlertItem, useAlerts } from "@/lib/alerts/center";
import { useSwipeDismiss } from "@/lib/alerts/swipe";

const SEEN = "fs-seen-alerts";
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN) || "[]"); } catch { return []; } };
const mark = (ids: string[]) => { try { localStorage.setItem(SEEN, JSON.stringify([...ids, ...seen()].slice(0, 60))); } catch {} };
const STYLE = { severe: "from-rose-600 to-red-700", high: "from-orange-500 to-amber-600", moderate: "from-amber-500 to-orange-500", info: "from-sky-600 to-blue-700" } as const;

/**
 * Runs on every page for everyone (guests too): registers this device, and when the admin sends an alert for your city it
 * rings and shows ONE small card at the top (a queue, "+N more"). Tap = details. Swipe left/right = dismiss.
 * The full list, with unread counts, lives in the alert centre (/inbox).
 */
export default function AlertListener() {
  const { actor } = useOps();
  const { t, locale } = useT();
  const pwa = usePwa();
  const router = useRouter();
  const { items, markRead, ready } = useAlerts();
  const [queue, setQueue] = useState<AlertItem[]>([]);
  const stop = useRef<() => void>(() => {});

  useEffect(() => { armAudioUnlock(); if (!getAlertCity() && actor?.city_id) setAlertCity(actor.city_id); }, [actor?.city_id]);
  useEffect(() => { registerDevice({ installed: pwa?.installed, lang: locale }); }, [actor?.id, pwa?.installed, locale]);
  useEffect(() => { const f = () => registerDevice({ installed: pwa?.installed, lang: locale }); window.addEventListener("fs-alert-city", f); return () => window.removeEventListener("fs-alert-city", f); }, [pwa?.installed, locale]);

  // a new admin alert arrived while the site is open: ring once and queue a card (alerts older than 30 min are history, no ring)
  useEffect(() => {
    if (!ready) return;
    const known = seen();
    items.filter((i) => i.kind === "broadcast" && Date.now() - +new Date(i.time) < 12 * 3600_000).forEach((i) => ackBroadcast(i.id));   // this device has the alert
    const fresh = items.filter((i) => i.kind === "broadcast" && !known.includes(i.key));
    if (!fresh.length) return;
    mark(fresh.map((i) => i.key));
    const live = fresh.filter((i) => Date.now() - +new Date(i.time) < 30 * 60_000);
    if (!live.length) return;
    setQueue((q) => [...live, ...q].filter((x, i, arr) => arr.findIndex((y) => y.key === x.key) === i));
    const newest = live[0];
    const mine = getTone();
    stop.current();
    stop.current = playTone(mine === "none" || newest.sound === "none" ? "none" : ((newest.sound as any) || "siren"), newest.sev === "severe" ? 12 : 6);
  }, [items, ready]);

  const top = queue[0];
  const next = () => { stop.current(); setQueue((q) => q.slice(1)); };
  const sw = useSwipeDismiss(next);
  // quiet alerts fade by themselves; severe ones wait for you
  useEffect(() => { if (!top || top.sev === "severe") return; const id = setTimeout(next, 12_000); return () => clearTimeout(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [top?.key]);

  if (!top) return null;
  const open = () => { if (sw.moved()) return; stop.current(); markRead(top.key); setQueue((q) => q.slice(1)); router.push(`/inbox?open=${encodeURIComponent(top.key)}`); };
  const title = locale === "ur" ? top.title_ur : top.title_en;
  const body = locale === "ur" ? top.body_ur : top.body_en;
  return (
    <div className="fs-top pointer-events-none fixed inset-x-0 top-0 z-[100] px-3 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-4">
      <div role="alertdialog" aria-live="assertive" key={top.key} style={sw.style} {...sw.handlers}
        className={`pointer-events-auto mx-auto flex max-w-xl cursor-pointer select-none items-center gap-3 rounded-2xl bg-gradient-to-br ${STYLE[top.sev]} p-3 text-white shadow-2xl ring-1 ring-white/30`}>
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20">{top.sev === "severe" ? <AlertTriangle className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}</div>
        <button type="button" onClick={open} className="min-w-0 flex-1 text-start">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-white/80">{t("Flood alert")} · {top.city}{queue.length > 1 ? ` · +${queue.length - 1} ${t("more")}` : ""}</span>
          <span className="block truncate text-base font-extrabold leading-snug">{title}</span>
          <span className="line-clamp-2 text-xs text-white/95">{body}</span>
        </button>
        <ChevronRight className="h-5 w-5 shrink-0 text-white/70 rtl:rotate-180" aria-hidden />
        <button type="button" onClick={(e) => { e.stopPropagation(); next(); }} onPointerDown={(e) => e.stopPropagation()} aria-label={t("Dismiss")} className="shrink-0 rounded-lg bg-white/20 p-2 hover:bg-white/30"><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
