"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { opsApi, useOps } from "@/lib/auth/ops";
import { getAlertCity } from "@/lib/alerts/device";
import { notifyLocal } from "@/lib/pwa/pwa";

/**
 * One list for every alert the person can get: admin "Send alert" messages (guests too) and officer-approved warnings.
 * Gives the unread count, read/dismiss state (kept on this device) and what the top banner should show.
 */
export type Sev = "severe" | "high" | "moderate" | "info";
export type AlertItem = {
  key: string; kind: "broadcast" | "warning"; id: string; sev: Sev; city: string; city_id: string | null;
  title_en: string; title_ur: string; body_en: string; body_ur: string; time: string; sound?: string; serverRead: boolean;
};
export const SEV_RANK: Record<Sev, number> = { severe: 3, high: 2, moderate: 1, info: 0 };
const READ = "fs-read-alerts", DISMISSED = "fs-dismissed-alerts", INIT = "fs-alert-init", SEEN_W = "fs-seen-banners";
const load = (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch { return []; } };
const save = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v.slice(-300))); } catch {} };
const DAY = 86_400_000;

type Ctx = {
  items: AlertItem[]; unread: number; ready: boolean; strip: AlertItem[];
  isRead: (k: string) => boolean; markRead: (k: string) => void; markAllRead: () => void; dismiss: (k: string) => void; refresh: () => void;
};
const C = createContext<Ctx>({ items: [], unread: 0, ready: false, strip: [], isRead: () => true, markRead() {}, markAllRead() {}, dismiss() {}, refresh() {} });
export const useAlerts = () => useContext(C);

const bSev = (s: string): Sev => (s === "danger" ? "severe" : s === "warning" ? "high" : "info");
const wSev = (s: string): Sev => (s === "Severe" ? "severe" : s === "High" ? "high" : "moderate");

