"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, ComposedChart, Tooltip, XAxis, YAxis,
} from "recharts";
import { Brain, Cpu, GalleryHorizontal, ImageUp, Layers, SlidersHorizontal, Target, X } from "lucide-react";
import { API, api, Records, pct } from "@/lib/api";
import { ErrorBox, PageHead, Spinner, Stat } from "@/components/ui";

const TABS = [
  { id: "models", label: "Models", icon: Brain },
  { id: "features", label: "Features", icon: Layers },
  { id: "threshold", label: "Threshold", icon: Target },
  { id: "tuning", label: "Optuna tuning", icon: SlidersHorizontal },
  { id: "image", label: "Image model", icon: ImageUp },
  { id: "gallery", label: "Plot gallery", icon: GalleryHorizontal },
] as const;
type TabId = (typeof TABS)[number]["id"];

const tick = { fontSize: 11, fill: "#64748b" };

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="card card-pad">
      <h2 className="h-section">{title}</h2>
      {sub && <p className="muted mb-4">{sub}</p>}
      {!sub && <div className="mb-3" />}
      {children}
    </div>
  );
}

export default function RecordsPage() {
  const { t } = useT();
  const [rec, setRec] = useState<Records | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("models");
  const [filter, setFilter] = useState<"all" | "tabular" | "image">("all");
  const [light, setLight] = useState<{ url: string; caption: string } | null>(null);

  const [rob, setRob] = useState<{ rows: { input_noise_sd: number; label_noise_sd: number; precision: number; recall: number; f1: number }[] } | null>(null);
  useEffect(() => { api<any>("/api/robustness").then(setRob).catch(() => {}); }, []);
  useEffect(() => { api<Records>("/api/records").then(setRec).catch((e) => setErr(e.message)); }, []);

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!rec) return <Spinner />;

  const ms = rec.model_summary;
  const comp = [...rec.comparison].sort((a, b) => b["Test R2"] - a["Test R2"] || a["Test MAE"] - b["Test MAE"]);
  const imp = rec.importance.filter((i) => i.feature !== "MonsoonLevel").concat(rec.importance.filter((i) => i.feature === "MonsoonLevel"));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Training records")} subtitle={t("Everything from the notebook run: model comparison, feature importance, thresholds, Optuna tuning, the image model and every plot.")} />

      <div className="mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-card">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition ${tab === id ? "bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === "models" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label={t("Best model")} value={ms.best_model} sub="saved as risk_model.pkl" />
            <Stat label={t("Test R²")} value={ms.test_r2.toFixed(6)} />
            <Stat label={t("Test MAE")} value={ms.test_mae.toExponential(2)} sub="in probability units" />
            <Stat label={t("Models compared")} value={rec.comparison.length} sub="incl. PCA and tuned variants" />
          </div>
          <Section title={t("Test R² by model")} sub="Higher is better. Ridge and Stacking reach 1.0 because the target is an exact weighted sum.">
            <div className="h-[380px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comp} layout="vertical" margin={{ left: 40, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" domain={[0, 1]} tick={tick} />
                  <YAxis type="category" dataKey="Model" tick={tick} width={170} />
                  <Tooltip formatter={(v: any) => Number(v).toFixed(4)} />
                  <Bar dataKey="Test R2" name="Test R²" radius={[0, 8, 8, 0]}>
                    {comp.map((r, i) => <Cell key={i} fill={r["Test R2"] > 0.99 ? "#0ea5e9" : r["Test R2"] > 0.85 ? "#6366f1" : "#94a3b8"} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                  <tr>{["Model", "CV R² (train)", "Test R²", "Test MAE", "Test RMSE", "Time (s)"].map((h) => <th key={h} className="px-5 py-3 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comp.map((r) => (
                    <tr key={r.Model} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-800">{r.Model}{r.Model === ms.best_model && <span className="chip ml-2 bg-sky-100 text-sky-700">best</span>}</td>
                      <td className="px-5 py-3 tabular-nums">{r["CV R2 (train)"]}</td>
                      <td className="px-5 py-3 tabular-nums">{r["Test R2"]}</td>
                      <td className="px-5 py-3 tabular-nums">{r["Test MAE"]}</td>
                      <td className="px-5 py-3 tabular-nums">{r["Test RMSE"]}</td>
                      <td className="px-5 py-3 tabular-nums text-slate-500">{Number(r["Time (s)"]).toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card card-pad bg-gradient-to-br from-sky-50 to-indigo-50">
            <h3 className="font-semibold text-slate-900">{t("Why Ridge wins here")}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              The dataset target is <code className="rounded bg-white px-1.5 py-0.5 text-[13px]">{ms.target_formula}</code>. A linear model can recover this exactly, while trees can only approximate a sum with steps. This tells you about the dataset, not about real floods, where relationships are messy and tree models and stacking are usually stronger.
            </p>
          </div>
          {rob && <div className="card card-pad">
            <h3 className="font-semibold text-slate-900">{t("Stress test with noisy data")}</h3>
            <p className="mt-1 text-sm text-slate-600">{t("A perfect score on the dataset formula says little about real floods. Here the same model is scored when the inputs are measured badly (noise in points of the 0 to 10 score) and the true label is uncertain.")}</p>
            <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-slate-500"><tr><th className="py-1">{t("Input noise")}</th><th>{t("Label noise")}</th><th>{t("Precision")}</th><th>{t("Recall")}</th><th>F1</th></tr></thead>
              <tbody>{rob.rows.map((r, i) => <tr key={i} className="border-t border-slate-100"><td className="py-1.5">±{r.input_noise_sd}</td><td>±{r.label_noise_sd}</td><td>{r.precision.toFixed(2)}</td><td>{r.recall.toFixed(2)}</td><td className="font-semibold">{r.f1.toFixed(2)}</td></tr>)}</tbody></table></div>
          </div>}
        </div>
      )}

      {tab === "features" && (
        <Section title={t("Permutation importance")} sub="How much R² drops when a feature is shuffled. All 20 scores matter about equally, which matches an equal-weight sum. MonsoonLevel adds nothing.">
          <div className="h-[560px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={imp} layout="vertical" margin={{ left: 60, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={tick} />
                <YAxis type="category" dataKey="feature" tick={tick} width={210} />
                <Tooltip formatter={(v: any) => Number(v).toFixed(4)} />
                <Bar dataKey="importance" name="Importance" radius={[0, 8, 8, 0]}>
                  {imp.map((_, i) => <Cell key={i} fill={`hsl(${205 - i * 3} 85% ${48 + i * 0.6}%)`} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      )}

      {tab === "threshold" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label={t("High-risk threshold")} value={pct(ms.high_risk_threshold, 0)} />
            <Stat label={t("Precision")} value={pct(ms.high_risk_precision, 0)} sub="target 75% or more" />
            <Stat label={t("Recall")} value={pct(ms.high_risk_recall, 0)} sub="target 85% or more" />
            <Stat label="F1" value={ms.high_risk_f1.toFixed(2)} />
          </div>
          <Section title={t("Threshold sweep")} sub="Precision, recall and F1 of the high-risk class as the cut-off moves.">
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rec.threshold_sweep} margin={{ left: -10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="threshold" tick={tick} />
                  <YAxis domain={[0.7, 1.02]} tick={tick} />
                  <Tooltip />
                  <Legend />
                  <ReferenceLine y={0.85} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: "recall target", fontSize: 10, fill: "#64748b" }} />
                  <Line dataKey="precision" stroke="#0ea5e9" strokeWidth={3} dot={false} />
                  <Line dataKey="recall" stroke="#10b981" strokeWidth={3} dot={false} strokeDasharray="6 3" />
                  <Line dataKey="F1" stroke="#6366f1" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Section>
          <Section title={t("Confusion matrix at 0.55")} sub="Test split of the tabular dataset.">
            <div className="mx-auto grid max-w-md grid-cols-2 gap-2 text-center">
              {[["Normal → Normal", "8,270", "#0ea5e9"], ["Normal → High risk", "0", "#e2e8f0"], ["High risk → Normal", "0", "#e2e8f0"], ["High risk → High risk", "1,730", "#0ea5e9"]].map(([l, v, c]) => (
                <div key={l} className="rounded-xl p-5" style={{ background: c as string, color: c === "#e2e8f0" ? "#475569" : "#fff" }}>
                  <p className="text-3xl font-extrabold tabular-nums">{v}</p>
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide opacity-80">{t("actual → predicted")}<br />{l}</p>
                </div>
              ))}
            </div>
          </Section>
        </div>
      )}

      {tab === "tuning" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {Object.entries(rec.optuna).map(([model, tr]) => (
              <Section key={model} title={`${model}: Optuna progress`} sub={`${tr.length} trials, cross-validated R². Trial 0 is the default setting.`}>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={tr} margin={{ left: -10, right: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="trial" tick={tick} />
                      <YAxis domain={["auto", "auto"]} tick={tick} />
                      <Tooltip formatter={(v: any) => Number(v).toFixed(4)} />
                      <Scatter dataKey="cv_r2" name="Trial score" fill="#94a3b8" />
                      <Line dataKey="best_so_far" name="Best so far" stroke="#0ea5e9" strokeWidth={3} dot={false} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </Section>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            {[["XGBoost best parameters", ms.optuna_best_xgboost], ["Random Forest best parameters", ms.optuna_best_random_forest]].map(([t, p]: any) => (
              <Section key={t} title={t}>
                <dl className="divide-y divide-slate-100 text-sm">
                  {Object.entries(p).map(([k, v]) => (
                    <div key={k} className="flex justify-between py-2"><dt className="font-medium text-slate-600">{k}</dt><dd className="tabular-nums text-slate-900">{typeof v === "number" && !Number.isInteger(v) ? v.toPrecision(4) : String(v)}</dd></div>
                  ))}
                </dl>
              </Section>
            ))}
          </div>
        </div>
      )}

      {tab === "image" && (() => {
        const s = rec.image_summary;
        const h = rec.image_history;
        const [[tn, fp], [fn, tp]] = rec.image_confusion.matrix;
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat label={t("Architecture")} value={s.kind === "clip_residual_probe" ? "CLIP probe" : s.arch} icon={<Cpu className="h-5 w-5 text-indigo-500" />} sub={s.kind === "clip_residual_probe" ? `${s.clip_weights ?? ""} · lambda ${s.lam}` : `${s.epochs_head} head + ${s.epochs_fine} fine-tune epochs`} />
              <Stat label={s.kind === "clip_residual_probe" ? "Held-out styles" : "Test accuracy"} value={pct(s.test_accuracy, s.kind === "clip_residual_probe" ? 1 : 0)} sub={s.kind === "clip_residual_probe" ? "leave-cluster-out" : `${s.test_images} test images`} />
              <Stat label={t("Flood F1")} value={s.flood_f1.toFixed(2)} sub="target 0.80 or more" />
              <Stat label={s.kind === "clip_residual_probe" ? "Degraded images" : "Best val. accuracy"} value={pct(s.best_val_accuracy)} sub={s.kind === "clip_residual_probe" ? "low-res, JPEG, blur" : `${s.train_images} train · ${s.val_images} val`} />
            </div>
            {h.length > 0 && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Section title={t("Accuracy per epoch")} sub="Fine-tuning starts after epoch 5.">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={h} margin={{ left: -10, right: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="epoch" type="number" domain={["dataMin", "dataMax"]} allowDecimals={false} tick={tick} /><YAxis domain={[0.7, 1]} tick={tick} /><Tooltip /><Legend />
                      <ReferenceLine x={5.5} stroke="#94a3b8" strokeDasharray="4 4" />
                      <Line dataKey="train_acc" name="Train" stroke="#0ea5e9" strokeWidth={3} />
                      <Line dataKey="val_acc" name="Validation" stroke="#f97316" strokeWidth={3} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Section>
              <Section title={t("Loss per epoch")} sub="Lower is better.">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={h} margin={{ left: -10, right: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="epoch" type="number" domain={["dataMin", "dataMax"]} allowDecimals={false} tick={tick} /><YAxis tick={tick} /><Tooltip /><Legend />
                      <ReferenceLine x={5.5} stroke="#94a3b8" strokeDasharray="4 4" />
                      <Line dataKey="train_loss" name="Train" stroke="#0ea5e9" strokeWidth={3} />
                      <Line dataKey="val_loss" name="Validation" stroke="#f97316" strokeWidth={3} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Section>
            </div>
            )}
            {rec.image_cluster_results && rec.image_cluster_results.length > 0 && (
              <Section title={t("Held-out visual styles")} sub="Each fold trains on some styles and tests on styles it has never seen. Higher is better; the last columns are the hardest cluster and degraded images.">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                      <tr>{Object.keys(rec.image_cluster_results[0]).map((k) => <th key={k} className="px-4 py-2.5 font-semibold">{k.replace(/_/g, " ")}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rec.image_cluster_results.map((r, i) => (
                        <tr key={i} className={r.method === s.chosen ? "bg-sky-50/60" : ""}>
                          {Object.values(r).map((v, j) => <td key={j} className={`px-4 py-2.5 tabular-nums ${j === 0 ? "font-semibold text-slate-800" : "text-slate-600"}`}>{String(v)}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}
            {rec.image_source_results && rec.image_source_results.length > 0 && (() => {
              const rows = rec.image_source_results!;
              const sources = Array.from(new Set(rows.map((r) => r.source as string)));
              const methods = Array.from(new Set(rows.map((r) => r.method as string)));
              return (
                <Section title={t("Unseen data sources")} sub="Trained without one whole source, tested on it. Flood-only sources show recall; non-flood-only sources show specificity.">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                        <tr><th className="px-4 py-2.5 font-semibold">method</th>{sources.map((x) => <th key={x} className="px-4 py-2.5 font-semibold">{x}</th>)}</tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {methods.map((m) => (
                          <tr key={m}>
                            <td className="px-4 py-2.5 font-semibold text-slate-800">{m}</td>
                            {sources.map((x) => { const r = rows.find((q) => q.method === m && q.source === x); return <td key={x} className="px-4 py-2.5 tabular-nums text-slate-600">{r ? pct(r.acc, 1) : "-"}</td>; })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Section>
              );
            })()}
            <div className="grid gap-6 lg:grid-cols-2">
              <Section title={t("Confusion matrix (test set)")}>
                <div className="mx-auto grid max-w-sm grid-cols-2 gap-2 text-center">
                  {[[tn, "Non-flood → Non-flood", true], [fp, "Non-flood → Flood", false], [fn, "Flood → Non-flood", false], [tp, "Flood → Flood", true]].map(([v, l, good]) => (
                    <div key={l as string} className="rounded-xl p-5" style={{ background: good ? "#0ea5e9" : "#e2e8f0", color: good ? "#fff" : "#475569" }}>
                      <p className="text-3xl font-extrabold tabular-nums">{v as number}</p>
                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide opacity-80">{l as string}</p>
                    </div>
                  ))}
                </div>
              </Section>
              <Section title={t("Classification report")}>
                <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-sky-100">{rec.image_report}</pre>
              </Section>
            </div>
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{s.kind === "clip_residual_probe" ? "These scores come from held-out visual styles and unseen data sources, so they are lower and more honest than a random split. Still test on real photos from flood events before trusting it." : "100% on a small test set usually means the images are easy and similar. Treat it as a good start and test on photos from real flood events before trusting it."}</p>
          </div>
        );
      })()}

      {tab === "gallery" && (
        <div>
          <div className="mb-4 flex gap-2">
            {(["all", "tabular", "image"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition ${filter === f ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{f}</button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rec.plots.filter((p) => filter === "all" || p.group === filter).map((p) => (
              <button key={p.id} onClick={() => setLight({ url: API + p.url, caption: p.caption })} className="card group overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-glow">
                <div className="grid h-52 place-items-center overflow-hidden bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={API + p.url} alt={p.caption} loading="lazy" className="max-h-full max-w-full object-contain transition duration-300 group-hover:scale-[1.03]" />
                </div>
                <div className="border-t border-slate-100 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-800">{p.caption}</p>
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">{p.id.replace("_", " ")}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {light && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4 backdrop-blur-sm" onClick={() => setLight(null)}>
          <button className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"><X className="h-5 w-5" /></button>
          <div className="max-h-full max-w-6xl overflow-auto rounded-2xl bg-white p-3" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={light.url} alt={light.caption} className="mx-auto max-h-[80vh] w-auto" />
            <p className="px-2 pb-1 pt-2 text-center text-sm font-semibold text-slate-700">{light.caption}</p>
          </div>
        </div>
      )}
    </div>
  );
}
