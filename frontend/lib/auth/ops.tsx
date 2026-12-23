"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { API, dropApiCache } from "@/lib/api";
import { cached, markWrite } from "@/lib/api/swr";
import { clearCache } from "@/lib/api/cache";
import { failed } from "@/lib/diag";
import { announceStale, canSave, fetchTimeout, loadOffline, saveOffline } from "@/lib/api/offline";
import { getSupabase } from "@/lib/supabase/client";

export type OpsRole = "citizen" | "volunteer" | "officer" | "analyst" | "admin";
export type Actor = { id: string; name: string; email: string | null; role: OpsRole; city_id: string | null; lang: "en" | "ur"; volunteer_verified: number; active: number; alerts_on: number; avatar?: string | null; phone?: string | null };

const TOKEN_KEY = "fs-token";
export const STAFF: OpsRole[] = ["officer", "analyst", "admin"];

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
const setToken = (t: string | null) => { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch {} };

/** POST that answers one JSON line at a time (newline-delimited JSON). onEvent is called as each line arrives, so the screen can fill in live. */
export async function opsStream(path: string, json: unknown, onEvent: (ev: any) => void, signal?: AbortSignal): Promise<void> {
  const headers = new Headers({ "Content-Type": "application/json" });
  const token = typeof window !== "undefined" ? getToken() : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  dropApiCache(); markWrite();                                              // a run changes data: saved copies from before it are stale
  const res = await fetch(API + path, { method: "POST", headers, body: JSON.stringify(json), cache: "no-store", signal });
  if (!res.ok) {
    let msg = res.statusText;
    try { const j = await res.json(); msg = typeof j.detail === "string" ? j.detail : msg; } catch {}
    throw new Error(res.status === 401 ? "Please sign in again." : msg);
  }
  if (!res.body) throw new Error("This browser cannot show live results.");
  const rd = res.body.getReader(), dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line) { try { onEvent(JSON.parse(line)); } catch {} }
    }
  }
  if (buf.trim()) { try { onEvent(JSON.parse(buf.trim())); } catch {} }
}

/** Fetch against the FastAPI service. Sends the sign-in token when there is one. */
export async function opsApi<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) { headers.set("Content-Type", "application/json"); init.body = JSON.stringify(init.json); }
  const token = typeof window !== "undefined" ? getToken() : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const method = (init.method || "GET").toUpperCase();
  if (method !== "GET") { dropApiCache(); markWrite(); }
  const isGet = method === "GET" && typeof window !== "undefined" && !!token && canSave(path) && !/^\/api\/(ops\/me|auth\/)/.test(path);   // who-am-I is always asked live: a saved copy must never keep a signed-out person looking signed in
  const go = async (): Promise<T> => {
    let res: Response;
    try { res = isGet ? await fetchTimeout(API + path, { ...init, headers, cache: "no-store" }, 45000) : await fetch(API + path, { ...init, headers, cache: "no-store" }); }
    catch (e: any) {
      failed(`${method} ${path}`, e?.name === "AbortError" ? "no answer in time" : "could not connect (API down, wrong NEXT_PUBLIC_API_URL, or blocked by CORS)");
      throw Object.assign(new Error(typeof navigator !== "undefined" && !navigator.onLine ? "You are offline and this page has not been opened before on this device." : "The connection is weak or the server is not answering. Please try again."), { status: undefined });
    }
    if (!res.ok) {
      let msg = res.statusText;
      try { const j = await res.json(); msg = typeof j.detail === "string" ? j.detail : Array.isArray(j.detail) ? j.detail.map((d: any) => `${(d.loc ?? []).slice(-1)[0] ?? ""}: ${d.msg}`).join("; ") : JSON.stringify(j.detail ?? j); } catch {}
      if (res.status === 401 && token && !path.startsWith("/api/auth/")) { setToken(null); window.dispatchEvent(new Event("fs-auth")); msg = "Your session expired. Please sign in again."; }
      throw Object.assign(new Error(msg), { status: res.status });
    }
    const data = await res.json();
    if (isGet) saveOffline(path, data);
    return data;
  };
  if (!isGet) return go();
  return cached<T>(path, (token || "").slice(0, 10), loadOffline<T>(path), go);
}

