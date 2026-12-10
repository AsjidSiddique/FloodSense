"use client";
import { useEffect, useRef } from "react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { Problem, runSetupCheck } from "@/lib/diag";

/** Prints setup problems in the browser console (F12), once per page load. Admins also get the server's list. */
export default function DiagInit() {
  const { actor, ready } = useOps();
  const ran = useRef(false);
  useEffect(() => {
    if (!ready || ran.current) return;
    ran.current = true;
    const staff = !!actor && ["admin", "officer", "analyst"].includes(actor.role);
    runSetupCheck(staff, () => opsApi<Problem[]>("/api/config-check")).catch(() => {});
  }, [ready, actor]);
  return null;
}
