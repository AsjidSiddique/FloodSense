"use client";
import { AlertTriangle, Loader2 } from "lucide-react";
import Link from "next/link";
import { ReactNode, useEffect, useRef, useState } from "react";

/** Counts up to a number when it first appears. */
export function CountUp({ value, decimals = 0, suffix = "" }: { value: number; decimals?: number; suffix?: string }) {
  const [v, setV] = useState(0);
  const done = useRef(false);
  useEffect(() => {
    if (done.current || typeof window === "undefined") { setV(value); return; }
    done.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(value); return; }
    const t0 = performance.now(), dur = 900;
    let raf = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / dur); setV(value * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{v.toFixed(decimals)}{suffix}</>;
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-500" role="status">
      <span className="relative grid h-14 w-14 place-items-center">
        <span className="absolute inset-0 animate-ping2 rounded-full bg-sky-300/50" />
        <span className="absolute inset-2 animate-ping2 rounded-full bg-sky-400/40 [animation-delay:.5s]" />
        <span className="relative grid h-10 w-10 animate-floaty place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 text-white shadow-glow"><Loader2 className="h-5 w-5 animate-spin" /></span>
      </span>
      <span className="text-sm font-medium">{label}...</span>
    </div>
  );
}

export function ErrorBox({ message, hint }: { message: string; hint?: string }) {
  return (
    <div className="card card-pad border-rose-200 bg-rose-50/60">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
        <div>
          <p className="font-semibold text-rose-800">Something went wrong</p>
          <p className="mt-0.5 text-sm text-rose-700">{message}</p>
          {hint && <p className="mt-2 text-xs text-rose-600/80">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

export function PageHead({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 animate-fadeUp">
      <div>
        <span className="mb-2 block h-1 w-14 rounded-full" style={{ background: "linear-gradient(90deg,var(--acc1),var(--acc2))" }} />
        <h1 className="text-gradient text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function LevelChip({ level, color }: { level: string; color: string }) {
  return (
    <span className="chip" style={{ background: color + "1f", color }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {level}
    </span>
  );
}

const TINTS = ["from-sky-500 to-blue-600", "from-indigo-500 to-violet-600", "from-emerald-500 to-teal-600", "from-amber-400 to-orange-500", "from-rose-500 to-pink-600"];
export function Stat({ label, value, sub, icon, tint = 0, href }: { label: string; value: ReactNode; sub?: string; icon?: ReactNode; tint?: number; href?: string }) {
  const num = typeof value === "number" ? value : null;
  const wrap = (c: ReactNode) => href ? <Link href={href} className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500" title="Open the details">{c}</Link> : <>{c}</>;
  return wrap(
    <div className={`card card-pad lift relative overflow-hidden ${href ? "cursor-pointer hover:shadow-lg" : ""}`}>
      <span className={`pointer-events-none absolute -end-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br ${TINTS[tint % TINTS.length]} opacity-[.12] blur-xl`} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        {icon}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{num !== null && Number.isFinite(num) ? <CountUp value={num} decimals={Number.isInteger(num) ? 0 : 1} /> : value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
      {href && <p className="mt-1 text-[11px] font-semibold text-sky-600">See details ›</p>}
    </div>
  );
}
