"use client";
import { enableFcm, fcmConfigured } from "@/lib/pwa/fcm";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Ctx = {
  canInstall: boolean; installed: boolean; ios: boolean; online: boolean; updateReady: boolean; notif: NotificationPermission | "unsupported";
  install: () => Promise<"accepted" | "dismissed" | "unavailable">; enableNotifications: () => Promise<boolean>; applyUpdate: () => void;
  promptOpen: boolean; openPrompt: () => void; closePrompt: (forever?: boolean) => void;
};
const C = createContext<Ctx | null>(null);
export const usePwa = () => useContext(C)!;

const DISMISS_KEY = "fs-pwa-dismissed";   // ISO date, or "never"
const ASKED_KEY = "fs-pwa-seen";

/** Show a notification through the service worker (works when the app is installed or in a tab). */
export async function notifyLocal(title: string, body: string, url = "/inbox", severity?: string) {
  if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: "floodsense-alert", data: { url }, requireInteraction: severity === "Severe", vibrate: [200, 100, 200] } as NotificationOptions);
    else new Notification(title, { body, icon: "/icons/icon-192.png" });
  } catch {}
}

/** pages saved in advance for offline use (same for every visitor, no personal data) */
const WARM_PAGES = ["/", "/predict", "/live", "/history", "/shelters", "/alerts", "/records", "/image", "/settings", "/inbox", "/account", "/compare", "/outlook", "/prepare", "/evacuate", "/reports", "/report", "/about", "/twin", "/scenario", "/homewatch", "/login"];
const BUILD = process.env.NEXT_PUBLIC_BUILD_ID;

/**
 * Keeps an installed app on the newest deploy by itself:
 * 1. the browser re-checks /sw.js (its bytes change on every deploy) on every open and every few minutes
 * 2. we also ask /api/version whether a newer deploy exists (when the app comes to the front, goes online, or every 10 minutes)
 * 3. when the new service worker takes over, the page reloads once (waits if you are typing in a form)
 * 4. main pages are saved in advance so history and details still open on a weak or missing connection
 */
function startAutoUpdate(onUpdate: () => void) {
  const sw = navigator.serviceWorker;
  const hadController = !!sw.controller;
  let reg: ServiceWorkerRegistration | undefined;
  let pending = false;
  const reload = () => {
    const ae = document.activeElement as HTMLElement | null;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !document.hidden) { pending = true; onUpdate(); return; }   // do not wipe a form
    try { const last = Number(sessionStorage.getItem("fs-reload-at") || 0); if (Date.now() - last < 20000) return; sessionStorage.setItem("fs-reload-at", String(Date.now())); } catch {}
    location.reload();
  };
  const onCtl = () => { if (hadController) reload(); };
  sw.addEventListener("controllerchange", onCtl);

  const warm = () => {
    if (!navigator.onLine || !reg?.active) return;
    try { if (localStorage.getItem("fs-warm") === BUILD) return; } catch {}
    reg.active.postMessage({ type: "WARM", urls: WARM_PAGES });
    try { localStorage.setItem("fs-warm", BUILD || "x"); } catch {}
  };
  const check = async () => {
    if (!navigator.onLine) return;
    try {
      await reg?.update();
      const r = await fetch("/api/version", { cache: "no-store" });
      const j = await r.json();
      if (BUILD && j.build && j.build !== BUILD) { onUpdate(); setTimeout(reload, 6000); }   // normally controllerchange reloads sooner
    } catch {}
  };
  sw.register("/sw.js", { updateViaCache: "none" }).then((r) => {
    reg = r; r.update().catch(() => {});
    sw.ready.then(() => setTimeout(warm, 4000));
  }).catch(() => {});
  const vis = () => { if (document.hidden) { if (pending) { pending = false; reload(); } } else check(); };
  document.addEventListener("visibilitychange", vis);
  window.addEventListener("online", check);
  const chunkErr = (e: ErrorEvent | PromiseRejectionEvent) => { const m = String((e as ErrorEvent).message || (e as PromiseRejectionEvent).reason?.message || ""); if (/ChunkLoadError|Loading chunk|Loading CSS chunk/.test(m)) reload(); };   // old page asking for code of an older deploy
  window.addEventListener("error", chunkErr); window.addEventListener("unhandledrejection", chunkErr);
  const first = setTimeout(check, 3000);
  const every = setInterval(check, 10 * 60_000);
  return () => { sw.removeEventListener("controllerchange", onCtl); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", check); window.removeEventListener("error", chunkErr); window.removeEventListener("unhandledrejection", chunkErr); clearTimeout(first); clearInterval(every); };
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [online, setOnline] = useState(true);
  const [updateReady, setUpdateReady] = useState(false);
  const [notif, setNotif] = useState<Ctx["notif"]>("unsupported");
  const [promptOpen, setPromptOpen] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    setInstalled(standalone);
    const ua = navigator.userAgent;
    setIos(/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1));
    setOnline(navigator.onLine);
    setNotif("Notification" in window ? Notification.permission : "unsupported");

    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    const onInstalled = () => { setInstalled(true); setEvt(null); localStorage.setItem(DISMISS_KEY, "never"); };
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", on); window.addEventListener("offline", off);

    let stopUpdates = () => {};
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      stopUpdates = startAutoUpdate(() => setUpdateReady(true));
    }

    // first visit: ask to install (after a short delay so the page is visible first). Re-ask after 7 days unless "never".
    let timer: any;
    if (!standalone) {
      const d = localStorage.getItem(DISMISS_KEY);
      const due = !d || (d !== "never" && Date.now() - new Date(d).getTime() > 7 * 86400_000);
      if (due) timer = setTimeout(() => setPromptOpen(true), 2800);
    }
    localStorage.setItem(ASKED_KEY, "1");
    return () => { stopUpdates(); clearTimeout(timer); window.removeEventListener("beforeinstallprompt", onBip); window.removeEventListener("appinstalled", onInstalled); window.removeEventListener("online", on); window.removeEventListener("offline", off); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const install = useCallback(async () => {
    if (!evt) return "unavailable" as const;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    setEvt(null);
    return outcome;
  }, [evt]);
  const enableNotifications = useCallback(async () => {
    if (!("Notification" in window)) return false;
    const p = await Notification.requestPermission();
    setNotif(p);
    if (p === "granted") { notifyLocal("Alerts are on", "You will see approved flood warnings for your area here."); if (fcmConfigured) enableFcm(); }
    return p === "granted";
  }, []);
  const closePrompt = useCallback((forever = false) => { setPromptOpen(false); localStorage.setItem(DISMISS_KEY, forever ? "never" : new Date().toISOString()); }, []);
  const value = useMemo<Ctx>(() => ({
    canInstall: !!evt && !installed, installed, ios, online, updateReady, notif, install, enableNotifications,
    applyUpdate: () => location.reload(), promptOpen, openPrompt: () => setPromptOpen(true), closePrompt,
  }), [evt, installed, ios, online, updateReady, notif, install, enableNotifications, promptOpen, closePrompt]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
