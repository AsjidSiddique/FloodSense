"use client";
import { useConsent } from "@/lib/auth/consent";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Crosshair, Eye, Home, Loader2, MapPin, Plus, ShieldAlert } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import MapView from "@/components/map/MapView";
import Need from "@/components/ui/Need";
import { ErrorBox, PageHead } from "@/components/ui";

type H = { id: string; label: string; area: string | null; lat: number; lon: number; evacuated: number; owner?: string; last_patrol: { created_at: string; status: string } | null; patrols: number };
const ago = (iso: string) => { const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

export default function HomeWatchPage() { return <Need signedIn><HomeWatch /></Need>; }

function HomeWatch() {
  const { ask } = useConsent();
  const { t } = useT();
  const { actor, role } = useOps();
  const [homes, setHomes] = useState<H[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [log, setLog] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pos, setPos] = useState<[number, number] | null>(null);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("ok");
  const [busy, setBusy] = useState(false);
  const [add, setAdd] = useState({ label: "", area: "" });
  const patroller = role === "officer" || role === "admin" || (role === "volunteer" && !!actor?.volunteer_verified);

  const load = useCallback(() => { opsApi<H[]>("/api/homes").then(setHomes).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { load(); }, [load, actor?.id]);
  useEffect(() => { if (sel) opsApi<any[]>(`/api/homes/${sel}/patrols`).then(setLog).catch(() => setLog([])); }, [sel, homes]);
  const cur = homes.find((h) => h.id === sel);

  const gps = async () => { if (!(await ask("location"))) return; navigator.geolocation?.getCurrentPosition((p) => setPos([p.coords.latitude, p.coords.longitude]), () => setMsg({ ok: false, text: t("Could not read your location. Click the map where you stand.") })); };
  const submit = async () => {
    if (!cur || !pos) return; setBusy(true);
    try { const r = await opsApi<any>("/api/patrols", { method: "POST", json: { home_id: cur.id, lat: pos[0], lon: pos[1], status, note } }); setMsg({ ok: r.ok, text: r.message }); setNote(""); load(); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Home-Watch")} subtitle={role === "citizen" ? t("Register your home. When you evacuate, verified volunteers check your street and log each visit with place and time.") : t("Evacuated homes that need patrol check-ins. Each check-in is geo-tagged and time-stamped.")} />
      {err && <ErrorBox message={err} />}
      {msg && <div className={`mb-4 rounded-xl border px-4 py-2.5 text-sm font-medium ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{msg.text}</div>}
      {role === "volunteer" && !actor?.volunteer_verified && (
        <div className="card card-pad mb-4 flex items-start gap-3 border-amber-200 bg-amber-50 text-sm text-amber-900"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" /> {t("Your volunteer account is not verified yet. A District Officer must verify you before you can log patrols.")}</div>
      )}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          {homes.length === 0 && <div className="card card-pad text-sm text-slate-600"><p className="font-semibold text-slate-800">{t("No homes to show yet.")}</p><p className="mt-1">{role === "citizen" ? t("Add your home below. When your family evacuates, press Evacuated and verified volunteers will check your street.") : t("Families register their home here. When a family evacuates, verified volunteers log a patrol check-in with the place and time, and the owner sees it.")}</p></div>}
          {homes.map((h) => (
            <div key={h.id} onClick={() => setSel(h.id)} className={`card cursor-pointer p-4 ${sel === h.id ? "ring-2 ring-sky-400" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-2 font-bold text-slate-900"><Home className="h-4 w-4 text-sky-600" />{h.label}</p>
                <span className={`chip ${h.evacuated ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{h.evacuated ? t("Evacuated") : t("At home")}</span>
              </div>
              <p className="muted">{h.area}{h.owner ? ` · ${h.owner}` : ""}</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-700"><Eye className="h-4 w-4 text-emerald-600" /> {h.patrols} {t("verified patrol(s)")}{h.last_patrol ? ` · ${t("last")} ${ago(h.last_patrol.created_at)}` : ` · ${t("none yet")}`}</p>
              {role === "citizen" && <button className="btn-ghost mt-3 px-3 py-1.5 text-xs" onClick={(e) => { e.stopPropagation(); opsApi(`/api/homes/${h.id}/evacuated`, { method: "POST", json: { evacuated: !h.evacuated } }).then(load); }}>{h.evacuated ? t("I am back home") : t("We have evacuated")}</button>}
            </div>
          ))}
          {role === "citizen" && (
            <div className="card card-pad space-y-2"><h2 className="h-section">{t("Register a home")}</h2>
              <input className="field" placeholder={t("Name, e.g. Family home")} value={add.label} onChange={(e) => setAdd({ ...add, label: e.target.value })} />
              <input className="field" placeholder={t("Street / area")} value={add.area} onChange={(e) => setAdd({ ...add, area: e.target.value })} />
              <p className="muted">{t("Click the map to set the location")}: {pos ? `${pos[0].toFixed(4)}, ${pos[1].toFixed(4)}` : "-"}</p>
              <button className="btn-primary" disabled={!add.label || !pos} onClick={() => opsApi("/api/homes", { method: "POST", json: { label: add.label, area: add.area, lat: pos![0], lon: pos![1] } }).then(() => { setAdd({ label: "", area: "" }); load(); })}><Plus className="h-4 w-4" /> {t("Save home")}</button></div>
          )}
        </div>
        <div className="space-y-4 lg:col-span-3">
          <MapView center={[27.7, 68.86]} zoom={12} height={360} fit={!pos} pin={pos} onClick={(a, b) => setPos([a, b])}
            markers={homes.map((h) => ({ lat: h.lat, lon: h.lon, color: h.evacuated ? "#f59e0b" : "#64748b", radius: 16, ring: sel === h.id, label: h.label, onClick: () => setSel(h.id) }))} />
          {cur && (
            <div className="card card-pad">
              <h2 className="h-section">{cur.label}: {t("patrol history")}</h2>
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {log.length === 0 && <li className="py-3 text-slate-500">{t("No patrol check-ins yet.")}</li>}
                {log.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div><p className="font-semibold text-slate-800">{p.geo_ok ? <BadgeCheck className="me-1 inline h-4 w-4 text-emerald-500" /> : <ShieldAlert className="me-1 inline h-4 w-4 text-rose-500" />}{p.status === "ok" ? t("All in order") : t("Issue found")}{!p.geo_ok && <span className="chip ms-2 bg-rose-100 text-rose-700">{t("wrong place")}</span>}</p>
                      <p className="text-xs text-slate-500">{p.note || ""} {p.volunteer} · {p.distance_m} m {t("from the door")}</p></div>
                    <span className="shrink-0 text-xs text-slate-400">{new Date(p.created_at).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
              {patroller && cur.evacuated ? (
                <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-800">{t("Log a patrol")}</p>
                  <div className="flex flex-wrap items-center gap-2"><button onClick={gps} className="btn-ghost px-3 py-1.5"><Crosshair className="h-4 w-4" /> {t("Use my GPS")}</button><button onClick={() => setPos([cur.lat + 0.0003, cur.lon + 0.0003])} className="btn-ghost px-3 py-1.5 text-xs">{t("Demo: stand at the door")}</button><button onClick={() => setPos([cur.lat + 0.02, cur.lon + 0.03])} className="btn-ghost px-3 py-1.5 text-xs">{t("Demo: 2 km away")}</button>
                    <span className="muted"><MapPin className="inline h-3.5 w-3.5" /> {pos ? `${pos[0].toFixed(5)}, ${pos[1].toFixed(5)}` : t("or click the map where you stand")}</span></div>
                  <div className="flex flex-wrap gap-2"><select className="field w-40 py-1.5" value={status} onChange={(e) => setStatus(e.target.value)}><option value="ok">{t("All in order")}</option><option value="issue">{t("Issue found")}</option></select>
                    <input className="field flex-1 py-1.5" placeholder={t("Note (e.g. door locked, no damage)")} value={note} onChange={(e) => setNote(e.target.value)} />
                    <button className="btn-primary px-4 py-1.5" disabled={!pos || busy} onClick={submit}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {t("Record patrol")}</button></div>
                  <p className="muted">{t("The server measures your distance from the door. Check-ins more than 150 m away are not counted.")}</p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
