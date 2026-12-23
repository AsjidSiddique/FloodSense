import { API } from "@/lib/api";

/**
 * Photo analysis, in this order:
 *   1. the model on THIS laptop (http://localhost:8001, started with backend/local_model_server.py)  -> fastest
 *   2. the cloud server on Railway (only works when that server has the AI model installed)
 *   3. neither: a clear, friendly message instead of a spinner that never ends
 */
export const LOCAL_MODEL_URL = (process.env.NEXT_PUBLIC_LOCAL_MODEL_URL || "http://localhost:8001").replace(/\/$/, "");

export type Via = "local" | "cloud";
export type Where = { local: boolean; cloud: "ready" | "unavailable" | "unknown"; cloudMessage?: string };

const withTimeout = async (url: string, init: RequestInit, ms: number) => {
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...init, signal: c.signal, cache: "no-store" }); } finally { clearTimeout(timer); }
};

let localSeen = 0;      // when the laptop last answered, so we do not ping it before every photo
export async function localAlive(force = false): Promise<boolean> {
  if (!force && Date.now() - localSeen < 20_000) return true;
  try {
    const r = await withTimeout(`${LOCAL_MODEL_URL}/health`, {}, 1500);
    if (r.ok) { localSeen = Date.now(); return true; }
  } catch { /* not running, or the browser blocked it */ }
  localSeen = 0;
  return false;
}

/** Where can photos be analysed right now? Used for the banner on the Image page. */
export async function whereToAnalyse(): Promise<Where> {
  const local = await localAlive(true);
  let cloud: Where["cloud"] = "unknown"; let cloudMessage: string | undefined;
  try {
    const r = await withTimeout(`${API}/api/image-status`, {}, 8000);
    if (r.ok) { const j = await r.json(); cloud = j.available ? "ready" : "unavailable"; cloudMessage = j.message; }
  } catch { /* cloud asleep or offline */ }
  return { local, cloud, cloudMessage };
}

export class ImageUnavailable extends Error {}

const FRIENDLY = "Photo analysis is not available right now. The AI model runs on the project owner's laptop and on a paid cloud plan only, because the free cloud plan has too little memory. Please try again later.";

async function post(base: string, path: string, file: File, ms: number) {
  const fd = new FormData(); fd.append("file", file);
  const r = await withTimeout(`${base}${path}`, { method: "POST", body: fd }, ms);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = typeof j.detail === "string" ? j.detail : r.statusText;
    if (r.status >= 500 || r.status === 429) throw new ImageUnavailable(r.status === 503 ? msg : FRIENDLY);
    throw new Error(msg);                                   // 400/413: a real problem with the photo
  }
  return j;
}

export async function analysePhoto(file: File): Promise<{ res: any; via: Via }> {
  if (await localAlive()) {
    try { return { res: await post(LOCAL_MODEL_URL, "/predict-image", file, 90_000), via: "local" }; }
    catch (e: any) { if (!(e instanceof ImageUnavailable) && e.name !== "TypeError" && e.name !== "AbortError") throw e; localSeen = 0; /* laptop went away: use the cloud */ }
  }
  try { return { res: await post(API, "/api/predict-image", file, 60_000), via: "cloud" }; }
  catch (e: any) {
    if (e instanceof ImageUnavailable) throw e;
    if (e.name === "AbortError") throw new ImageUnavailable("The cloud server took too long (it is probably starting up or out of memory). " + FRIENDLY);
    if (e.name === "TypeError") throw new ImageUnavailable("Cannot reach the cloud server right now. " + FRIENDLY);
    throw e;
  }
}
