"use client";
import { useT } from "@/lib/i18n";
import { useRef, useState } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileSpreadsheet, Loader2, UploadCloud } from "lucide-react";
import { API, pct } from "@/lib/api";
import { ErrorBox, LevelChip, PageHead } from "@/components/ui";

type Row = { row: number; name: string; monsoon_level: string; probability: number; high_risk: boolean; level: string; color: string };
type Out = { count: number; rows: Row[]; errors: { row: number; error: string }[]; summary: Record<string, number> };
const COL: Record<string, string> = { Low: "#10b981", Moderate: "#f59e0b", High: "#f97316", Severe: "#ef4444" };

export default function BatchPage() {
  const { t } = useT();
  const [out, setOut] = useState<Out | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const run = async (f: File | null) => {
    if (!f) return;
    setBusy(true); setErr(null); setOut(null); setName(f.name);
    const fd = new FormData(); fd.append("file", f);
    try {
      const r = await fetch(`${API}/api/predict-batch`, { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(typeof j.detail === "string" ? j.detail : r.statusText);
      setOut({ ...j, rows: [...j.rows].sort((a: Row, b: Row) => b.probability - a.probability) });
    } catch (e: any) { setErr(e.message?.includes("Failed to fetch") ? `Cannot reach the API at ${API}.` : e.message); }
    finally { setBusy(false); }
  };

  const download = () => {
    if (!out) return;
    const csv = ["row,name,monsoon_level,probability_percent,level,high_risk", ...out.rows.map((r) => `${r.row},"${r.name.replace(/"/g, '""')}",${r.monsoon_level},${(r.probability * 100).toFixed(2)},${r.level},${r.high_risk}`)].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "floodsense_predictions.csv"; a.click();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Batch prediction")} subtitle={t("Upload a CSV with one row per area and the 20 factor columns. Get a risk score for every row.")}
        right={<a href={`${API}/api/template.csv`} className="btn-ghost"><Download className="h-4 w-4" /> {t("Download template")}</a>} />
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); run(e.dataTransfer.files?.[0] ?? null); }} onClick={() => input.current?.click()}
        className={`card grid cursor-pointer place-items-center border-2 border-dashed px-6 py-12 text-center transition ${drag ? "border-sky-400 bg-sky-50" : "border-slate-300 hover:border-sky-300 hover:bg-sky-50/40"}`}>
        <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => run(e.target.files?.[0] ?? null)} />
        {busy ? <Loader2 className="h-8 w-8 animate-spin text-sky-500" /> : <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 text-sky-600"><UploadCloud className="h-7 w-7" /></span>}
        <p className="mt-3 font-semibold text-slate-800">{busy ? "Scoring..." : name || "Drop a CSV here, or click to browse"}</p>
        <p className="muted mt-1">{t("Columns: city, the 20 factor names, monsoon_level (optional). Scores 0 to 10.")}</p>
      </div>
      {err && <div className="mt-4"><ErrorBox message={err} /></div>}
      {out && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="card card-pad"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Scored")}</p><p className="mt-1 text-3xl font-extrabold">{out.count}</p></div>
            {Object.entries(out.summary).map(([k, v]) => <div key={k} className="card card-pad"><p className="text-xs font-semibold uppercase tracking-wider" style={{ color: COL[k] }}>{k}</p><p className="mt-1 text-3xl font-extrabold">{v}</p></div>)}
          </div>
          <div className="card card-pad">
            <div className="mb-3 flex items-center justify-between"><h2 className="h-section">{t("Results")}</h2><button onClick={download} className="btn-primary"><Download className="h-4 w-4" /> {t("Download CSV")}</button></div>
            <div className="mb-4 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={out.rows.slice(0, 25).map((r) => ({ name: r.name, p: +(r.probability * 100).toFixed(1), c: r.color }))} margin={{ left: -15 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-30} textAnchor="end" height={55} /><YAxis domain={[30, 75]} tick={{ fontSize: 10 }} unit="%" /><Tooltip formatter={(v: any) => `${v}%`} />
                  <Bar dataKey="p" radius={[6, 6, 0, 0]}>{out.rows.slice(0, 25).map((r, i) => <Cell key={i} fill={r.color} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-2.5">{t("Row")}</th><th className="px-4 py-2.5">{t("Area")}</th><th className="px-4 py-2.5">{t("Monsoon")}</th><th className="px-4 py-2.5">{t("Probability")}</th><th className="px-4 py-2.5">{t("Level")}</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {out.rows.map((r) => (
                    <tr key={r.row} className="hover:bg-slate-50/70"><td className="px-4 py-2.5 text-slate-400">{r.row}</td><td className="px-4 py-2.5 font-semibold text-slate-800">{r.name}</td><td className="px-4 py-2.5 text-slate-600">{r.monsoon_level}</td><td className="px-4 py-2.5 font-bold tabular-nums" style={{ color: r.color }}>{pct(r.probability)}</td><td className="px-4 py-2.5"><LevelChip level={r.level} color={r.color} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {out.errors.length > 0 && <div className="card card-pad border-amber-200 bg-amber-50/60"><p className="font-semibold text-amber-900">{out.errors.length} row(s) skipped</p><ul className="mt-2 text-sm text-amber-800">{out.errors.slice(0, 10).map((e) => <li key={e.row}>Row {e.row}: {e.error}</li>)}</ul></div>}
        </div>
      )}
      {!out && !busy && !err && <p className="muted mt-4 flex items-center gap-2"><FileSpreadsheet className="h-4 w-4" /> {t("Tip: download the template first so the column names match exactly.")}</p>}
    </div>
  );
}
