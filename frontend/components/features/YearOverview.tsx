"use client";
import { useEffect, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarDays, CloudRain, Loader2, Thermometer } from "lucide-react";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { aqiBand, type PlaceRef } from "@/components/features/WeekForecast";

type Month = { month: number; year: number; current: boolean; days: number; tmax: number | null; tmin: number | null; rain_mm: number | null; aqi_max: number | null; aqi_min: number | null; risk_max: number | null; risk_min: number | null; level: string | null; color: string | null };
const NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pct = (v: number) => Math.round(v * 100);

export default function YearOverview({ place }: { place: PlaceRef }) {
  const { t } = useT();
  const [months, setMonths] = useState<Month[] | null>(null);
  const [err, setErr] = useState(false);
  const key = JSON.stringify(place);
  useEffect(() => {
    let off = false;
    setMonths(null); setErr(false);
    api<{ months: Month[] }>("/api/year", { method: "POST", headers: { "Content-Type": "application/json" }, body: key })
      .then((r) => { if (!off) setMonths(r.months); })
      .catch(() => { if (!off) setErr(true); });
    return () => { off = true; };
  }, [key]);

  return (
    <div className="card card-pad">
      <h2 className="h-section flex items-center gap-2"><CalendarDays className="h-5 w-5 text-sky-500" />{t("Month by month")}</h2>
      <p className="muted mt-0.5">{t("Real past weather and air quality for each month. Flood risk is the model's estimate from that weather, not a record of floods.")}</p>
      {!months ? (
        <p className="muted flex items-center justify-center gap-2 py-10">{err ? t("The monthly view could not be loaded. Please try again.") : <><Loader2 className="h-4 w-4 animate-spin" />{t("Loading the year")}...</>}</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {months.map((m) => (
              <div key={m.month} aria-current={m.current || undefined} className={`rounded-xl border p-3 ${m.current ? "border-sky-500 bg-slate-50 ring-2 ring-sky-500/50" : "border-slate-200"}`} style={{ borderTop: `4px solid ${m.color ?? "#94a3b8"}` }}>
                <p className="flex items-baseline justify-between text-sm font-bold text-slate-800">{t(NAMES[m.month - 1])}<span className="text-[10px] font-medium text-slate-400">{m.year}</span></p>
                {m.current && <p className="text-[10px] font-bold text-sky-500">{t("This month, so far")}</p>}
                <p className="mt-2 text-2xl font-extrabold leading-none" style={{ color: m.color ?? undefined }}>{m.risk_max != null ? `${pct(m.risk_max)}%` : "-"}</p>
                <p className="text-[10px] text-slate-500">{m.level ?? ""} · {t("lowest")} {m.risk_min != null ? `${pct(m.risk_min)}%` : "-"}</p>
                <p className="mt-2 flex items-center gap-1 text-xs text-slate-700"><Thermometer className="h-3 w-3 text-orange-500" />{m.tmax != null ? `${Math.round(m.tmax)}°` : "-"} <span className="text-slate-400">/ {m.tmin != null ? `${Math.round(m.tmin)}°` : "-"}</span></p>
                <p className="flex items-center gap-1 text-xs text-slate-700"><CloudRain className="h-3 w-3 text-sky-500" />{m.rain_mm != null ? `${m.rain_mm} mm` : "-"}</p>
                <p className="mt-2 text-[10px] text-slate-500">{t("AQI max / min")}</p>
                <p className="text-sm font-bold">{m.aqi_max != null && m.aqi_min != null ? <><span style={{ color: aqiBand(m.aqi_max)[1] }}>{m.aqi_max}</span><span className="text-slate-400"> / </span><span style={{ color: aqiBand(m.aqi_min)[1] }}>{m.aqi_min}</span></> : "-"}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 h-60" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={months.map((m) => ({ name: NAMES[m.month - 1], rain: m.rain_mm, temp: m.tmax, risk: m.risk_max != null ? pct(m.risk_max) : null }))} margin={{ top: 8, right: 0, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="a" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="r" dataKey="rain" name={t("Rain (mm)")} fill="#7dd3fc" radius={[4, 4, 0, 0]} />
                <Line yAxisId="a" dataKey="risk" name={t("Highest risk (%)")} stroke="#6366f1" strokeWidth={2.5} />
                <Line yAxisId="a" dataKey="temp" name={t("Highest temp (°C)")} stroke="#f97316" strokeWidth={2} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
}
