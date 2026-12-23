"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

/**
 * Instant-load cache. Answers are kept in memory and in localStorage, so a page opens with the last data immediately
 * (even offline) and refreshes in the background. Personal answers are keyed by the signed-in user and wiped on sign-out.
 */
type Entry<T> = { t: number; v: T };
const mem = new Map<string, Entry<any>>();
const PREFIX = "fs-c:";

const userKey = () => { try { return (localStorage.getItem("fs-token") || "guest").slice(0, 10); } catch { return "guest"; } };
export const ck = (name: string) => `${name}|${userKey()}`;

function read<T>(key: string): Entry<T> | undefined {
  const m = mem.get(key);
  if (m) return m;
  try { const s = localStorage.getItem(PREFIX + key); if (s) { const e = JSON.parse(s) as Entry<T>; mem.set(key, e); return e; } } catch {}
  return undefined;
}
function write<T>(key: string, v: T) {
  const e = { t: Date.now(), v };
  mem.set(key, e);
  try { localStorage.setItem(PREFIX + key, JSON.stringify(e)); } catch { /* storage full: memory copy still works */ }
}
export function dropCache(prefix: string) {
  for (const k of [...mem.keys()]) if (k.startsWith(prefix)) mem.delete(k);
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX + prefix)).forEach((k) => localStorage.removeItem(k)); } catch {}
}
export function clearCache() {
  mem.clear();
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch {}
}

/** Fresh cache hit when younger than ttl; otherwise fetch. If the network fails the stale copy is used (offline mode). */
export async function cachedGet<T>(key: string, fetcher: () => Promise<T>, ttl = 60_000): Promise<T> {
  const hit = read<T>(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  try { const v = await fetcher(); write(key, v); return v; } catch (e) { if (hit) return hit.v; throw e; }
}
export const cachedApi = <T,>(path: string, ttl = 60_000) => cachedGet<T>(ck(path), () => api<T>(path), ttl);

/** Stale-while-revalidate hook: shows cached data at once, then swaps in fresh data. */
export function useCached<T>(key: string | null, fetcher: () => Promise<T>, ttl = 30_000) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState(false);
  const fetchRef = useRef(fetcher); fetchRef.current = fetcher;
  const load = useCallback((force = false) => {
    if (!key) return () => {};
    let off = false;
    const hit = read<T>(key);
    if (hit) { setData(hit.v); setFresh(Date.now() - hit.t < ttl); }
    if (!force && hit && Date.now() - hit.t < ttl) return () => {};
    fetchRef.current().then((v) => { write(key, v); if (!off) { setData(v); setError(null); setFresh(true); } })
      .catch((e) => { if (!off && !hit) setError(e.message); });
    return () => { off = true; };
  }, [key, ttl]);
  useEffect(() => load(), [load]);
  return { data, error, fresh, reload: () => load(true) };
}