type Ctx = {
  actor: Actor | null; role: OpsRole | null; ready: boolean;
  login: (email: string, password: string) => Promise<Actor>;
  register: (b: { name: string; email: string; password: string; city_id?: string | null; lang?: "en" | "ur" }) => Promise<Actor>;
  /** after "Continue with Google": swap the Supabase session for a FloodSense session */
  googleLogin: (accessToken: string) => Promise<Actor>;
  /** after setting a password in Supabase (sign-up or forgot password) */
  passwordSet: (accessToken: string) => Promise<Actor>;
  logout: () => Promise<void>;
  refresh: () => void;
  is: (...roles: OpsRole[]) => boolean;
  /** kept so older pages keep compiling: the demo role switcher no longer exists, real accounts replace it */
  demo: boolean; personas: Actor[]; setPersona: (id: string | null) => void;
};
const C = createContext<Ctx>({
  actor: null, role: null, ready: false, login: async () => { throw new Error("no provider"); }, googleLogin: async () => { throw new Error("no provider"); }, passwordSet: async () => { throw new Error("no provider"); }, register: async () => { throw new Error("no provider"); },
  logout: async () => {}, refresh: () => {}, is: () => false, demo: false, personas: [], setPersona: () => {},
});
export const useOps = () => useContext(C);

export function OpsProvider({ children }: { children: React.ReactNode }) {
  const [actor, setActor] = useState<Actor | null>(null);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let off = false;
    // show the signed-in state at once from this device's copy, then confirm with the API in the background
    try { const c = getToken() ? JSON.parse(localStorage.getItem("fs-actor") || "null") : null; if (c && c.id) { setActor((a) => a ?? c); setReady(true); } } catch {}
    (async () => {
      try {
        if (!getToken()) { if (!off) setActor(null); }
        else { const me = await opsApi<Actor | null>("/api/ops/me"); if (!off) setActor(me); if (!me) setToken(null); }
      } catch { /* API asleep or offline: keep the token, try again on the next refresh */ }
      if (!off) setReady(true);
    })();
    return () => { off = true; };
  }, [tick]);

  useEffect(() => {
    try { if (actor) localStorage.setItem("fs-actor", JSON.stringify(actor)); else if (ready) localStorage.removeItem("fs-actor"); } catch {}
  }, [actor, ready]);

  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener("fs-auth", h);
    return () => window.removeEventListener("fs-auth", h);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await opsApi<{ token: string; user: Actor }>("/api/auth/login", { method: "POST", json: { email, password } });
    setToken(r.token); setActor(r.user); setReady(true); return r.user;
  }, []);
  const register = useCallback(async (b: { name: string; email: string; password: string; city_id?: string | null; lang?: "en" | "ur" }) => {
    const r = await opsApi<{ token: string; user: Actor }>("/api/auth/register", { method: "POST", json: b });
    setToken(r.token); setActor(r.user); setReady(true); return r.user;
  }, []);
  const googleLogin = useCallback(async (access_token: string) => {
    const r = await opsApi<{ token: string; user: Actor }>("/api/auth/google", { method: "POST", json: { access_token } });
    setToken(r.token); setActor(r.user); setReady(true); return r.user;
  }, []);
  const passwordSet = useCallback(async (access_token: string) => {
    const r = await opsApi<{ token: string; user: Actor }>("/api/auth/password-set", { method: "POST", json: { access_token } });
    setToken(r.token); setActor(r.user); setReady(true); return r.user;
  }, []);
  const logout = useCallback(async () => {
    try { await opsApi("/api/auth/logout", { method: "POST" }); } catch {}
    try { await getSupabase()?.auth.signOut(); } catch {}
    setToken(null); setActor(null); clearCache();
  }, []);

  const value = useMemo<Ctx>(() => ({
    actor, role: actor?.role ?? null, ready, login, register, googleLogin, passwordSet, logout, refresh: () => setTick((t) => t + 1),
    is: (...roles) => !!actor && roles.includes(actor.role), demo: false, personas: [], setPersona: () => {},
  }), [actor, ready, login, register, googleLogin, passwordSet, logout]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
