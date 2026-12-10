"use client";
import { useEffect, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";

type D = { city: string; baseline: number; source: string; live: boolean; days: { date: string | null; rain_mm: number | null; probability: number; level: string; color: string }[] };
/** 7-day predicted flood risk: the risk model re-run each day with that day's forecast rain. */
export default function Forecast7({ cityId }: { cityId: string }) {
  const { t } = useT();
  const [demo, setDemo] = useState(false);
  const [d, setD] = useState<D | null>(null);
  useEffect(() => { setD(null); api<D>(`/api/forecast7/${cityId}?demo=${demo}`).then(setD).catch(() => setD(null)); }, [cityId, demo]);
  const rows = d?.days.map((x, i) => ({ day: x.date ? x.date.slice(5) : `+${i + 1}`, risk: +(x.probability * 100).toFixed(1), rain: x.rain_mm ?? 0, level: x.level })) ?? [];
  return (
    <div className="card card-pad">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="h-section">{t("7-day predicted risk")}</h2><p className="muted">{t("The risk model re-run each day with that day's forecast rain.")}</p></div>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-500"><input type="checkbox" className="accent-sky-600" checked={demo} onChange={(e) => setDemo(e.target.checked)} /> {t("Use demo rain")}</label>
      </div>
      {!d ? <p className="muted py-10 text-center">{t("Loading")}...</p> : (
        <>
          <div className="mt-3 h-56" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="r" domain={[30, 90]} tick={{ fontSize: 11 }} unit="%" />
                <YAxis yAxisId="m" orientation="right" tick={{ fontSize: 11 }} unit="mm" hide={!d.days.some((x) => x.rain_mm != null)} />
                <Tooltip />
                <ReferenceLine yAxisId="r" y={55} stroke="#f97316" strokeDasharray="4 4" label={{ value: t("High-risk threshold"), fontSize: 10, fill: "#f97316" }} />
                <Bar yAxisId="m" dataKey="rain" name={t("Rain (mm)")} fill="#bae6fd" radius={[4, 4, 0, 0]} />
                <Line yAxisId="r" type="monotone" dataKey="risk" name={t("Risk (%)")} stroke="#0f172a" strokeWidth={2.5} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className={`mt-2 text-xs ${d.live ? "text-emerald-700" : "text-amber-700"}`}>{t("Source")}: {d.source}</p>
        </>
      )}
    </div>
  );
}
