"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/** Thin bar at the top that starts the instant a link is tapped, so the app always feels responsive while the next page loads. */
export default function NavProgress() {
  const path = usePathname();
  const [w, setW] = useState(0);
  const timer = useRef<any>(null);
  const stop = () => { clearInterval(timer.current); setW(100); setTimeout(() => setW(0), 250); };
  const start = () => { clearInterval(timer.current); setW(12); setTimeout(() => setW((x) => (x && x < 100 ? 0 : x)), 10000); timer.current = setInterval(() => setW((x) => (x < 85 ? x + (90 - x) * 0.12 : x)), 120); };

  useEffect(() => { stop(); }, [path]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a") as HTMLAnchorElement | null;
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname === location.pathname) return;
      start();
    };
    document.addEventListener("click", click, true);
    return () => { document.removeEventListener("click", click, true); clearInterval(timer.current); };
  }, []);

  return <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5" style={{ opacity: w ? 1 : 0, transition: "opacity .2s" }}>
    <div className="h-full bg-gradient-to-r from-sky-400 to-indigo-600" style={{ width: `${w}%`, transition: "width .15s ease-out" }} />
  </div>;
}
