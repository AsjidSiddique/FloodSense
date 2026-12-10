"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CloudRain, CloudOff, Droplets, Umbrella } from "lucide-react";
import { api, RankRow, pct } from "@/lib/api";
import { getCities, getRank } from "@/lib/api/cities";
import { ErrorBox, LevelChip, PageHead, Spinner, Stat } from "@/components/ui";

type Day = { date: string; rain_mm: number; rain_prob: number | null; temp_max: number | null };
type Row = { id: string; name: string; days: Day[]; total_mm: number };

const heat = (mm: number) => (mm < 0.5 ? "#f8fafc" : mm < 5 ? "#e0f2fe" : mm < 15 ? "#7dd3fc" : mm < 30 ? "#38bdf8" : mm < 60 ? "#0284c7" : "#4338ca");
const heatText = (mm: number) => (mm >= 15 ? "#fff" : "#334155");

export default function OutlookPage() {
  const { t } = useT();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [rank, setRank] = useState<Record<string, RankRow>>({});
  const [ok, setOk] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [prov, setProv] = useState("All");
  const [provOf, setProvOf] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      const cities = await getCities();
      setProvOf(Object.fromEntries(cities.map((c) => [c.id, c.province])));
      getRank(cities).then((r) => setRank(Object.fromEntries(r.map((x) => [x.id, x])))).catch(() => {});
      const out = await api<{ available: boolean; rows: Row[] }>("/api/outlook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: cities.map((c) => ({ id: c.id, name: c.name, lat: c.lat, lon: c.lon })) }) });
      setOk(out.available); setRows([...out.rows].sort((a, b) => b.total_mm - a.total_mm));
    })().catch((e) => setErr(e.message));
  }, []);

  const shown = useMemo(() => (rows ?? []).filter((r) => prov === "All" || provOf[r.id] === prov), [rows, prov, provOf]);
  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!rows) return <Spinner label={t("Fetching forecast")} />;
  const dates = rows[0]?.days.map((d) => d.date) ?? [];
  const wettest = rows[0];
  const heavy = rows.filter((r) => r.total_mm >= 50).length;
  const next3 = [...rows].sort((a, b) => b.days.slice(0, 3).reduce((s, d) => s + d.rain_mm, 0) - a.days.slice(0, 3).reduce((s, d) => s + d.rain_mm, 0))[0];
  const provinces = ["All", ...Array.from(new Set(Object.values(provOf)))];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("7-day rain outlook")} subtitle={t("Forecast rainfall (mm) for every area, next to its current flood-risk level. Source: Open-Meteo.")} right={<select className="field w-44" value={prov} onChange={(e) => setProv(e.target.value)}>{provinces.map((p) => <option key={p}>{p}</option>)}</select>} />
      {!ok || rows.length === 0 ? (
        <div className="card grid place-items-center px-6 py-16 text-center"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><CloudOff className="h-7 w-7" /></span><p className="mt-3 font-semibold text-slate-800">{t("Forecast not available")}</p><p className="muted mt-1 max-w-md">{t("The backend could not reach the weather service (it needs internet). Risk predictions are not affected.")}</p></div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <Stat label={t("Wettest week")} value={wettest.name} sub={`${wettest.total_mm} mm in 7 days`} icon={<CloudRain className="h-5 w-5 text-sky-500" />} />
            <Stat label={t("Heaviest next 3 days")} value={next3.name} sub={`${next3.days.slice(0, 3).reduce((s, d) => s + d.rain_mm, 0).toFixed(0)} mm`} icon={<Umbrella className="h-5 w-5 text-indigo-500" />} />
            <Stat label={t("Areas with 50 mm or more")} value={`${heavy} of ${rows.length}`} sub="over the next 7 days" icon={<Droplets className="h-5 w-5 text-orange-500" />} />
          </section>
          <div className="card overflow-hidden"><div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-3 text-left">{t("Area")}</th><th className="px-3 py-3 text-left">{t("Risk now")}</th>{dates.map((d) => <th key={d} className="px-2 py-3 text-center">{new Date(d).toLocaleDateString([], { weekday: "short", day: "numeric" })}</th>)}<th className="px-4 py-3 text-right">{t("Total")}</th></tr></thead>
              <tbody>{shown.map((r) => {
                const k = rank[r.id];
                return (
                  <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-2"><Link href={`/city/${r.id}`} className="font-semibold text-slate-800 hover:text-sky-700">{r.name}</Link></td>
                    <td className="px-3 py-2">{k ? <span className="flex items-center gap-2"><b className="tabular-nums" style={{ color: k.color }}>{pct(k.probability, 0)}</b><LevelChip level={k.level} color={k.color} /></span> : "-"}</td>
                    {r.days.map((d) => <td key={d.date} className="px-1 py-1.5 text-center"><div className="mx-auto w-14 rounded-lg py-1.5 text-xs font-semibold tabular-nums" style={{ background: heat(d.rain_mm), color: heatText(d.rain_mm) }} title={`${d.rain_prob ?? "?"}% chance, max ${d.temp_max ?? "?"}°C`}>{d.rain_mm < 0.5 ? "-" : d.rain_mm.toFixed(d.rain_mm < 10 ? 1 : 0)}</div></td>)}
                    <td className="px-4 py-2 text-right font-bold tabular-nums text-slate-800">{r.total_mm}</td>
                  </tr>);
              })}</tbody>
            </table></div></div>
          <p className="muted px-1">{t("Colour scale: under 5 mm, 5 to 15, 15 to 30, 30 to 60, over 60 mm per day. Hover a cell for rain probability and temperature. Rain is only one input; flood risk also depends on drainage, rivers and terrain.")}</p>
        </>
      )}
    </div>
  );
}
