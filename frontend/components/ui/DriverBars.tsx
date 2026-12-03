"use client";
import { Driver } from "@/lib/api";

export default function DriverBars({ drivers, count = 8 }: { drivers: Driver[]; count?: number }) {
  const top = drivers.slice(0, count);
  const max = Math.max(0.01, ...top.map((d) => Math.abs(d.impact_pp)));
  return (
    <ul className="space-y-2">
      {top.map((d) => {
        const w = (Math.abs(d.impact_pp) / max) * 50;
        const up = d.impact_pp >= 0;
        return (
          <li key={d.key} className="grid grid-cols-[1.1fr_1fr_4.5rem] items-center gap-2 text-xs">
            <span className="truncate text-slate-600" title={d.label}>{d.label}</span>
            <div className="relative h-3 rounded-full bg-slate-100">
              <div className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />
              <div
                className="absolute inset-y-0 rounded-full transition-all duration-500"
                style={{
                  width: `${w}%`,
                  left: up ? "50%" : `${50 - w}%`,
                  background: up ? "linear-gradient(90deg,#fb923c,#ef4444)" : "linear-gradient(90deg,#10b981,#34d399)",
                }}
              />
            </div>
            <span className={`whitespace-nowrap text-right font-semibold tabular-nums ${up ? "text-orange-600" : "text-emerald-600"}`}>
              {up ? "+" : ""}{d.impact_pp.toFixed(2)} pp
            </span>
          </li>
        );
      })}
    </ul>
  );
}
