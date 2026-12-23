"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, MapPin, ScanSearch, RefreshCw, Waves, CheckCircle2, HelpCircle, Camera } from "lucide-react";
import { API } from "@/lib/api";
import { getToken, opsApi } from "@/lib/auth/ops";
import { analysePhoto, ImageUnavailable } from "@/lib/api/imageService";
import { useT } from "@/lib/i18n";
import { ErrorBox } from "@/components/ui";

type Row = {
  id: string; lat: number; lon: number; created_at: string; description: string | null; verdict: string; score: number;
  reporter: string; reporter_role: string | null; reporter_email?: string | null; has_photo: boolean;
  cnn_p_flood: number | null; cnn_verdict: string | null;
};
type Filter = "all" | "unchecked" | "flood" | "non_flood" | "uncertain";

const READ = {
  flood: { label: "Flooding", chip: "bg-rose-600", text: "text-rose-600", icon: Waves },
  non_flood: { label: "No flooding", chip: "bg-emerald-600", text: "text-emerald-600", icon: CheckCircle2 },
  uncertain: { label: "Uncertain", chip: "bg-amber-500", text: "text-amber-600", icon: HelpCircle },
} as const;

/** Fetches the photo with the staff token (a plain <img src> cannot send the sign-in header). */
async function fetchPhoto(id: string): Promise<Blob> {
  const t = getToken();
  const r = await fetch(`${API}/api/reports/${id}/photo`, { headers: t ? { Authorization: `Bearer ${t}` } : {}, cache: "no-store" });
  if (!r.ok) throw new Error(r.status === 401 ? "Please sign in again." : r.status === 403 ? "Only officers and admins can open citizen photos." : "Photo not found.");
  return r.blob();
}

function Thumb({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let off = false, u: string | null = null;
    fetchPhoto(id).then((b) => { if (!off) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => !off && setBad(true));
    return () => { off = true; if (u) URL.revokeObjectURL(u); };
  }, [id]);
  if (bad) return <div className="grid h-full place-items-center text-xs text-slate-400">Photo unavailable</div>;
  if (!url) return <div className="grid h-full place-items-center"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="Citizen report" className="h-full w-full object-cover" />;
}

