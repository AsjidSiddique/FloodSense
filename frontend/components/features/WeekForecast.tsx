"use client";
import { useEffect, useRef, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CloudRain, Droplets, Loader2, Thermometer, TrendingUp, Waves, WifiOff } from "lucide-react";
import { api } from "@/lib/api";
import { WxIcon } from "@/components/features/ConditionsCard";
import { useT } from "@/lib/i18n";

export type Day = { date: string; weekday: string; rain_mm: number | null; rain_prob: number | null; temp_max: number | null; temp_min?: number | null; weather?: { label: string; icon: string } | null; river: number | null; river_ratio: number | null; probability: number; level: string; color: string; why: string[] };
export type Week = { city: string; estimated_from: string | null; factors: Record<string, number>; monsoon_level: string; baseline: number; days: Day[]; peak: { date: string; weekday: string; probability: number; level: string }; headline: string; high_days: number; live: boolean; sources: string[]; source: string; today: { temp_max: number | null; rain_mm: number | null; rain_prob: number | null } };
export type PlaceRef = { city_id?: string; lat?: number; lon?: number; name?: string };

/** Weekly flood prediction: the risk model re-run for each of the next 7 days with that day's Open-Meteo rain and river-flow forecast.
 *  It follows the sliders, so changing a factor changes the week. */
