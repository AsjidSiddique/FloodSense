"use client";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Droplets, HeartPulse, Loader2, Plus, QrCode, Utensils, Baby, Accessibility, X } from "lucide-react";
import QRCode from "qrcode";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import MapView from "@/components/map/MapView";
import QrScanner from "@/components/features/QrScanner";
import { useRouter } from "next/navigation";
import { ScanLine } from "lucide-react";
import { ErrorBox, PageHead } from "@/components/ui";

type S = { id: string; name: string; lat: number; lon: number; capacity: number; occupancy: number; food_ok: number; water_ok: number; medical: number; women_children: number; accessible: number; livestock: number; condition: string; verified: number; verified_at: string | null; contact: string | null; note: string | null; token?: string; updated_at: string };
const COND: Record<string, string> = { open: "bg-emerald-100 text-emerald-800", limited: "bg-amber-100 text-amber-800", full: "bg-rose-100 text-rose-800", closed: "bg-slate-200 text-slate-700" };
const KINDS = [["water_out", "No drinking water"], ["food_out", "Food finished"], ["medical_out", "No medical help"], ["overcrowded", "Overcrowded"], ["unsafe", "Unsafe conditions"], ["water_ok", "Water restored"], ["all_ok", "All fine"]];

export default function SheltersPage() {
  const { t } = useT();
  const { actor, role, is } = useOps();
  const [rows, setRows] = useState<S[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [only, setOnly] = useState({ verified: false, free: false });
  const router = useRouter();
  const [scan, setScan] = useState(false);
  const [qr, setQr] = useState<{ name: string; url: string; link: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const manage = is("officer", "admin");
  const reporter = is("officer", "admin") || (role === "volunteer" && !!actor?.volunteer_verified);

  const load = useCallback(() => { opsApi<S[]>("/api/shelters").then(setRows).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { load(); const i = setInterval(load, 20000); return () => clearInterval(i); }, [load, actor?.id]);

  const act = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg(ok); load(); } catch (e: any) { setMsg(e.message); } };
  const showQr = async (s: S) => { const link = `${location.origin}/checkin/${s.token}`; setQr({ name: s.name, link, url: await QRCode.toDataURL(link, { width: 360, margin: 1 }) }); };

  const shown = (rows ?? []).filter((s) => (!only.verified || s.verified) && (!only.free || (s.capacity - s.occupancy > 0 && ["open", "limited"].includes(s.condition))));
  const cur = rows?.find((s) => s.id === sel);
  const color = (s: S) => (s.condition === "closed" ? "#64748b" : s.condition === "full" ? "#dc2626" : s.condition === "limited" ? "#f59e0b" : "#16a34a");

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Trusted shelters")} subtitle={t("Verified profiles with live capacity, facilities and condition reports. Check in with the shelter's QR code.")}
        right={<div className="flex gap-2"><button onClick={() => setScan(true)} className="btn-ghost"><ScanLine className="h-4 w-4" /> {t("Scan QR")}</button>{manage && <button onClick={() => setAdding(true)} className="btn-primary"><Plus className="h-4 w-4" /> {t("Add shelter")}</button>}</div>} />
      {scan && <QrScanner onClose={() => setScan(false)} onScan={(txt) => { setScan(false); const m = txt.match(/\/checkin\/[A-Za-z0-9_-]+/); if (m) router.push(m[0]); else setMsg(t("That QR code is not a FloodSense shelter code.")); }} />}
      {err && <ErrorBox message={err} />}
      {msg && <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">{msg}</div>}
      <div className="mb-4 flex flex-wrap gap-2">
        <button onClick={() => setOnly({ ...only, verified: !only.verified })} className={`chip border ${only.verified ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600"}`}><BadgeCheck className="h-3.5 w-3.5" /> {t("Verified only")}</button>
        <button onClick={() => setOnly({ ...only, free: !only.free })} className={`chip border ${only.free ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600"}`}>{t("Has free places")}</button>
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="max-h-[640px] space-y-3 overflow-y-auto pe-1">
            {!rows && <p className="muted">{t("Loading")}...</p>}
            {shown.map((s) => {
              const pct = Math.round((s.occupancy / s.capacity) * 100);
              return (
                <div key={s.id} onClick={() => setSel(s.id)} className={`card cursor-pointer p-4 transition ${sel === s.id ? "ring-2 ring-sky-400" : "hover:shadow-md"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900">{s.name}</p>
                    <span className={`chip shrink-0 ${COND[s.condition]}`}>{t(s.condition)}</span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs">{s.verified ? <span className="flex items-center gap-1 font-semibold text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" /> {t("Verified by an officer")}</span> : <span className="text-amber-700">{t("Not verified yet")}</span>}</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct >= 90 ? "#dc2626" : pct >= 70 ? "#f59e0b" : "#16a34a" }} /></div>
                  <p className="mt-1 text-xs text-slate-500">{s.occupancy}/{s.capacity} · {s.capacity - s.occupancy} {t("places free")}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                    {[[s.food_ok, Utensils, "Food"], [s.water_ok, Droplets, "Water"], [s.medical, HeartPulse, "Medical"], [s.women_children, Baby, "Women and children"], [s.accessible, Accessibility, "Accessible"]].map(([ok, Ic, l]: any) => (
                      <span key={l} className={`chip ${ok ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-400 line-through"}`}><Ic className="h-3 w-3" />{t(l)}</span>))}
                  </div>
                  {s.note && <p className="mt-2 text-xs text-amber-700">{s.note}</p>}
                  {sel === s.id && <Detail s={s} manage={manage} reporter={reporter} act={act} showQr={() => showQr(s)} t={t} />}
                </div>
              );
            })}
          </div>
        </div>
        <div className="lg:col-span-3">
          <MapView center={[27.7, 68.86]} zoom={10} height={640} fit markers={shown.map((s) => ({ lat: s.lat, lon: s.lon, color: color(s), radius: s.verified ? 17 : 13, ring: sel === s.id, label: `${s.name} · ${s.capacity - s.occupancy} ${t("places free")}`, onClick: () => setSel(s.id) }))} />
          <p className="muted mt-2">{t("Green = open, amber = limited, red = full, grey = closed. Larger dots are verified.")}</p>
        </div>
      </div>
      {qr && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4" onClick={() => setQr(null)}>
          <div className="card w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <button className="float-end" onClick={() => setQr(null)} aria-label={t("Close")}><X className="h-5 w-5" /></button>
            <p className="font-bold text-slate-900">{qr.name}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr.url} alt="QR code" className="mx-auto mt-3 h-64 w-64" />
            <p className="muted mt-2 break-all">{qr.link}</p>
            <button onClick={() => window.print()} className="btn-ghost mt-3">{t("Print this code")}</button>
          </div>
        </div>
      )}
      {adding && <AddShelter close={() => setAdding(false)} done={() => { setAdding(false); load(); }} t={t} />}
    </div>
  );
}

function Detail({ s, manage, reporter, act, showQr, t }: any) {
  const [reps, setReps] = useState<any[]>([]);
  const [kind, setKind] = useState("water_out");
  const [note, setNote] = useState("");
  useEffect(() => { opsApi<any[]>(`/api/shelters/${s.id}/reports`).then(setReps).catch(() => {}); }, [s.id, s.updated_at]);
  return (
    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 text-sm" onClick={(e) => e.stopPropagation()}>
      {s.contact && <p className="text-slate-600">{t("Contact")}: {s.contact}</p>}
      {reps.length > 0 && <div><p className="text-xs font-semibold text-slate-500">{t("Latest condition reports")}</p><ul className="mt-1 space-y-1 text-xs text-slate-600">{reps.slice(0, 3).map((r, i) => <li key={i}>• {t(KINDS.find((k) => k[0] === r.kind)?.[1] ?? r.kind)} — {r.name}, {new Date(r.created_at).toLocaleString()}{r.note ? `: ${r.note}` : ""}</li>)}</ul></div>}
      {reporter && (
        <div className="flex flex-wrap gap-2"><select className="field w-44 py-1.5" value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select>
          <input className="field flex-1 py-1.5" placeholder={t("Note (optional)")} value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn-ghost px-3 py-1.5" onClick={() => act(() => opsApi(`/api/shelters/${s.id}/condition`, { method: "POST", json: { kind, note } }), t("Condition report sent"))}>{t("Report condition")}</button></div>
      )}
      {manage && (
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost px-3 py-1.5" onClick={() => act(() => opsApi(`/api/shelters/${s.id}/verify`, { method: "POST", json: { verified: !s.verified } }), s.verified ? t("Verification removed") : t("Shelter verified"))}><BadgeCheck className="h-4 w-4" /> {s.verified ? t("Remove verification") : t("Verify shelter")}</button>
          <button className="btn-ghost px-3 py-1.5" onClick={showQr}><QrCode className="h-4 w-4" /> {t("Show QR code")}</button>
          {["open", "limited", "full", "closed"].filter((c) => c !== s.condition).map((c) => <button key={c} className="btn-ghost px-3 py-1.5" onClick={() => act(() => opsApi(`/api/shelters/${s.id}`, { method: "PATCH", json: { condition: c } }), `${t("Marked")} ${t(c)}`)}>{t(c)}</button>)}
        </div>
      )}
    </div>
  );
}

function AddShelter({ close, done, t }: any) {
  const [f, setF] = useState<any>({ name: "", lat: 27.7, lon: 68.86, capacity: 100, medical: false, women_children: false, accessible: false, livestock: false, food_ok: true, water_ok: true, contact: "" });
  const [err, setErr] = useState("");
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4" onClick={close}>
      <div className="card w-full max-w-lg space-y-3 p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="h-section">{t("Add shelter")}</h2>
        <input className="field" placeholder={t("Name")} value={f.name} onChange={(e) => set("name", e.target.value)} />
        <div className="grid grid-cols-3 gap-2"><input className="field" type="number" step="0.0001" value={f.lat} onChange={(e) => set("lat", +e.target.value)} /><input className="field" type="number" step="0.0001" value={f.lon} onChange={(e) => set("lon", +e.target.value)} /><input className="field" type="number" value={f.capacity} onChange={(e) => set("capacity", +e.target.value)} /></div>
        <div className="flex flex-wrap gap-3 text-sm">{[["medical", "Medical"], ["women_children", "Women and children"], ["accessible", "Accessible"], ["livestock", "Livestock pen"]].map(([k, l]) => <label key={k} className="flex items-center gap-1.5"><input type="checkbox" className="accent-sky-600" checked={f[k]} onChange={(e) => set(k, e.target.checked)} />{t(l)}</label>)}</div>
        {err && <p className="text-sm text-rose-600">{err}</p>}
        <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={close}>{t("Cancel")}</button>
          <button className="btn-primary" onClick={async () => { try { await opsApi("/api/shelters", { method: "POST", json: f }); done(); } catch (e: any) { setErr(e.message); } }}>{t("Save")}</button></div>
      </div>
    </div>
  );
}
