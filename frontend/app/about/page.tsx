"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { BookOpen, Brain, FolderTree, ImageUp, ShieldAlert } from "lucide-react";
import { api, Meta, Records, pct } from "@/lib/api";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";
import SourcesCard from "@/components/features/SourcesCard";

export default function AboutPage() {
  const { t } = useT();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [rec, setRec] = useState<Records | null>(null);
  const [health, setHealth] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<Meta>("/api/meta"), api<Records>("/api/records"), api<any>("/api/health")])
      .then(([m, r, h]) => { setMeta(m); setRec(r); setHealth(h); })
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!meta || !rec) return <Spinner />;
  const s = rec.image_summary;
  const groups = Array.from(new Set(meta.factors.map((f) => f.group)));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("About and help")} subtitle={t("How the two models work, what the numbers mean, and how to update the model files.")} />

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card card-pad">
          <h2 className="h-section flex items-center gap-2"><Brain className="h-5 w-5 text-sky-500" /> {t("Risk model (tabular)")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            A scikit-learn pipeline (scaler, one-hot encoder, {meta.model.name}) reads 20 flood-factor scores plus the monsoon level and returns a flood probability. Test R² is {meta.model.test_r2.toFixed(4)}. In this dataset the target is <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[13px]">{meta.model.formula}</code>, so a linear model fits it exactly. Real flood data would be messier.
          </p>
          <p className="mt-3 text-sm text-slate-500">{t("High-risk threshold:")} <b>{pct(meta.threshold, 0)}</b>. Backend status: <b className="text-emerald-600">{health?.status}</b>.</p>
        </div>
        <div className="card card-pad">
          <h2 className="h-section flex items-center gap-2"><ImageUp className="h-5 w-5 text-indigo-500" /> {t("Image model")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {s.kind === "clip_residual_probe"
              ? "A CLIP vision model compares each photo with written descriptions of floods (zero-shot prior) and a small learned correction trained on your datasets. It answers Flood, No flood, or Uncertain."
              : "A CNN image classifier (backend/models/flood_image_model.pkl). Put your own trained file there; an optional CLIP model (flood_model.pkl) takes priority if present."}
          </p>
          <p className="mt-3 text-sm text-slate-500">{t("Loaded file:")} <b>{health?.image_model_file}</b>. Runtime: <b className={health?.image_model_ready ? "text-emerald-600" : "text-amber-600"}>{health?.image_model_ready ? "ready" : "needs: pip install torch torchvision open_clip_torch"}</b>.</p>
        </div>
      </div>

      <div className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><FolderTree className="h-5 w-5 text-slate-500" /> {t("Updating model files")}</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-2.5">{t("From the notebook output")}</th><th className="px-4 py-2.5">{t("Copy to")}</th><th className="px-4 py-2.5">{t("Effect")}</th></tr></thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr><td className="px-4 py-2.5 font-mono text-xs">flood_model.pkl</td><td className="px-4 py-2.5 font-mono text-xs">backend/models/</td><td className="px-4 py-2.5">{t("New image model")}</td></tr>
              <tr><td className="px-4 py-2.5 font-mono text-xs">gui_export/*</td><td className="px-4 py-2.5 font-mono text-xs">backend/data/</td><td className="px-4 py-2.5">{t("Records page and dashboard numbers")}</td></tr>
              <tr><td className="px-4 py-2.5 font-mono text-xs">clusters.png</td><td className="px-4 py-2.5 font-mono text-xs">backend/assets/plots_images/</td><td className="px-4 py-2.5">{t("Plot gallery")}</td></tr>
              <tr><td className="px-4 py-2.5 font-mono text-xs">risk_model.pkl</td><td className="px-4 py-2.5 font-mono text-xs">backend/models/</td><td className="px-4 py-2.5">{t("New risk model (needs the same 20 columns)")}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="muted mt-3">{t("Restart the backend after copying files.")}</p>
      </div>

      <div className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><BookOpen className="h-5 w-5 text-sky-500" /> {t("The 20 factors")}</h2>
        <p className="muted mb-4">{t("Scores run from 0 (no problem) to 10 (severe). Weight is each factor's effect relative to the others.")}</p>
        <div className="grid gap-5 md:grid-cols-2">
          {groups.map((g) => (
            <div key={g}>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{g}</p>
              <ul className="space-y-2">
                {meta.factors.filter((f) => f.group === g).map((f) => (
                  <li key={f.key} className="rounded-xl border border-slate-100 px-3 py-2"><p className="text-sm font-semibold text-slate-800">{f.label} <span className="ml-1 text-xs font-normal text-slate-400">weight {f.weight.toFixed(2)}</span></p><p className="text-xs text-slate-500">{f.hint}</p></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad border-amber-200 bg-amber-50/50">
        <h2 className="h-section flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-amber-600" /> {t("Limits to know")}</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          <li>{t("City values are illustrative presets, not official measurements. Edit them or upload your own CSV.")}</li>
          <li>{t("The risk score is a model output on a teaching dataset. It is not an official warning.")}</li>
          <li>{t("A single photo is a hint. Check Uncertain results manually.")}</li>
        </ul>
      </div>
      <SourcesCard />
    </div>
  );
}