export default function WeekForecast({ place, factors, level, onData }: { place: PlaceRef; factors?: Record<string, number>; level?: string; onData?: (w: Week) => void }) {
  const { t } = useT();
  const [w, setW] = useState<Week | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState(false);
  const seq = useRef(0);
  const key = JSON.stringify([place, factors, level]);
  useEffect(() => {
    const id = ++seq.current;
    setBusy(true);
    const h = setTimeout(() => {
      api<Week>("/api/week", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...place, factors, monsoon_level: level }) })
        .then((r) => { if (id === seq.current) { setW(r); setErr(false); onData?.(r); } })
        .catch(() => { if (id === seq.current) setErr(true); })
        .finally(() => { if (id === seq.current) setBusy(false); });
    }, 350);
    return () => clearTimeout(h);
  }, [key]);                                                                // eslint-disable-line react-hooks/exhaustive-deps

  if (!w) return <div className="card card-pad"><h2 className="h-section">{t("Weekly flood prediction")}</h2>{err ? <p className="muted py-8 text-center"><WifiOff className="me-1 inline h-4 w-4" />{t("The weekly prediction could not be loaded. Check the connection and try again.")}</p> : <p className="muted flex items-center justify-center gap-2 py-10"><Loader2 className="h-4 w-4 animate-spin" />{t("Loading the week")}...</p>}</div>;
  const rows = w.days.map((d) => ({ day: d.weekday, risk: +(d.probability * 100).toFixed(1), rain: d.rain_mm ?? 0 }));
  const lo = Math.max(0, Math.floor(Math.min(...rows.map((r) => r.risk)) / 5) * 5 - 5), hi = Math.min(100, Math.ceil(Math.max(...rows.map((r) => r.risk)) / 5) * 5 + 5);
  const haveRain = w.days.some((d) => d.rain_mm != null);
  return (
    <div className={`card card-pad transition-opacity ${busy ? "opacity-75" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="h-section flex items-center gap-2"><TrendingUp className="h-5 w-5 text-sky-500" /> {t("Weekly flood prediction")} · {w.city}</h2>
          <p className="muted mt-0.5">{t("The risk model re-run for each day with that day's rain and river forecast.")}</p></div>
        {busy && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
      </div>
      <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800">{w.headline}</p>
      {w.today.temp_max != null && (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span className="font-semibold text-slate-400">{t("Weather today")}</span>
          <span className="inline-flex items-center gap-1"><Thermometer className="h-3.5 w-3.5 text-orange-500" />{Math.round(w.today.temp_max)}°C</span>
          {w.today.rain_mm != null && <span className="inline-flex items-center gap-1"><CloudRain className="h-3.5 w-3.5 text-sky-500" />{w.today.rain_mm} mm</span>}
          {w.today.rain_prob != null && <span className="inline-flex items-center gap-1"><Droplets className="h-3.5 w-3.5 text-sky-500" />{w.today.rain_prob}% {t("rain chance")}</span>}
        </p>
      )}
      <div className="-mx-1 mt-3 flex snap-x gap-2 overflow-x-auto px-1 pb-2 lg:grid lg:grid-cols-7 lg:overflow-visible" role="list" aria-label={t("Seven day forecast")}>
        {w.days.map((d, i) => {
          const peak = d.date === w.peak.date;
          return (
            <div key={d.date} role="listitem" className={`min-w-[6.5rem] flex-1 snap-start rounded-xl border p-2.5 text-center ${peak ? "border-slate-400" : "border-slate-200"}`} style={{ borderTop: `4px solid ${d.color}` }}>
              <p className="text-xs font-bold text-slate-700">{i === 0 ? t("Today") : d.weekday}</p>
              <p className="text-[10px] text-slate-400">{d.date.slice(8)}/{d.date.slice(5, 7)}</p>
              {d.weather && <p className="mt-1 flex items-center justify-center gap-1 text-[10px] font-medium text-slate-500" title={d.weather.label}><WxIcon icon={d.weather.icon} className="h-4 w-4" /><span className="truncate">{t(d.weather.label)}</span></p>}
              <p className="mt-1 text-xl font-extrabold leading-none" style={{ color: d.color }}>{Math.round(d.probability * 100)}%</p>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wide" style={{ color: d.color }}>{d.level}</p>
              <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-600">
                <p className="flex items-center justify-center gap-1"><CloudRain className="h-3 w-3 text-sky-500" />{d.rain_mm != null ? `${d.rain_mm} mm` : "-"}{d.rain_prob != null ? <span className="text-slate-400"> · {d.rain_prob}%</span> : null}</p>
                {d.temp_max != null && <p className="flex items-center justify-center gap-1"><Thermometer className="h-3 w-3 text-orange-500" />{Math.round(d.temp_max)}°{d.temp_min != null ? <span className="text-slate-400">/{Math.round(d.temp_min)}°</span> : null}</p>}
                {d.river_ratio != null && <p className="flex items-center justify-center gap-1"><Waves className="h-3 w-3 text-indigo-500" />{d.river_ratio}×</p>}
              </div>
              {peak && <p className="mt-1.5 rounded-full bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">{t("Peak")}</p>}
            </div>
          );
        })}
      </div>
      <div className="mt-2 h-52" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 4, left: -14, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="day" tick={{ fontSize: 11 }} />
            <YAxis yAxisId="r" domain={[lo, hi]} tick={{ fontSize: 11 }} unit="%" />
            <YAxis yAxisId="m" orientation="right" tick={{ fontSize: 11 }} unit="mm" hide={!haveRain} />
            <Tooltip />
            {hi >= 55 && lo <= 55 && <ReferenceLine yAxisId="r" y={55} stroke="#f97316" strokeDasharray="4 4" label={{ value: t("High-risk threshold"), fontSize: 10, fill: "#f97316" }} />}
            <Bar yAxisId="m" dataKey="rain" name={t("Rain (mm)")} fill="#7dd3fc" radius={[4, 4, 0, 0]} />
            <Line yAxisId="r" type="monotone" dataKey="risk" name={t("Risk (%)")} stroke="#6366f1" strokeWidth={2.5} dot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {w.days.some((d) => d.why.length) && <ul className="mt-2 grid gap-x-6 gap-y-0.5 text-[11px] text-slate-500 sm:grid-cols-2">{w.days.filter((d) => d.why.length).map((d) => <li key={d.date}><b className="text-slate-700">{d.weekday}</b>: {d.why.join(", ")}</li>)}</ul>}
      <p className={`mt-2 text-xs ${w.live ? "text-emerald-700" : "text-amber-700"}`}>{t("Data used")}: {w.source}{w.estimated_from ? ` · ${t("factor scores estimated from")} ${w.estimated_from}` : ""}</p>
    </div>
  );
}
