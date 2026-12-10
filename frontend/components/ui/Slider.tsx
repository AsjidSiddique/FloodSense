"use client";
import { Info } from "lucide-react";

export function scoreColor(v: number, max = 10) {
  const t = Math.min(1, Math.max(0, v / max));
  const hue = 150 - t * 150; // green -> red
  return `hsl(${hue} 78% 45%)`;
}

export default function Slider({
  label, hint, value, onChange, edited, max = 10,
}: { label: string; hint: string; value: number; onChange: (v: number) => void; edited?: boolean; max?: number }) {
  const c = scoreColor(value, max);
  const fill = (value / max) * 100;
  return (
    <div className="group rounded-xl border border-slate-100 bg-slate-50/50 p-3 transition hover:border-sky-200 hover:bg-white">
      <div className="mb-2 flex items-center justify-between gap-2">
        <label className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-slate-700">
          <span className="truncate">{label}</span>
          <span className="relative">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-sky-500" />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-48 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] font-normal leading-snug text-white shadow-xl group-hover:block">
              {hint}
            </span>
          </span>
          {edited && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" title="Changed from the city preset" />}
        </label>
        <span className="min-w-[2rem] rounded-lg px-2 py-0.5 text-center text-sm font-bold tabular-nums text-white" style={{ background: c }}>
          {value}
        </span>
      </div>
      <input
        type="range"
        className="rng"
        min={0}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ background: `linear-gradient(to right, ${c} 0%, ${c} ${fill}%, #e2e8f0 ${fill}%, #e2e8f0 100%)`, ["--thumb" as any]: c }}
        aria-label={label}
      />
    </div>
  );
}
