"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { deviceId } from "@/lib/alerts/device";

type Counts = { staff: { pending: number; unseen: number; going: number } | null; mine: { active: number; unseen: number } };
const EMPTY: Counts = { staff: null, mine: { active: 0, unseen: 0 } };
const Ctx = createContext<{ c: Counts; refresh: () => void }>({ c: EMPTY, refresh: () => {} });
export const useReqBadges = () => useContext(Ctx);

/** Numbers for the menu: how many shelter requests wait for staff, and how many answers a family has not looked at yet. */
export function RequestBadgesProvider({ children }: { children: React.ReactNode }) {
  const { actor } = useOps();
  const [c, setC] = useState<Counts>(EMPTY);
  const refresh = useCallback(() => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    opsApi<Counts>(`/api/shelter-requests/counts?device_id=${deviceId()}`).then(setC).catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    const i = setInterval(refresh, 20000);
    const v = () => refresh();
    document.addEventListener("visibilitychange", v); window.addEventListener("fs-requests", v);
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", v); window.removeEventListener("fs-requests", v); };
  }, [refresh, actor?.id, actor?.role]);
  const value = useMemo(() => ({ c, refresh }), [c, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
/** call after the user changes a request so the numbers update at once */
export const pingRequests = () => { try { window.dispatchEvent(new Event("fs-requests")); } catch {} };
