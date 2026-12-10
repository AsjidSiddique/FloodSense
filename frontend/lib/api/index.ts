import { failed } from "@/lib/diag";
import { announceStale, canSave, fetchTimeout, loadOffline, saveOffline } from "@/lib/api/offline";
import { cached, markWrite } from "@/lib/api/swr";

export { onFresh } from "@/lib/api/swr";

export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Fast repeat visits: identical GET requests are answered from memory (and shared while in flight). Any write clears it.
// Slowly-changing data lives longer; live/health data is never cached.
const memo = new Map<string, { t: number; p: Promise<any> }>();
const ttlFor = (path: string) =>
  /^\/api\/(health|ops\/me|alerts|auth|broadcast)/.test(path) ? 0
  : /^\/api\/(meta|cities|rank|records|factors)/.test(path) ? 10 * 60_000
  : 30_000;
const tokenKey = () => { try { return (localStorage.getItem("fs-token") || "").slice(0, 10); } catch { return ""; } };
export const dropApiCache = () => memo.clear();
// back online: forget answers that were served from the saved copy so fresh data loads at once
if (typeof window !== "undefined") window.addEventListener("online", () => memo.clear());

async function raw<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const isGet = (init?.method || "GET").toUpperCase() === "GET" && typeof window !== "undefined" && canSave(path);
  try { const tk = typeof window !== "undefined" ? localStorage.getItem("fs-token") : null; if (tk) headers.set("Authorization", `Bearer ${tk}`); } catch {}
  const go = async (): Promise<T> => {
    let res: Response;
    try {
      // a sleeping API needs time to wake, so the request itself may take up to 45 s; the saved copy is shown meanwhile (see swr.ts)
      res = isGet ? await fetchTimeout(API + path, { ...init, headers, cache: "no-store" }, 45000) : await fetch(API + path, { ...init, headers, cache: "no-store" });
    } catch (e: any) {
      failed(`GET ${path}`, e?.name === "AbortError" ? "no answer in time (weak connection or the API is waking up)" : navigator.onLine === false ? "device is offline" : "could not connect (API down, wrong NEXT_PUBLIC_API_URL, or blocked by CORS)");
      throw Object.assign(new Error(typeof navigator !== "undefined" && !navigator.onLine ? "You are offline and this page has not been opened before on this device." : "The connection is weak or the server is not answering. Please try again."), { status: undefined });
    }
    if (!res.ok) {
      failed(`${(init?.method || "GET").toUpperCase()} ${path}`, `HTTP ${res.status}`, res.status === 404 ? "The address is wrong: check NEXT_PUBLIC_API_URL (needs https:// and no extra path)." : res.status >= 500 ? "The API crashed or is restarting: open API_URL/api/health in a new tab and read Railway > Deploy Logs." : undefined);
      let msg = res.statusText;
      try { const j = await res.json(); msg = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail ?? j); } catch {}
      throw Object.assign(new Error(msg), { status: res.status });
    }
    const data = await res.json();
    if (isGet) saveOffline(path, data);
    return data;
  };
  if (!isGet) return go();
  return cached<T>(path, (() => { try { return (localStorage.getItem("fs-token") || "").slice(0, 10); } catch { return ""; } })(), loadOffline<T>(path), go);
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method || "GET").toUpperCase();
  if (typeof window === "undefined") return raw<T>(path, init);
  if (method !== "GET") { memo.clear(); markWrite(); return raw<T>(path, init); }
  const ttl = ttlFor(path);
  if (!ttl) return raw<T>(path, init);
  const key = tokenKey() + "|" + path;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.p;
  const p = raw<T>(path, init);
  memo.set(key, { t: Date.now(), p });
  p.catch(() => { if (memo.get(key)?.p === p) memo.delete(key); });
  return p;
}

export type Factor = { key: string; label: string; group: string; hint: string; weight: number };
export type LevelInfo = { level: string; range: string; color: string };
export type Meta = {
  factors: Factor[];
  monsoon_levels: string[];
  threshold: number;
  model: { name: string; test_r2: number; test_mae: number; formula: string };
  levels: LevelInfo[];
};
export type City = {
  id: string; name: string; province: string; lat: number; lon: number;
  factors: Record<string, number>; monsoon_level: string; custom?: boolean; estimated_from?: string | null;
};
export type Place = { name: string; province: string; lat: number; lon: number; detail?: string; source?: string };
export type RankRow = {
  id: string; name: string; province: string; lat: number; lon: number;
  probability: number; high_risk: boolean; level: string; color: string;
};
export type Driver = { key: string; label: string; value: number; impact_pp: number };
export type PredictResult = {
  probability: number; percent: number; high_risk: boolean; threshold: number;
  level: string; color: string; drivers: Driver[]; advice: { factor: string; tip: string }[];
  model: string; history_id?: string;
};
export type HistoryItem = {
  id: string; time: string; city_id: string | null; city: string; monsoon_level: string;
  probability: number; level: string; color: string; factors: Record<string, number>;
};
export type Live = {
  city: string; available: boolean;
  weather?: { date: string; rain_mm: number | null; rain_prob: number | null; temp_max: number | null }[];
  river?: { date: string; discharge: number | null }[];
  weather_error?: string; river_error?: string;
};
export type Records = {
  model_summary: any;
  comparison: Record<string, any>[];
  importance: { feature: string; importance: number }[];
  threshold_sweep: { threshold: number; precision: number; recall: number; F1: number }[];
  optuna: Record<string, { trial: number; cv_r2: number; best_so_far: number }[]>;
  image_summary: any;
  image_history: { phase: string; epoch: number; train_loss: number; train_acc: number; val_loss: number; val_acc: number }[];
  image_cluster_results?: Record<string, any>[];
  image_source_results?: Record<string, any>[];
  image_confusion: { labels: string[]; matrix: number[][] };
  image_report: string;
  plots: { id: string; url: string; caption: string; group: "tabular" | "image" }[];
};

export const pct = (p: number, d = 1) => `${(p * 100).toFixed(d)}%`;

export function levelColor(level: string) {
  return ({ Low: "#10b981", Moderate: "#f59e0b", High: "#f97316", Severe: "#ef4444" } as Record<string, string>)[level] ?? "#64748b";
}
