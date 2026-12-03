"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";

/** Watchlist: saving needs an account (guests are sent to sign in). Kept per account on this device. */
export function useWatchlist() {
  const { user } = useAuth();
  const [ids, setIds] = useState<string[]>([]);
  const key = user ? `floodsense:watch:${user.id}` : null;

  useEffect(() => {
    if (!key) { setIds([]); return; }
    try { setIds(JSON.parse(localStorage.getItem(key) || "[]")); } catch { setIds([]); }
  }, [key]);

  const toggle = useCallback(async (id: string) => {
    if (!key) { window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`; return; }
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    setIds(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  }, [ids, key]);

  return { ids, toggle, has: (id: string) => ids.includes(id) };
}