export function AlertCenterProvider({ children }: { children: React.ReactNode }) {
  const { actor } = useOps();
  const [items, setItems] = useState<AlertItem[]>([]);
  const [read, setRead] = useState<string[]>([]);
  const [dism, setDism] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const actorRef = useRef(actor); actorRef.current = actor;
  const path = usePathname();

  useEffect(() => { setRead(load(READ)); setDism(load(DISMISSED)); }, []);

  const refresh = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    const a = actorRef.current;
    const city = getAlertCity() || a?.city_id || "";
    const [bc, wr, inbox] = await Promise.all([
      api<any[]>(`/api/broadcast/feed?city=${encodeURIComponent(city)}`).catch(() => null),
      api<any[]>("/api/alerts/banners").catch(() => null),
      a ? opsApi<any[]>("/api/alerts/inbox").catch(() => null) : Promise.resolve(null),
    ]);
    if (!bc && !wr && !inbox) return;
    const map = new Map<string, AlertItem>();
    (bc || []).forEach((b) => map.set("b-" + b.id, { key: "b-" + b.id, kind: "broadcast", id: b.id, sev: bSev(b.severity), city: b.city_name || "All areas", city_id: b.city_id ?? null, title_en: b.title, title_ur: b.title, body_en: b.body, body_ur: b.body, time: b.created_at, sound: b.sound, serverRead: false }));
    (wr || []).forEach((w) => map.set("w-" + w.id, { key: "w-" + w.id, kind: "warning", id: w.id, sev: wSev(w.severity), city: w.city_name, city_id: w.city_id ?? null, title_en: w.title_en, title_ur: w.title_ur || w.title_en, body_en: w.body_en, body_ur: w.body_ur || w.body_en, time: w.approved_at, serverRead: false }));
    (inbox || []).forEach((m) => {                              // personal copy of an approved warning: adds the read mark
      const k = "w-" + m.draft_id, old = map.get(k);
      map.set(k, { key: k, kind: "warning", id: m.draft_id, sev: wSev(m.severity), city: m.city_name, city_id: old?.city_id ?? null, title_en: m.title_en, title_ur: m.title_ur || m.title_en,
        body_en: old?.body_en ?? m.body, body_ur: old?.body_ur ?? m.body, time: old?.time ?? m.created_at, serverRead: !!m.read_at });
    });
    const list = [...map.values()].sort((x, y) => +new Date(y.time) - +new Date(x.time));
    // first visit on this device: old alerts are history, not "new"
    try {
      if (!localStorage.getItem(INIT)) {
        const old = list.filter((x) => Date.now() - +new Date(x.time) > DAY).map((x) => x.key);
        const r = [...new Set([...load(READ), ...old])]; save(READ, r); setRead(r); localStorage.setItem(INIT, "1");
      }
      // phone-style notification for officer warnings this device has not seen (only when the person allowed notifications)
      const seen: string[] = JSON.parse(localStorage.getItem(SEEN_W) ?? "null") ?? [];
      const fresh = (wr || []).filter((x) => !seen.includes(x.id));
      if (seen.length && localStorage.getItem("fs-push-on") !== "1") fresh.forEach((x) => notifyLocal(`${x.title_en} | ${x.title_ur}`, x.body_en, `/inbox?open=w-${x.id}`, x.severity));
      localStorage.setItem(SEEN_W, JSON.stringify((wr || []).map((x) => x.id)));
    } catch {}
    setItems(list); setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 20_000);
    const v = () => document.visibilityState === "visible" && refresh();
    const city = () => refresh();
    document.addEventListener("visibilitychange", v); window.addEventListener("fs-alert-city", city); window.addEventListener("online", city);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", v); window.removeEventListener("fs-alert-city", city); window.removeEventListener("online", city); };
  }, [refresh, actor?.id]);

  const isRead = useCallback((k: string) => read.includes(k) || !!items.find((i) => i.key === k)?.serverRead, [read, items]);
  const markRead = useCallback((k: string) => setRead((r) => { if (r.includes(k)) return r; const n = [...r, k]; save(READ, n); return n; }), []);
  const markAllRead = useCallback(() => {
    setRead((r) => { const n = [...new Set([...r, ...items.map((i) => i.key)])]; save(READ, n); return n; });
    if (actorRef.current) opsApi("/api/alerts/inbox/read", { method: "POST" }).catch(() => {});
    setItems((l) => l.map((i) => ({ ...i, serverRead: true })));
  }, [items]);
  const dismiss = useCallback((k: string) => setDism((d) => { if (d.includes(k)) return d; const n = [...d, k]; save(DISMISSED, n); return n; }), []);

  const unread = useMemo(() => items.filter((i) => !isRead(i.key)).length, [items, isRead]);
  // top banner queue: unread, not swiped away, recent. Most severe first, then newest.
  const strip = useMemo(() => items.filter((i) => !isRead(i.key) && !dism.includes(i.key) && (i.kind === "warning" || Date.now() - +new Date(i.time) < DAY))
    .sort((a, b) => SEV_RANK[b.sev] - SEV_RANK[a.sev] || +new Date(b.time) - +new Date(a.time)), [items, dism, isRead]);

  // unread count in the tab title and on the installed app icon
  useEffect(() => {
    try {
      const base = document.title.replace(/^\(\d+\)\s*/, "");
      document.title = unread > 0 ? `(${unread > 99 ? "99+" : unread}) ${base}` : base;
      const nav: any = navigator;
      if (unread > 0) nav.setAppBadge?.(unread); else nav.clearAppBadge?.();
      nav.serviceWorker?.controller?.postMessage({ type: "BADGE", n: unread });     // keeps the number the service worker adds to on each push in step with what you have read
    } catch {}
  }, [unread, path]);

  const value = useMemo(() => ({ items, unread, ready, strip, isRead, markRead, markAllRead, dismiss, refresh }), [items, unread, ready, strip, isRead, markRead, markAllRead, dismiss, refresh]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
