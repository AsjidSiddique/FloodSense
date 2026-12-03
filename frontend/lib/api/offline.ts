/**
 * Offline copy of everything the app has loaded, kept on the device (localStorage).
 * - every successful GET is saved
 * - when the network is off, very slow or fails, the saved copy is returned instead, so history and details still open
 * - answers are stored per signed-in user and wiped on sign-out (lib/api/cache.ts clearCache removes the "fs-c:" prefix)
 */
const P = "fs-c:off|";
const IDX = "fs-c:off-idx";
const MAX_ENTRIES = 120;
const MAX_BYTES = 700_000;
/** never saved: auth calls, health, one-off actions */
const SKIP = /^\/api\/(auth|health|ops\/me\b|iot\/ingest|predict-image|image-status|admin\/devices|devices\/)/;

const tk = () => { try { return (localStorage.getItem("fs-token") || "").slice(0, 10); } catch { return ""; } };
const key = (path: string) => `${P}${tk()}|${path}`;
export const canSave = (path: string) => !SKIP.test(path.split("?")[0]);

export function saveOffline(path: string, data: unknown) {
  if (typeof window === "undefined" || !canSave(path)) return;
  try {
    const str = JSON.stringify({ t: Date.now(), v: data });
    if (str.length > MAX_BYTES) return;
    const k = key(path);
    try { localStorage.setItem(k, str); }
    catch { trim(8); localStorage.setItem(k, str); }
    const idx: string[] = JSON.parse(localStorage.getItem(IDX) || "[]").filter((x: string) => x !== k);
    idx.push(k);
    while (idx.length > MAX_ENTRIES) { const old = idx.shift()!; localStorage.removeItem(old); }
    localStorage.setItem(IDX, JSON.stringify(idx));
  } catch { /* storage full or blocked: the app still works online */ }
}
function trim(n: number) {
  try {
    const idx: string[] = JSON.parse(localStorage.getItem(IDX) || "[]");
    for (let i = 0; i < n && idx.length; i++) localStorage.removeItem(idx.shift()!);
    localStorage.setItem(IDX, JSON.stringify(idx));
  } catch {}
}
export function loadOffline<T>(path: string): { v: T; t: number } | null {
  if (typeof window === "undefined") return null;
  try { const s = localStorage.getItem(key(path)); return s ? (JSON.parse(s) as { v: T; t: number }) : null; } catch { return null; }
}
/** tell the banner that a saved copy was shown instead of live data */
export function announceStale(t: number) {
  try { window.dispatchEvent(new CustomEvent("fs-stale", { detail: t })); } catch {}
}
/** fetch that gives up after ms (weak connection) */
export async function fetchTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  const outer = init.signal;
  if (outer) outer.addEventListener("abort", () => ctl.abort());
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(timer); }
}
