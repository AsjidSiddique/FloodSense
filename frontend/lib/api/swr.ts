/**
 * Stale-while-revalidate for every GET.
 *  - A copy loaded a moment ago (or slowly-changing data loaded within 10 min) is returned at once; fresh data loads in the background.
 *  - Otherwise the network gets a short window (1.2 s on a weak connection, 3.5 s normally). If it is slower, the saved copy is shown now and the
 *    request keeps running; when it arrives the saved copy is replaced and an "fs-fresh" event lets the page redraw.
 *  - With no saved copy the first load waits (a sleeping API needs time to wake).
 *  - Any write marks all saved copies older than the write as stale, so a page never shows the state from before your own action.
 */
import { announceStale } from "@/lib/api/offline";

const SLOW_CHANGING = /^\/api\/(meta|cities|rank|records|factors|sources|robustness|outlook|forecast7|history|shelters(?!\/nearest))/;
const LIVE = /^\/api\/(broadcast|alerts\/banners|ops\/me|shelter-requests|admin\/shelter-requests)/;   // never answered from a copy that is "fresh enough"
const JUST_LOADED_MS = 8_000, STATIC_MS = 10 * 60_000;
let lastWrite = 0, latency = 0;
const inflight = new Map<string, Promise<any>>();

export const markWrite = () => { lastWrite = Date.now(); };
export function weakConnection(): boolean {
  try {
    const c = (navigator as any).connection;
    if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ""))) return true;
  } catch {}
  return latency > 1500;
}
/** pages call this to redraw when a background refresh brought newer data */
export function onFresh(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  let t: any;
  const h = () => { clearTimeout(t); t = setTimeout(cb, 150); };
  window.addEventListener("fs-fresh", h);
  return () => { clearTimeout(t); window.removeEventListener("fs-fresh", h); };
}
const emit = (path: string) => { try { window.dispatchEvent(new CustomEvent("fs-fresh", { detail: path })); } catch {} };

/** doFetch must load, parse and save the copy; it throws an Error with .status for an HTTP error */
export function cached<T>(path: string, scope: string, saved: { v: T; t: number } | null, doFetch: () => Promise<T>): Promise<T> {
  const key = scope + "|" + path;
  const run = (): Promise<T> => {
    let p = inflight.get(key);
    if (!p) {
      const t0 = Date.now();
      p = doFetch().then((v) => { latency = latency ? latency * 0.7 + (Date.now() - t0) * 0.3 : Date.now() - t0; return v; }).finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    return p;
  };
  const refresh = (old: T) => { run().then((v) => { if (JSON.stringify(v) !== JSON.stringify(old)) emit(path); }).catch(() => {}); };
  if (!saved) return run();
  const age = Date.now() - saved.t, current = saved.t > lastWrite && !LIVE.test(path);
  if (current && age < JUST_LOADED_MS) return Promise.resolve(saved.v);
  if (current && SLOW_CHANGING.test(path) && age < STATIC_MS) { refresh(saved.v); return Promise.resolve(saved.v); }
  const ms = weakConnection() ? 1200 : 3500;
  return new Promise<T>((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => { if (done) return; done = true; announceStale(saved.t); resolve(saved.v); }, ms);
    run().then((v) => {
      if (!done) { done = true; clearTimeout(timer); resolve(v); }
      else if (JSON.stringify(v) !== JSON.stringify(saved.v)) emit(path);        // the page already shows the saved copy: tell it to redraw
    }).catch((e: any) => {
      if (done) return;
      done = true; clearTimeout(timer);
      if (e?.status === undefined || e.status >= 500) { announceStale(saved.t); resolve(saved.v); } else reject(e);
    });
  });
}
