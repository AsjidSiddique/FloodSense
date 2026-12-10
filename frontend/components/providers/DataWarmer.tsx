"use client";
import { useEffect } from "react";
import { api } from "@/lib/api";
import { opsApi, useOps } from "@/lib/auth/ops";
import { getAlertCity } from "@/lib/alerts/device";
import { weakConnection } from "@/lib/api/swr";

/** Loads the important data once the page is idle and keeps it on the device, so every page opens at once even on a weak or broken connection.
 *  It reads through the normal api layer, so each answer is saved by the same offline cache. Skipped on Data Saver and when offline. */
const PUBLIC = ["/api/meta", "/api/cities", "/api/rank", "/api/records", "/api/shelters", "/api/alerts/banners"];
const STAFF = ["/api/alerts/drafts", "/api/admin/summary", "/api/admin/shelter-requests"];

export default function DataWarmer() {
  const { actor } = useOps();
  useEffect(() => {
    let dead = false;
    const run = async () => {
      if (dead || document.visibilityState === "hidden" || navigator.onLine === false) return;
      try { if ((navigator as any).connection?.saveData) return; } catch {}
      const list: Promise<any>[] = [];
      const gap = () => new Promise((r) => setTimeout(r, weakConnection() ? 600 : 150));      // one at a time: never fight the page for a weak connection
      const paths = [...PUBLIC, ...(getAlertCity() ? [`/api/broadcast/feed?city=${getAlertCity()}`] : []), ...(actor ? ["/api/history", "/api/plans"] : [])];
      for (const p of paths) { if (dead) return; await api(p).catch(() => {}); await gap(); }
      if (actor && ["officer", "admin", "analyst"].includes(actor.role)) for (const p of STAFF) { if (dead) return; await opsApi(p).catch(() => {}); await gap(); }
      void list;
    };
    const first = setTimeout(run, 3500);                                   // after the page itself has loaded
    const every = setInterval(run, 10 * 60_000);
    const back = () => run();
    window.addEventListener("online", back);
    return () => { dead = true; clearTimeout(first); clearInterval(every); window.removeEventListener("online", back); };
  }, [actor?.id, actor?.role]);                                            // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
