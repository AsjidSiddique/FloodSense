"use client";
import { useConsent } from "@/lib/auth/consent";
import { useT } from "@/lib/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, ImageUp, Laptop, Cloud, Loader2, ScanSearch, Trash2, UploadCloud, Waves, HelpCircle } from "lucide-react";
import { api, Records, pct } from "@/lib/api";
import { analysePhoto, ImageUnavailable, whereToAnalyse, Where, Via } from "@/lib/api/imageService";
import { getSupabaseData } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import { ErrorBox, PageHead, Stat } from "@/components/ui";
import { useOps } from "@/lib/auth/ops";
import CitizenPhotos from "@/components/features/CitizenPhotos";

type Verdict = "flood" | "non_flood" | "uncertain";
type Res = { label: string; verdict: Verdict; confidence: number; probabilities: Record<string, number>; p_zero_shot?: number; models_disagree?: boolean };
type Item = { id: number; file: File; url: string; status: "idle" | "busy" | "done" | "error"; res?: Res; error?: string; via?: Via };

const V = {
  flood: { title: "Flooding detected", text: "text-rose-600", chip: "bg-rose-600", icon: Waves },
  non_flood: { title: "No flooding detected", text: "text-emerald-600", chip: "bg-emerald-600", icon: CheckCircle2 },
  uncertain: { title: "Uncertain, check manually", text: "text-amber-600", chip: "bg-amber-500", icon: HelpCircle },
} as const;

let nextId = 1;

function Banner({ where, unavail }: { where: Where | null; unavail: string | null }) {
  const { t } = useT();
  if (!where) return <div className="card card-pad flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> {t("Checking where photos can be analysed...")}</div>;
  if (where.local) return (
    <div className="card card-pad flex items-start gap-3 border-emerald-200 bg-emerald-50/70 text-sm text-emerald-900">
      <Laptop className="mt-0.5 h-5 w-5 shrink-0" /><p><b>{t("Fast mode:")}</b> {t("the AI model is running on the project laptop. Photos are analysed there.")}</p>
    </div>);
  if (where.cloud === "ready") return (
    <div className="card card-pad flex items-start gap-3 border-sky-200 bg-sky-50/70 text-sm text-sky-900">
      <Cloud className="mt-0.5 h-5 w-5 shrink-0" /><p><b>{t("Cloud mode:")}</b> {t("photos are analysed on the cloud server. The first photo can take a little longer while the model wakes up.")}</p>
    </div>);
  return (
    <div className="card card-pad flex items-start gap-3 border-amber-200 bg-amber-50/80 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p><b>{t("Photo analysis is offline right now.")}</b></p>
        <p className="mt-1">{unavail ?? where.cloudMessage ?? t("The AI model is too big for the free cloud plan, so it runs on the project owner's laptop during demos. Please try again later.")}</p>
        <p className="mt-1 text-xs text-amber-700">{t("Everything else on FloodSense (risk map, predictions, alerts) works normally.")}</p>
      </div>
    </div>);
}

