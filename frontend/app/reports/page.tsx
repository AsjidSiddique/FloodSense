"use client";
import { useConsent } from "@/lib/auth/consent";
import { useCallback, useEffect, useRef, useState } from "react";
import { BadgeCheck, Camera, Crosshair, HelpCircle, Loader2, ShieldX, UploadCloud } from "lucide-react";
import { API } from "@/lib/api";
import { getToken, opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import MapView from "@/components/map/MapView";
import Link from "next/link";
import { ErrorBox, PageHead } from "@/components/ui";

const V: Record<string, { c: string; chip: string; icon: any; label: string }> = {
  verified: { c: "#16a34a", chip: "bg-emerald-100 text-emerald-800", icon: BadgeCheck, label: "Verified" },
  uncertain: { c: "#f59e0b", chip: "bg-amber-100 text-amber-800", icon: HelpCircle, label: "Uncertain" },
  rejected: { c: "#dc2626", chip: "bg-rose-100 text-rose-800", icon: ShieldX, label: "Rejected" },
};
const WHEN: [string, string, number][] = [["now", "Just now", 0], ["6h", "6 hours ago", 6], ["3d", "3 days ago", 72 * 1.1], ["14d", "2 weeks ago", 336]];

export default function ReportsPage() {
  const { ask } = useConsent();
  const { t } = useT();
  const { actor, role } = useOps();
  const [rows, setRows] = useState<any[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [prev, setPrev] = useState<string | null>(null);
  const [pos, setPos] = useState<[number, number] | null>(null);
  const [when, setWhen] = useState("now");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ev, setEv] = useState<any>(null);
  const [sel, setSel] = useState<string | null>(null);
  const inp = useRef<HTMLInputElement>(null);
  const staff = role === "officer" || role === "analyst" || role === "admin";

  const load = useCallback(() => { opsApi<any[]>("/api/reports").then((r) => { setRows(r); setErr((x) => (x && /sign in/i.test(x) ? null : x)); }).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { load(); opsApi<any>("/api/reports/evaluation").then(setEv).catch(() => {}); }, [load, actor?.id]);

  const pick = async (f?: File | null) => { if (!f || !(await ask("photo"))) return; setFile(f); setPrev(URL.createObjectURL(f)); setRes(null); };
  const gps = async () => { if (!(await ask("location"))) return; navigator.geolocation?.getCurrentPosition((p) => setPos([p.coords.latitude, p.coords.longitude]), () => setErr(t("Could not read your location. Click the map instead."))); };
  const submit = async () => {
    if (!file || !pos) return; setBusy(true); setErr(null);
    const fd = new FormData();
    fd.append("file", file); fd.append("lat", String(pos[0])); fd.append("lon", String(pos[1])); fd.append("description", desc);
    const hrs = WHEN.find((w) => w[0] === when)![2];
    fd.append("taken_at", new Date(Date.now() - hrs * 3600_000).toISOString());
    try {
      const token = getToken();                                   // the app's own sign-in token (the old code looked for a Supabase one and sent nothing)
      const h: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const r = await fetch(`${API}/api/reports`, { method: "POST", body: fd, headers: h });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) { window.dispatchEvent(new Event("fs-auth")); throw new Error("Please sign in again, then send the report."); }
      if (!r.ok) throw new Error(typeof j.detail === "string" ? j.detail : "Upload failed");
      setRes(j); load();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const override = (id: string, verdict: string) => opsApi(`/api/reports/${id}/override`, { method: "POST", json: { verdict } }).then(load).catch((e) => setErr(e.message));
  const R = res ? V[res.verdict] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Citizen flood reports")} subtitle={t("Send a flood photo with its place and time. The image model and simple rules (time, place, nearby reports, re-used photos) mark it verified, uncertain or rejected.")} />
      {err && /sign in/i.test(err)
        ? <div className="card card-pad mb-4 flex flex-wrap items-center justify-between gap-3 border-amber-300"><p className="text-sm text-slate-700">{t("Sign in to see recent reports and to send a flood photo. It takes a few seconds.")}</p><Link href="/login?next=/reports" className="btn-primary !px-4 !py-2 text-sm">{t("Sign in")}</Link></div>
        : err && <div className="mb-4"><ErrorBox message={err} /></div>}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <div className="card card-pad space-y-3">
            <h2 className="h-section">{t("Send a report")}</h2>
            {!actor && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t("Sign in (or pick a role in the top bar) to send a report.")}</p>}
            <div onClick={() => inp.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }} className="grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-slate-300 p-4 text-center hover:border-sky-300">
              <input ref={inp} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
              {prev ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={prev} alt="preview" className="max-h-44 rounded-xl" /> : <><UploadCloud className="h-8 w-8 text-sky-500" /><p className="mt-1 text-sm font-semibold text-slate-700">{t("Drop a photo or click to choose")}</p></>}
            </div>
            <div className="flex flex-wrap items-center gap-2"><button onClick={gps} className="btn-ghost px-3 py-1.5"><Crosshair className="h-4 w-4" /> {t("Use my location")}</button><span className="muted">{pos ? `${pos[0].toFixed(4)}, ${pos[1].toFixed(4)}` : ""} · {t("or click the map")}</span></div>
            <label className="block text-sm font-semibold text-slate-700">{t("When was the photo taken?")}
              <select className="field mt-1" value={when} onChange={(e) => setWhen(e.target.value)}>{WHEN.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select></label>
            <input className="field" placeholder={t("What do you see? (optional)")} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={300} />
            <button className="btn-primary w-full" disabled={!file || !pos || !actor || busy} onClick={submit}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} {t("Send and verify")}</button>
          </div>

          {res && R && (
            <div className="card overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3 text-white" style={{ background: R.c }}><R.icon className="h-5 w-5" /><b>{t(R.label)}</b><span className="ms-auto text-sm opacity-90">{t("score")} {Math.round(res.score * 100)}%</span></div>
              <div className="card-pad space-y-1.5 text-sm">
                {res.hard_failures.map((h: string) => <p key={h} className="font-semibold text-rose-700">✗ {h}</p>)}
                {res.evidence.map((e: any) => <p key={e.rule} className={e.ok === false ? "text-rose-600" : e.ok ? "text-emerald-700" : "text-slate-400"}>{e.ok ? "✓" : e.ok === false ? "✗" : "–"} {e.rule}: <span className="text-slate-500">{e.detail}</span></p>)}
                {res.verdict === "uncertain" && <p className="muted pt-1">{t("An officer will review this report.")}</p>}
              </div>
            </div>
          )}
          {ev && (
            <div className="card card-pad text-sm">
              <h2 className="h-section">{t("How accurate is the check?")}</h2>
              <p className="mt-1 text-slate-600">{t("On a simulated labelled sample of")} {ev.n} {t("reports")}: <b>{Math.round(ev.accuracy_decided * 100)}%</b> {t("of decided reports were right")}, <b>{ev.fake_published_as_verified}</b> {t("fake(s) marked verified")}, <b>{Math.round(ev.uncertain_share * 100)}%</b> {t("sent to an officer")}.</p>
              <p className="muted mt-1">{t("Simulated data. See Success metrics.")}</p>
            </div>
          )}
        </div>
        <div className="space-y-4 lg:col-span-3">
          <MapView center={pos ?? [30.3753, 69.3451]} zoom={pos ? 12 : 5} height={380} pin={pos} onClick={(a, b) => setPos([a, b])} fit={false}
            markers={rows.map((r) => ({ lat: r.lat, lon: r.lon, color: V[r.verdict].c, radius: 14, ring: sel === r.id, label: `${t(V[r.verdict].label)} · ${Math.round(r.score * 100)}%`, onClick: () => setSel(r.id) }))} />
          <div className="card card-pad">
            <h2 className="h-section">{t("Recent reports")}</h2>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {rows.length === 0 && <li className="py-3 text-slate-500">{t("No reports yet.")}</li>}
              {rows.slice(0, 12).map((r) => (
                <li key={r.id} className={`flex flex-wrap items-center justify-between gap-2 py-2.5 ${sel === r.id ? "bg-sky-50" : ""}`}>
                  <div><span className={`chip ${V[r.verdict].chip}`}>{t(V[r.verdict].label)}</span> <span className="ms-1 text-slate-700">{r.description || t("(no description)")}</span>
                    <p className="text-xs text-slate-400">{r.reporter} · {new Date(r.created_at).toLocaleString()} · {Math.round(r.score * 100)}%{r.overridden_by ? ` · ${t("set by")} ${r.overridden_by}` : ""}</p></div>
                  {(role === "officer" || role === "admin") && <div className="flex gap-1">{["verified", "uncertain", "rejected"].filter((v) => v !== r.verdict).map((v) => <button key={v} onClick={() => override(r.id, v)} className="btn-ghost px-2 py-1 text-xs">{t(V[v].label)}</button>)}</div>}
                </li>
              ))}
            </ul>
            {staff && <p className="muted mt-2">{t("Officers can override any verdict. Every override is written to the activity log.")}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
