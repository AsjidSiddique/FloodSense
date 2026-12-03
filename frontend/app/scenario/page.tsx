"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, CheckCircle2, RotateCcw, Save } from "lucide-react";
import { api, City, Meta, PredictResult, pct } from "@/lib/api";
import { getCities } from "@/lib/api/cities";
import { getSupabaseData } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import { ErrorBox, LevelChip, PageHead, Spinner } from "@/components/ui";
import Gauge from "@/components/ui/Gauge";
import { scoreColor } from "@/components/ui/Slider";

const LEVERS = ["Encroachments", "DrainageSystems", "Siltation", "RiverManagement", "DeterioratingInfrastructure", "IneffectiveDisasterPreparedness",
  "InadequatePlanning", "PoliticalFactors", "DamsQuality", "Deforestation", "WetlandLoss", "Watersheds", "AgriculturalPractices", "Urbanization"];

async function predict(factors: Record<string, number>, level: string) {
  return api<PredictResult>("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ factors, monsoon_level: level, save: false }) });
}

export default function ScenarioPage() {
  const { t } = useT();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [cityId, setCityId] = useState("");
  const [cut, setCut] = useState<Record<string, number>>({});
  const [before, setBefore] = useState<PredictResult | null>(null);
  const [after, setAfter] = useState<PredictResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [savedScn, setSavedScn] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    Promise.all([api<Meta>("/api/meta"), getCities()])
      .then(([m, c]) => { setMeta(m); setCities(c); setCityId(c.find((x) => x.id === "sukkur")?.id ?? c[0].id); })
      .catch((e) => setErr(e.message));
  }, []);

  const city = cities.find((c) => c.id === cityId);
  useEffect(() => { setCut({}); setSavedScn(false); }, [cityId]);
  useEffect(() => { setSavedScn(false); }, [cut]);

  const scenario = useMemo(() => {
    if (!city) return null;
    const f = { ...city.factors };
    Object.entries(cut).forEach(([k, v]) => (f[k] = Math.max(0, f[k] - v)));
    return f;
  }, [city, cut]);

  useEffect(() => { if (city) predict(city.factors, city.monsoon_level).then(setBefore).catch((e) => setErr(e.message)); }, [city]);
  useEffect(() => {
    if (!city || !scenario) return;
    const t = setTimeout(() => predict(scenario, city.monsoon_level).then(setAfter).catch((e) => setErr(e.message)), 200);
    return () => clearTimeout(t);
  }, [city, scenario]);

  const saveScenario = async () => {
    const sb = getSupabaseData();
    if (!sb || !user || !city || !scenario || !after) return;
    const { error } = await sb.from("predictions").insert({ user_id: user.id, city_id: city.id, city_label: `${city.name} (scenario)`, factors: scenario, monsoon_level: city.monsoon_level, probability: after.probability, risk_level: after.level, high_risk: after.high_risk, source: "scenario", note: `Improvement points: ${Object.values(cut).reduce((a, b) => a + b, 0)}` });
    if (error) setErr(error.message); else setSavedScn(true);
  };

  if (err && !meta) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!meta || !city) return <Spinner />;

  const label = Object.fromEntries(meta.factors.map((f) => [f.key, f.label]));
  const worst = [...LEVERS].sort((a, b) => city.factors[b] - city.factors[a]);
  const preset = (n: number, k: number) => setCut(Object.fromEntries(worst.slice(0, k).map((key) => [key, Math.min(n, city.factors[key])])));
  const totalCut = Object.values(cut).reduce((a, b) => a + b, 0);
  const delta = before && after ? (after.probability - before.probability) * 100 : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("What-if scenario")} subtitle={t("Pick an area, lower the problems you could fix, and see how much the flood risk drops.")}
        right={<button onClick={() => setCut({})} className="btn-ghost"><RotateCcw className="h-4 w-4" /> {t("Reset")}</button>} />
      {err && <div className="mb-4"><ErrorBox message={err} /></div>}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="card card-pad">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Area")}</label>
                <select className="field" value={cityId} onChange={(e) => setCityId(e.target.value)}>{cities.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.province})</option>)}</select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Quick plans")}</label>
                <div className="flex flex-wrap gap-2">
                  {[["Fix top 3 by 3", 3, 3], ["Top 5 by 2", 2, 5], ["Top 8 by 2", 2, 8]].map(([t, n, k]) => (
                    <button key={t as string} onClick={() => preset(n as number, k as number)} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-sky-300 hover:bg-sky-50">{t}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="card card-pad">
            <h2 className="h-section">{t("Improvements you control")}</h2>
            <p className="muted mb-4">{t("Slide to lower a score. The biggest problems are listed first.")}</p>
            <div className="space-y-3">
              {worst.map((k) => {
                const base = city.factors[k], c = cut[k] ?? 0, now = base - c;
                return (
                  <div key={k} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-700">{label[k]}</span>
                      <span className="flex items-center gap-1.5 tabular-nums">
                        <span className="rounded-md px-1.5 py-0.5 text-xs font-bold text-white" style={{ background: scoreColor(base) }}>{base}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <span className="rounded-md px-1.5 py-0.5 text-xs font-bold text-white" style={{ background: scoreColor(now) }}>{now}</span>
                      </span>
                    </div>
                    <input type="range" className="rng" min={0} max={base} step={1} value={c} style={{ background: `linear-gradient(to right,#0ea5e9 ${base ? (c / base) * 100 : 0}%,#e2e8f0 ${base ? (c / base) * 100 : 0}%)`, ["--thumb" as any]: "#0ea5e9" }} onChange={(e) => setCut((s) => ({ ...s, [k]: Number(e.target.value) }))} aria-label={label[k]} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <div className="space-y-6 lg:sticky lg:top-20">
            <div className="card card-pad">
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{t("Now")}</p>
                  {before && <><p className="mt-1 text-3xl font-extrabold tabular-nums" style={{ color: before.color }}>{pct(before.probability)}</p><LevelChip level={before.level} color={before.color} /></>}
                </div>
                <div className="rounded-2xl bg-sky-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-600">{t("With your plan")}</p>
                  {after && <><p className="mt-1 text-3xl font-extrabold tabular-nums" style={{ color: after.color }}>{pct(after.probability)}</p><LevelChip level={after.level} color={after.color} /></>}
                </div>
              </div>
              <div className={`mt-4 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${delta < -0.005 ? "bg-emerald-50 text-emerald-800" : delta > 0.005 ? "bg-rose-50 text-rose-800" : "bg-slate-50 text-slate-500"}`}>
                {delta < -0.005 ? <ArrowDown className="h-4 w-4" /> : delta > 0.005 ? <ArrowUp className="h-4 w-4" /> : null}
                {Math.abs(delta) < 0.005 ? "No change yet. Move a slider." : `${delta > 0 ? "+" : ""}${delta.toFixed(2)} percentage points from ${totalCut} point${totalCut === 1 ? "" : "s"} of improvement`}
              </div>
              {before && after && before.level !== after.level && <p className="mt-3 text-center text-sm text-slate-600">{t("Level changes from")} <b>{before.level}</b> to <b>{after.level}</b>.</p>}
              {user && after && <button onClick={saveScenario} disabled={savedScn || totalCut === 0} className="btn-ghost mt-3 w-full">{savedScn ? <><CheckCircle2 className="h-4 w-4" /> {t("Saved to my history")}</> : <><Save className="h-4 w-4" /> {t("Save this scenario")}</>}</button>}
              {after && <div className="mt-2"><Gauge probability={after.probability} color={after.color} level={after.level} /></div>}
            </div>
            <p className="muted px-1">{t("Every factor carries about the same weight in this model, so each point you remove lowers the risk by roughly half a percentage point. This is a simulation on the dataset's formula, not an engineering forecast.")}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