function UploadTab() {
  const { t } = useT();
  const [items, setItems] = useState<Item[]>([]);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState<Records | null>(null);
  const [where, setWhere] = useState<Where | null>(null);
  const [unavail, setUnavail] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const { ask } = useConsent();

  useEffect(() => { api<Records>("/api/records").then(setRec).catch(() => {}); }, []);
  useEffect(() => { whereToAnalyse().then(setWhere).catch(() => {}); const id = setInterval(() => whereToAnalyse().then(setWhere).catch(() => {}), 30_000); return () => clearInterval(id); }, []);

  const add = useCallback(async (files: File[]) => {
    if (!(await ask("photo"))) return;
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    setItems((s) => [...s, ...imgs.map((f) => ({ id: nextId++, file: f, url: URL.createObjectURL(f), status: "idle" as const }))]);
  }, [ask]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => { const fs = Array.from(e.clipboardData?.files ?? []); if (fs.length) add(fs); };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [add]);

  const patch = (id: number, p: Partial<Item>) => setItems((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const analyse = async () => {
    setBusy(true); setUnavail(null);
    for (const it of items.filter((x) => x.status !== "done")) {
      patch(it.id, { status: "busy", error: undefined });
      try {
        const { res: j, via } = await analysePhoto(it.file);
        patch(it.id, { status: "done", res: j, via });
        const sb = getSupabaseData();
        if (sb && user) sb.from("image_checks").insert({ user_id: user.id, filename: it.file.name.slice(0, 120), verdict: j.verdict, p_flood: j.probabilities?.Flood ?? null, p_zero_shot: j.p_zero_shot ?? null, model: j.model ?? null }).then(() => {});
      } catch (e: any) {
        patch(it.id, { status: "error", error: e instanceof ImageUnavailable ? "Not analysed: photo analysis is offline (see the notice above)." : e.message });
        if (e instanceof ImageUnavailable) { setUnavail(e.message); whereToAnalyse().then(setWhere).catch(() => {}); break; }   // no point trying the next photos
      }
    }
    setBusy(false);
  };

  const s = rec?.image_summary;
  const pending = items.filter((x) => x.status !== "done").length;
  const done = items.filter((x) => x.res);
  const counts = { flood: done.filter((x) => x.res!.verdict === "flood").length, non_flood: done.filter((x) => x.res!.verdict === "non_flood").length, uncertain: done.filter((x) => x.res!.verdict === "uncertain").length };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Image flood check")} subtitle={t("Add one or many photos (drop, browse or paste). The model says Flood, No flood, or Uncertain when it is not sure.")}
        right={items.length > 0 && <button onClick={() => setItems([])} className="btn-ghost"><Trash2 className="h-4 w-4" /> {t("Clear")}</button>} />
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="space-y-4 lg:col-span-3">
          <Banner where={where} unavail={unavail} />
          <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); add(Array.from(e.dataTransfer.files)); }} onClick={() => input.current?.click()}
            className={`card grid cursor-pointer place-items-center border-2 border-dashed px-6 py-10 text-center transition ${drag ? "border-sky-400 bg-sky-50" : "border-slate-300 hover:border-sky-300 hover:bg-sky-50/40"}`}>
            <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 text-sky-600"><UploadCloud className="h-7 w-7" /></span>
            <p className="mt-3 font-semibold text-slate-800">{t("Drop images here, click to browse, or press Ctrl+V to paste")}</p>
            <p className="muted mt-1">{t("JPG, PNG or WEBP up to 15 MB each")}</p>
          </div>

          {items.length > 0 && (
            <>
              <button onClick={analyse} disabled={busy || pending === 0} className="btn-primary w-full">
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {t("Analysing...")}</> : <><ScanSearch className="h-4 w-4" /> Analyse {pending} image{pending === 1 ? "" : "s"}</>}
              </button>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((it) => {
                  const v = it.res ? V[it.res.verdict] : null;
                  const Icon = v?.icon;
                  return (
                    <div key={it.id} className="card overflow-hidden">
                      <div className="relative h-44 bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={it.url} alt={it.file.name} className="h-full w-full object-cover" />
                        {v && Icon && <span className={`chip absolute bottom-2 left-2 px-2.5 py-1 text-white ${v.chip}`}><Icon className="h-3.5 w-3.5" /> {it.res!.verdict === "uncertain" ? "Uncertain" : it.res!.verdict === "flood" ? "Flood" : "No flood"}</span>}
                        {it.status === "busy" && <div className="absolute inset-0 grid place-items-center bg-white/60"><Loader2 className="h-6 w-6 animate-spin text-sky-600" /></div>}
                        <button onClick={(e) => { e.stopPropagation(); setItems((s) => s.filter((x) => x.id !== it.id)); }} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-slate-900/70 text-white hover:bg-slate-900" aria-label={t("Remove")}><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                      <div className="p-3.5">
                        <p className="truncate text-xs text-slate-400">{it.file.name}</p>
                        {it.res && v ? (
                          <>
                            <p className={`mt-0.5 font-bold ${v.text}`}>{v.title}</p>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${(it.res.probabilities.Flood ?? 0) * 100}%`, background: "linear-gradient(90deg,#fb7185,#e11d48)" }} /></div>
                            <p className="mt-1 text-xs text-slate-500">Flood probability {pct(it.res.probabilities.Flood ?? 0)}{it.res.models_disagree ? " · parts disagree" : ""}{it.via ? ` · ${it.via === "local" ? "laptop" : "cloud"}` : ""}</p>
                          </>
                        ) : it.status === "error" ? <p className="mt-1 text-sm text-amber-700">{it.error}</p> : <p className="mt-1 text-sm text-slate-400">{it.status === "busy" ? "Analysing..." : "Waiting"}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="space-y-4">
          {done.length > 0 && (
            <div className="card card-pad">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Summary")}</p>
              <ul className="mt-2 space-y-2 text-sm">
                <li className="flex justify-between"><span className="text-rose-600 font-semibold">{t("Flood")}</span><b>{counts.flood}</b></li>
                <li className="flex justify-between"><span className="text-emerald-600 font-semibold">{t("No flood")}</span><b>{counts.non_flood}</b></li>
                <li className="flex justify-between"><span className="text-amber-600 font-semibold">{t("Uncertain")}</span><b>{counts.uncertain}</b></li>
              </ul>
            </div>
          )}
          {s && (s.kind === "clip_residual_probe" ? (
            <>
              <Stat label={t("Held-out styles")} value={pct(s.test_accuracy, 1)} sub="leave-cluster-out accuracy" icon={<ImageUp className="h-5 w-5 text-indigo-500" />} />
              <Stat label={t("Unseen source")} value={s.leave_source_acc != null ? pct(s.leave_source_acc, 1) : "n/a"} sub="leave-source-out accuracy" />
              {s.web_test_accuracy != null && <Stat label={t("Your web test")} value={pct(s.web_test_accuracy, 1)} sub="Google images" />}
            </>
          ) : (
            <>
              <Stat label={t("Test accuracy")} value={pct(s.test_accuracy, 0)} sub={`${s.test_images} images`} />
              <Stat label={t("Flood F1")} value={s.flood_f1.toFixed(2)} sub={s.arch} />
            </>
          ))}
          <p className="muted px-1">{t("A single photo is a hint, not proof. Treat Uncertain as a reason to look at the image yourself.")}</p>
        </div>
      </div>
    </div>
  );
}

export default function ImageCheck() {
  const { t } = useT();
  const { role } = useOps();
  const staff = role === "officer" || role === "analyst" || role === "admin";
  const [tab, setTab] = useState<"upload" | "citizen">("upload");
  if (!staff) return <UploadTab />;
  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="inline-grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          {([["upload", "Check my photos"], ["citizen", "Citizen photos"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === k ? "bg-white text-sky-700 shadow" : "text-slate-500 hover:text-slate-800"}`}>{t(l)}</button>
          ))}
        </div>
      </div>
      {tab === "upload" ? <UploadTab /> : (
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <PageHead title={t("Citizen photos")} subtitle={t("Flood photos sent by signed-in users, shown to officers and admins only.")} />
          <CitizenPhotos />
        </div>
      )}
    </>
  );
}