export default function CitizenPhotos() {
  const { t } = useT();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState<string | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const stop = useRef(false);

  const [total, setTotal] = useState(0);
  const load = useCallback(async () => {
    try {
      const t = getToken();
      const r = await fetch(`${API}/api/reports/photos`, { headers: t ? { Authorization: `Bearer ${t}` } : {}, cache: "no-store" });   // always live, never a saved copy
      if (r.status === 404) throw new Error("The server has not been updated yet. Redeploy the Railway backend from the new zip, then press Refresh.");
      if (r.status === 401) throw new Error("Please sign in again.");
      if (r.status === 403) throw new Error("Only officers and admins can open citizen photos.");
      if (!r.ok) throw new Error("Could not load the photos. Try again.");
      const j = await r.json();
      setRows(j.photos.map((x: any) => ({ ...x, has_photo: true }))); setTotal(j.total_reports); setErr(null);
    } catch (e: any) { setErr(e.message); setRows((x) => x ?? []); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const reading = (r: Row) => (r.cnn_verdict as keyof typeof READ | null) ?? null;
  const shown = useMemo(() => (rows ?? []).filter((r) => filter === "all" ? true : filter === "unchecked" ? r.cnn_p_flood == null : reading(r) === filter), [rows, filter]);
  const counts = useMemo(() => {
    const rs = rows ?? [];
    return { all: rs.length, unchecked: rs.filter((r) => r.cnn_p_flood == null).length, flood: rs.filter((r) => r.cnn_verdict === "flood").length,
      non_flood: rs.filter((r) => r.cnn_verdict === "non_flood").length, uncertain: rs.filter((r) => r.cnn_verdict === "uncertain").length };
  }, [rows]);

  /** Runs the flood model over the photos. Uses the laptop model when it is running, otherwise the cloud one. */
  const checkAll = async (again: boolean) => {
    const todo = (rows ?? []).filter((r) => again || r.cnn_p_flood == null);
    if (!todo.length) { setNote("Every photo has already been checked."); return; }
    setBusy(true); setNote(null); setErr(null); stop.current = false; setProgress({ done: 0, total: todo.length });
    let n = 0, used = "";
    for (const r of todo) {
      if (stop.current) break;
      try {
        const blob = await fetchPhoto(r.id);
        const { res, via } = await analysePhoto(new File([blob], `${r.id}.jpg`, { type: blob.type || "image/jpeg" }));
        used = via;
        const p = res.probabilities?.Flood ?? 0;
        await opsApi(`/api/reports/${r.id}/photo-check`, { method: "POST", json: { p_flood: p, verdict: res.verdict } });
        setRows((s) => (s ?? []).map((x) => (x.id === r.id ? { ...x, cnn_p_flood: p, cnn_verdict: res.verdict } : x)));
        n++;
      } catch (e: any) {
        if (e instanceof ImageUnavailable) { setErr(e.message); break; }     // the model is offline: no point trying the next photos
        setNote(`Skipped ${r.id}: ${e.message}`);
      }
      setProgress((s) => ({ ...s, done: s.done + 1 }));
    }
    setBusy(false);
    if (n) setNote(`Checked ${n} photo${n === 1 ? "" : "s"} using the ${used === "local" ? "laptop model" : "cloud model"}.`);
    load();
  };

  if (rows === null) return <div className="card card-pad flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> {t("Loading citizen photos...")}</div>;

  const tabs: [Filter, string][] = [["all", "All"], ["unchecked", "Not checked"], ["flood", "Flooding"], ["non_flood", "No flooding"], ["uncertain", "Uncertain"]];
  return (
    <div className="space-y-4">
      <div className="card card-pad flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-slate-600">{t("Photos that signed-in citizens sent from Citizen reports, with their place and who sent them. Only officers and admins can see this tab. Press Check all to run the flood image model on every photo.")}</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={load} disabled={busy} className="btn-ghost"><RefreshCw className="h-4 w-4" /> {t("Refresh")}</button>
          {busy
            ? <button onClick={() => { stop.current = true; }} className="btn-ghost">{t("Stop")}</button>
            : <button onClick={() => checkAll(false)} disabled={!rows?.length} className="btn-primary"><ScanSearch className="h-4 w-4" /> {t("Check all")} ({counts.unchecked})</button>}
          {!busy && counts.all > counts.unchecked && <button onClick={() => checkAll(true)} className="btn-ghost">{t("Re-check all")}</button>}
        </div>
      </div>

      {busy && <div className="card card-pad text-sm text-slate-700"><Loader2 className="me-2 inline h-4 w-4 animate-spin text-sky-600" />{t("Checking")} {progress.done}/{progress.total}
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} /></div></div>}
      {err && <ErrorBox message={err} />}
      {note && <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900">{note}</p>}

      <div className="flex flex-wrap gap-2">
        {tabs.map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={`chip border ${filter === k ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600"}`}>{t(l)} · {counts[k]}</button>)}
      </div>

      {shown.length === 0
        ? <div className="card card-pad text-center text-sm text-slate-500"><Camera className="mx-auto mb-2 h-6 w-6 text-slate-300" />{rows?.length ? t("No photos in this group.") : total > 0 ? `${total} report(s) exist, but none has a stored photo. Reports sent before the update have no photo saved. Send a new report and press Refresh.` : t("No citizen photos yet. They appear here when a signed-in user sends a report with a photo.")}</div>
        : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => {
            const k = reading(r); const v = k ? READ[k] : null; const Icon = v?.icon;
            return (
              <div key={r.id} className="card overflow-hidden">
                <div className="relative h-48 bg-slate-100">
                  <Thumb id={r.id} />
                  {v && Icon && <span className={`chip absolute bottom-2 left-2 px-2.5 py-1 text-white ${v.chip}`}><Icon className="h-3.5 w-3.5" /> {t(v.label)}</span>}
                </div>
                <div className="space-y-1.5 p-3.5 text-sm">
                  <p className="flex flex-wrap items-center gap-1.5"><b className="text-slate-900">{r.reporter}</b>
                    {r.reporter_role && <span className="chip bg-slate-100 capitalize text-slate-700">{r.reporter_role}</span>}</p>
                  {r.reporter_email && <p className="truncate text-xs text-slate-500">{r.reporter_email}</p>}
                  <a className="flex items-center gap-1 text-xs text-sky-700 hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${r.lat},${r.lon}`}><MapPin className="h-3.5 w-3.5" /> {r.lat.toFixed(4)}, {r.lon.toFixed(4)}</a>
                  <p className="text-xs text-slate-400">{new Date(r.created_at).toLocaleString()}</p>
                  {r.description && <p className="text-slate-700">{r.description}</p>}
                  {r.cnn_p_flood != null ? (
                    <div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${r.cnn_p_flood * 100}%`, background: "linear-gradient(90deg,#38bdf8,#e11d48)" }} /></div>
                      <p className={`mt-1 text-xs font-semibold ${v?.text ?? ""}`}>{t("Flood level")}: {Math.round(r.cnn_p_flood * 100)}%</p>
                    </div>
                  ) : <p className="text-xs text-slate-400">{t("Not checked yet")}</p>}
                </div>
              </div>
            );
          })}
        </div>}
    </div>
  );
}
