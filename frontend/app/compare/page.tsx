"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { Check, Plus } from "lucide-react";
import { api, City, Meta, RankRow, pct } from "@/lib/api";
import { getCities, getRank } from "@/lib/api/cities";
import { ErrorBox, LevelChip, PageHead, Spinner } from "@/components/ui";
import { scoreColor } from "@/components/ui/Slider";

const COLORS = ["#0ea5e9", "#f97316", "#10b981", "#8b5cf6"];

export default function ComparePage() {
  const { t } = useT();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [rank, setRank] = useState<RankRow[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<Meta>("/api/meta"), getCities()])
      .then(async ([m, c]) => { const r = await getRank(c); setMeta(m); setCities(c); setRank(r); setSel(r.slice(0, 3).map((x) => x.id)); })
      .catch((e) => setErr(e.message));
  }, []);

  const chosen = useMemo(() => sel.map((id) => cities.find((c) => c.id === id)!).filter(Boolean), [sel, cities]);
  const groups = useMemo(() => Array.from(new Set(meta?.factors.map((f) => f.group) ?? [])), [meta]);

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!meta) return <Spinner />;

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 4 ? [...s, id] : s));
  const radar = groups.map((g) => {
    const keys = meta.factors.filter((f) => f.group === g).map((f) => f.key);
    const row: Record<string, any> = { group: g.replace(" & ", " and ") };
    chosen.forEach((c) => (row[c.name] = +(keys.reduce((a, k) => a + c.factors[k], 0) / keys.length).toFixed(2)));
    return row;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Compare cities")} subtitle={t("Pick up to 4 areas to see their risk and factor scores side by side.")} />
      <div className="card card-pad mb-6">
        <div className="flex flex-wrap gap-2">
          {cities.map((c) => {
            const on = sel.includes(c.id);
            return (
              <button key={c.id} onClick={() => toggle(c.id)} className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${on ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600 hover:border-sky-300"}`}>
                {on ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} {c.name}
              </button>
            );
          })}
        </div>
        {sel.length >= 4 && <p className="muted mt-3">{t("Maximum of 4 reached. Remove one to add another.")}</p>}
      </div>

      {chosen.length === 0 ? <div className="card card-pad text-center text-slate-500">{t("Select at least one area.")}</div> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {chosen.map((c, i) => {
              const r = rank.find((x) => x.id === c.id)!;
              return (
                <div key={c.id} className="card card-pad" style={{ borderTop: `4px solid ${COLORS[i]}` }}>
                  <div className="flex items-start justify-between"><div><p className="font-semibold text-slate-900">{c.name}</p><p className="text-xs text-slate-400">{c.province}</p></div><LevelChip level={r.level} color={r.color} /></div>
                  <p className="mt-3 text-3xl font-extrabold tabular-nums" style={{ color: r.color }}>{pct(r.probability)}</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${r.probability * 100}%`, background: r.color }} /></div>
                  <Link href={`/predict?city=${c.id}`} className="mt-3 inline-block text-xs font-semibold text-sky-700 hover:underline">{t("Open in predictor")}</Link>
                </div>
              );
            })}
          </div>

          <div className="card card-pad">
            <h2 className="h-section">{t("Factor groups (average score 0 to 10)")}</h2>
            <div className="h-[420px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radar} outerRadius="82%">
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="group" tick={{ fontSize: 12, fill: "#475569" }} />
                  <PolarRadiusAxis domain={[0, 10]} tick={{ fontSize: 10 }} />
                  {chosen.map((c, i) => <Radar key={c.id} dataKey={c.name} stroke={COLORS[i]} fill={COLORS[i]} fillOpacity={0.15} strokeWidth={2} />)}
                  <Legend /><Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                  <tr><th className="px-5 py-3 font-semibold">{t("Factor")}</th>{chosen.map((c, i) => <th key={c.id} className="px-4 py-3 text-center font-semibold" style={{ color: COLORS[i] }}>{c.name}</th>)}</tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <FragmentRows key={g} group={g} factors={meta.factors.filter((f) => f.group === g)} chosen={chosen} />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FragmentRows({ group, factors, chosen }: { group: string; factors: Meta["factors"]; chosen: City[] }) {
  return (
    <>
      <tr className="bg-slate-50/70"><td colSpan={chosen.length + 1} className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">{group}</td></tr>
      {factors.map((f) => {
        const vals = chosen.map((c) => c.factors[f.key]);
        const max = Math.max(...vals);
        return (
          <tr key={f.key} className="border-t border-slate-100">
            <td className="px-5 py-2.5 text-slate-700">{f.label}</td>
            {vals.map((v, i) => (
              <td key={i} className="px-4 py-2.5 text-center">
                <span className={`inline-block min-w-[2.2rem] rounded-lg px-2 py-0.5 text-sm tabular-nums ${v === max && chosen.length > 1 ? "font-bold text-white" : "font-medium text-slate-800"}`} style={{ background: v === max && chosen.length > 1 ? scoreColor(v) : scoreColor(v).replace("hsl(", "hsla(").replace(")", " / .18)") }}>{v}</span>
              </td>
            ))}
          </tr>
        );
      })}
    </>
  );
}
