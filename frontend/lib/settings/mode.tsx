"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type Mode = "light" | "dark" | "system";
export type BgLevel = "full" | "lite" | "off";
type Ctx = { mode: Mode; resolved: "light" | "dark"; setMode: (m: Mode) => void; bg: BgLevel; setBg: (b: BgLevel) => void; reset: () => void };
const C = createContext<Ctx>({ mode: "system", resolved: "light", setMode: () => {}, bg: "full", setBg: () => {}, reset: () => {} });
export const useMode = () => useContext(C);

const MODE_KEY = "fs-mode", BG_KEY = "fs-bg";

function apply(resolved: "light" | "dark", animate: boolean) {
  const el = document.documentElement;
  if (animate) { el.classList.add("theme-anim"); window.setTimeout(() => el.classList.remove("theme-anim"), 450); }
  el.classList.toggle("dark", resolved === "dark");
  el.style.colorScheme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0b1220" : "#0284c7");
}

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<Mode>("system");
  const [bg, setBgState] = useState<BgLevel>("full");
  const [sysDark, setSysDark] = useState(false);

  useEffect(() => {
    const m = localStorage.getItem(MODE_KEY) as Mode | null;
    const b = localStorage.getItem(BG_KEY) as BgLevel | null;
    if (m === "light" || m === "dark" || m === "system") setModeState(m);
    if (b === "full" || b === "lite" || b === "off") setBgState(b);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSysDark(mq.matches);
    const on = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const resolved: "light" | "dark" = mode === "system" ? (sysDark ? "dark" : "light") : mode;
  useEffect(() => { apply(resolved, false); }, [resolved]);
  useEffect(() => { document.documentElement.dataset.bg = bg; }, [bg]);

  const setMode = useCallback((m: Mode) => {
    localStorage.setItem(MODE_KEY, m); setModeState(m);
    const r = m === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : m;
    apply(r, true);
  }, []);
  const setBg = useCallback((b: BgLevel) => { localStorage.setItem(BG_KEY, b); setBgState(b); }, []);
  const reset = useCallback(() => { setMode("system"); setBg("full"); }, [setMode, setBg]);
  const value = useMemo(() => ({ mode, resolved, setMode, bg, setBg, reset }), [mode, resolved, setMode, bg, setBg, reset]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

/** Inline script (runs before paint) so there is no white flash when the saved mode is dark. */
export const NO_FLASH = `(function(){try{var m=localStorage.getItem("fs-mode")||"system";var d=m==="dark"||(m==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;if(d){e.classList.add("dark");e.style.colorScheme="dark"}e.dataset.bg=localStorage.getItem("fs-bg")||"full"}catch(x){}})();`;
