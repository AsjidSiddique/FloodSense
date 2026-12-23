"use client";
import { useEffect, useRef, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CloudRain, Droplets, Loader2, Thermometer, TrendingUp, Waves, WifiOff } from "lucide-react";
import { api } from "@/lib/api";
import { WxIcon } from "@/components/features/ConditionsCard";
import { useT } from "@/lib/i18n";

export type Day = { date: string; weekday: string; rain_mm: number | null; rain_prob: number | null; temp_max: number | null; temp_min?: number | null; weather?: { label: string; icon: string } | null; river: number | null; river_ratio: number | null; probability: number; level: string; color: string; why: string[]; aqi?: number | null; hours?: Hour[] };
export type Hour = { time: string; temp: number | null; rain_mm: number | null; rain_prob: number | null; aqi: number | null; probability: number; color: string };

// US AQI bands, same order as the air quality scale above the weekly card
const AQI: [number, string, string][] = [[50, "#16a34a", "Good"], [100, "#ca8a04", "Moderate"], [150, "#ea580c", "Sensitive"], [200, "#dc2626", "Unhealthy"], [300, "#9333ea", "Very unhealthy"], [Infinity, "#be123c", "Hazardous"]];
export const aqiBand = (v: number) => AQI.find((b) => v <= b[0])!;

function HourPanel({ day, title, nowHour }: { day: Day; title: string; nowHour: string | null }) {
  const { t } = useT();
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current, cur = el?.querySelector<HTMLElement>("[data-now]");
    if (el) el.scrollLeft = cur ? cur.offsetLeft - el.offsetLeft - 8 : 0;
  }, [day.date, nowHour]);
  return (
    <div className="mt-1 rounded-2xl border border-slate-200 bg-slate-50 p-3" style={{ borderTop: `3px solid ${day.color}` }}>
      <p className="text-sm font-bold text-slate-800">{title}: {t("hour by hour")}</p>
      <div ref={strip} dir="ltr" className="relative mt-2 flex gap-1.5 overflow-x-auto pb-2" tabIndex={0}>
        {day.hours!.map((h) => {
          const now = nowHour === h.time.slice(0, 2);
          const c = h.aqi != null ? aqiBand(h.aqi)[1] : "#94a3b8";
          return (
            <div key={h.time} data-now={now || undefined} className={`w-16 shrink-0 rounded-xl border px-1 py-2 text-center ${now ? "border-sky-500 ring-2 ring-sky-500/40" : "border-slate-200"}`}>
              <p className="text-[11px] font-semibold text-slate-500">{now ? t("Now") : h.time}</p>
              <p className="mt-1 text-base font-extrabold text-slate-800">{h.temp != null ? `${Math.round(h.temp)}°` : "-"}</p>
              <p className="text-xs font-bold" style={{ color: h.color }}>{Math.round(h.probability * 100)}%</p>
              <p className="mt-1 text-[10px] text-sky-500">{h.rain_prob != null ? `${h.rain_prob}%` : "-"} · {h.rain_mm ?? 0}</p>
              <div className="mx-auto mt-2 flex h-12 w-2.5 items-end overflow-hidden rounded-full bg-slate-200">
                <span className="block w-full rounded-full" style={{ height: `${h.aqi != null ? Math.min(100, h.aqi / 3) : 0}%`, background: c }} />
              </div>
              <p className="mt-1 text-xs font-bold" style={{ color: c }}>{h.aqi ?? "-"}</p>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-500">{t("Each hour: temperature, flood risk, rain chance and mm, then AQI. Hourly flood risk is an estimate from the rain of the previous 24 hours.")}</p>
    </div>
  );
}
export type Week = { now?: { temp: number | null; feels_like: number | null; time: string | null }; city: string; estimated_from: string | null; factors: Record<string, number>; monsoon_level: string; baseline: number; days: Day[]; peak: { date: string; weekday: string; probability: number; level: string }; headline: string; high_days: number; live: boolean; sources: string[]; source: string; today: { temp_max: number | null; rain_mm: number | null; rain_prob: number | null } };
export type PlaceRef = { city_id?: string; lat?: number; lon?: number; name?: string };

/** Weekly flood prediction: the risk model re-run for each of the next 7 days with that day's Open-Meteo rain and river-flow forecast.
 *  It follows the sliders, so changing a factor changes the week. */
export default function WeekForecast({ place, factors, level, onData }: { place: PlaceRef; factors?: Record<string, number>; level?: string; onData?: (w: Week) => void }) {
  const { t } = useT();
  const [w, setW] = useState<Week | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState(false);
  const seq = useRef(0);
  const [open, setOpen] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);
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
          {w.now?.temp != null && <span className="font-bold text-slate-800">{t("Now")} {Math.round(w.now.temp)}°C</span>}
          <span className="inline-flex items-center gap-1"><Thermometer className="h-3.5 w-3.5 text-orange-500" />{t("High")} {Math.round(w.today.temp_max)}°C{w.days[0]?.temp_min != null && ` · ${t("Low")} ${Math.round(w.days[0].temp_min!)}°C`}</span>
          {w.today.rain_mm != null && <span className="inline-flex items-center gap-1"><CloudRain className="h-3.5 w-3.5 text-sky-500" />{w.today.rain_mm} mm</span>}
          {w.today.rain_prob != null && <span className="inline-flex items-center gap-1"><Droplets className="h-3.5 w-3.5 text-sky-500" />{w.today.rain_prob}% {t("rain chance")}</span>}
        </p>
      )}
      <div onMouseLeave={() => { if (!pinned) setOpen(null); }} onKeyDown={(e) => { if (e.key === "Escape") { setOpen(null); setPinned(false); } }}>
      <div className="-mx-1 mt-3 flex snap-x gap-2 overflow-x-auto px-1 pb-2 lg:grid lg:grid-cols-7 lg:overflow-visible" role="list" aria-label={t("Seven day forecast")}>
        {w.days.map((d, i) => {
          const peak = d.date === w.peak.date;
          return (
            <div key={d.date} role="listitem" tabIndex={0} aria-expanded={open === i}
              onMouseEnter={() => { if (!pinned) setOpen(i); }} onFocus={() => { if (!pinned) setOpen(i); }}
              onClick={() => { if (pinned && open === i) { setPinned(false); setOpen(null); } else { setOpen(i); setPinned(true); } }}
              className={`min-w-[6.5rem] flex-1 cursor-pointer snap-start rounded-xl border p-2.5 text-center transition motion-safe:hover:-translate-y-1 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-sky-500 ${open === i ? "border-sky-500 ring-2 ring-sky-500/40" : peak ? "border-slate-400" : "border-slate-200"}`} style={{ borderTop: `4px solid ${d.color}` }}>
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
              {d.aqi != null && <p className="mt-1.5 rounded-lg px-1 py-1 text-[11px] font-bold" style={{ color: aqiBand(d.aqi)[1], background: `${aqiBand(d.aqi)[1]}22` }} title={t(aqiBand(d.aqi)[2])}>AQI {d.aqi}</p>}
              {peak && <p className="mt-1.5 rounded-full bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">{t("Peak")}</p>}
            </div>
          );
        })}
      </div>
      {open != null && w.days[open]?.hours?.length ? <HourPanel day={w.days[open]} title={open === 0 ? t("Today") : w.days[open].weekday} nowHour={open === 0 ? w.now?.time?.slice(11, 13) ?? null : null} /> : null}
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
