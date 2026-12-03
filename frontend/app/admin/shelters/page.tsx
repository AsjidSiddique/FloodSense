"use client";
import { useT } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, Baby, Accessibility, Droplets, HeartPulse, Pencil, Plus, QrCode, Search, Trash2, Utensils, X, Beef } from "lucide-react";
import QRCode from "qrcode";
import { opsApi, useOps } from "@/lib/auth/ops";
import { Place } from "@/lib/api";
import MapView from "@/components/map/MapView";
import PlaceSearch from "@/components/map/PlaceSearch";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";

type S = { id: string; name: string; lat: number; lon: number; capacity: number; occupancy: number; food_ok: number; water_ok: number; medical: number; women_children: number; accessible: number; livestock: number; condition: string; verified: number; contact: string | null; note: string | null; token?: string; updated_at: string };
type Form = { name: string; lat: number | ""; lon: number | ""; capacity: number | ""; occupancy: number | ""; food_ok: boolean; water_ok: boolean; medical: boolean; women_children: boolean; accessible: boolean; livestock: boolean; condition: string; verified: boolean; contact: string; note: string };
const EMPTY: Form = { name: "", lat: "", lon: "", capacity: 100, occupancy: 0, food_ok: true, water_ok: true, medical: false, women_children: false, accessible: false, livestock: false, condition: "open", verified: false, contact: "", note: "" };
const COND: Record<string, string> = { open: "bg-emerald-100 text-emerald-800", limited: "bg-amber-100 text-amber-800", full: "bg-rose-100 text-rose-800", closed: "bg-slate-200 text-slate-700" };
const COLOR: Record<string, string> = { open: "#16a34a", limited: "#f59e0b", full: "#dc2626", closed: "#64748b" };
const FAC: [keyof Form, string, any][] = [["food_ok", "Food", Utensils], ["water_ok", "Water", Droplets], ["medical", "Medical", HeartPulse], ["women_children", "Women and children", Baby], ["accessible", "Accessible", Accessibility], ["livestock", "Livestock", Beef]];

export default function ShelterAdmin() {
  const { t } = useT();
  const { is } = useOps();
  const canEdit = is("officer", "admin"), canDelete = is("admin");
  const [rows, setRows] = useState<S[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [cond, setCond] = useState("all");
  const [edit, setEdit] = useState<{ id: string | null; form: Form } | null>(null);
  const [qr, setQr] = useState<{ name: string; link: string; url: string } | null>(null);
  const [sel, setSel] = useState<string | null>(null);

  const load = useCallback(() => { opsApi<S[]>("/api/shelters").then(setRows).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);

  const shown = useMemo(() => (rows ?? []).filter((s) => (cond === "all" || s.condition === cond) && s.name.toLowerCase().includes(q.toLowerCase())), [rows, q, cond]);
  const openEdit = (s: S) => setEdit({ id: s.id, form: { name: s.name, lat: s.lat, lon: s.lon, capacity: s.capacity, occupancy: s.occupancy, food_ok: !!s.food_ok, water_ok: !!s.water_ok, medical: !!s.medical, women_children: !!s.women_children, accessible: !!s.accessible, livestock: !!s.livestock, condition: s.condition, verified: !!s.verified, contact: s.contact ?? "", note: s.note ?? "" } });
  const remove = async (s: S) => { if (!confirm(`Delete "${s.name}"? Its check-ins and condition reports are deleted too.`)) return; try { await opsApi(`/api/admin/shelters/${s.id}`, { method: "DELETE" }); setMsg(`${s.name} deleted.`); load(); } catch (e: any) { setMsg(e.message); } };
  const showQr = async (s: S) => { if (!s.token) return; const link = `${location.origin}/checkin/${s.token}`; setQr({ name: s.name, link, url: await QRCode.toDataURL(link, { width: 360, margin: 1 }) }); };
  const quick = async (s: S, patch: Partial<S>) => { try { await opsApi(`/api/shelters/${s.id}`, { method: "PATCH", json: patch }); load(); } catch (e: any) { setMsg(e.message); } };

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!rows) return <Spinner />;
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Shelters")} subtitle={t("Add, update, verify and remove shelters. Changes show on the public shelter map straight away.")}
        right={canEdit && <button onClick={() => setEdit({ id: null, form: { ...EMPTY } })} className="btn-primary"><Plus className="h-4 w-4" /> {t("Add shelter")}</button>} />
      {!canEdit && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">{t("Analysts can view shelters. Officers and admins can change them.")}</div>}
      {msg && <div className="mb-4 flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900"><span>{msg}</span><button onClick={() => setMsg(null)} aria-label={t("Dismiss")}><X className="h-4 w-4" /></button></div>}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="field w-56 ps-9" placeholder={t("Search shelters")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {["all", "open", "limited", "full", "closed"].map((c) => <button key={c} onClick={() => setCond(c)} className={`chip border ${cond === c ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600"}`}>{c}</button>)}
        <span className="ms-auto self-center text-sm text-slate-500">{shown.length} of {rows.length}</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="max-h-[680px] space-y-3 overflow-y-auto pe-1">
            {shown.map((s) => {
              const pct = Math.round((s.occupancy / s.capacity) * 100);
              return (
                <div key={s.id} onClick={() => setSel(s.id)} className={`card p-4 ${sel === s.id ? "ring-2 ring-sky-400" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0"><p className="truncate font-bold text-slate-900">{s.name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs">{s.verified ? <span className="flex items-center gap-1 font-semibold text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" /> {t("Verified")}</span> : <span className="text-amber-700">{t("Not verified")}</span>}<span className="text-slate-400">· {s.lat.toFixed(3)}, {s.lon.toFixed(3)}{s.contact ? ` · ${s.contact}` : ""}</span></p></div>
                    <span className={`chip ${COND[s.condition]}`}>{s.condition}</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: pct >= 90 ? "#dc2626" : pct >= 70 ? "#f59e0b" : "#16a34a" }} /></div>
                  <p className="mt-1 text-xs text-slate-500">{s.occupancy} / {s.capacity} people · {Math.max(0, s.capacity - s.occupancy)} places free</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">{FAC.map(([k, l, Ic]) => <span key={k} className={`chip ${(s as any)[k] ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-400 line-through"}`}><Ic className="h-3 w-3" />{l}</span>)}</div>
                  {s.note && <p className="mt-2 text-xs text-amber-700">{s.note}</p>}
                  {canEdit && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={(e) => { e.stopPropagation(); openEdit(s); }}><Pencil className="h-3.5 w-3.5" /> {t("Edit")}</button>
                      <select className="field !w-auto !py-1.5 text-xs" value={s.condition} onClick={(e) => e.stopPropagation()} onChange={(e) => quick(s, { condition: e.target.value })} aria-label={t("Condition")}>{["open", "limited", "full", "closed"].map((c) => <option key={c}>{c}</option>)}</select>
                      <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={(e) => { e.stopPropagation(); opsApi(`/api/shelters/${s.id}/verify`, { method: "POST", json: { verified: !s.verified } }).then(load).catch((x) => setMsg(x.message)); }}>{s.verified ? "Unverify" : "Verify"}</button>
                      <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={(e) => { e.stopPropagation(); showQr(s); }}><QrCode className="h-3.5 w-3.5" /> QR</button>
                      {canDelete && <button className="btn-danger ms-auto !px-3 !py-1.5 text-xs" onClick={(e) => { e.stopPropagation(); remove(s); }}><Trash2 className="h-3.5 w-3.5" /> {t("Delete")}</button>}
                    </div>
                  )}
                </div>
              );
            })}
            {shown.length === 0 && <div className="card card-pad text-center text-sm text-slate-400">{t("No shelters match.")}</div>}
          </div>
        </div>
        <div className="lg:col-span-2">
          <MapView center={[27.7, 68.86]} zoom={10} height={560} fit markers={shown.map((s) => ({ lat: s.lat, lon: s.lon, color: COLOR[s.condition], radius: s.verified ? 17 : 13, ring: sel === s.id, label: `${s.name} · ${s.occupancy}/${s.capacity}`, onClick: () => setSel(s.id) }))} />
          <p className="muted mt-2">{t("Green open · amber limited · red full · grey closed. Larger dots are verified.")}</p>
        </div>
      </div>
      {edit && <ShelterForm id={edit.id} init={edit.form} close={() => setEdit(null)} done={(m) => { setEdit(null); setMsg(m); load(); }} />}
      {qr && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/60 p-4" onClick={() => setQr(null)}>
          <div className="card !bg-white w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <button className="float-end" onClick={() => setQr(null)} aria-label={t("Close")}><X className="h-5 w-5" /></button>
            <p className="font-bold text-slate-900">{qr.name}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr.url} alt="QR code" className="mx-auto mt-3 h-64 w-64" />
            <p className="muted mt-2 break-all">{qr.link}</p>
            <button onClick={() => window.print()} className="btn-ghost mt-3">{t("Print this code")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ShelterForm({ id, init, close, done }: { id: string | null; init: Form; close: () => void; done: (m: string) => void }) {
  const { t } = useT();
  const [f, setF] = useState<Form>(init);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Form, v: any) => setF((p) => ({ ...p, [k]: v }));
  const pos: [number, number] | null = typeof f.lat === "number" && typeof f.lon === "number" ? [f.lat, f.lon] : null;
  const pick = (p: Place) => setF((x) => ({ ...x, lat: p.lat, lon: p.lon, name: x.name || `${p.name} Relief Camp` }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null);
    if (!pos) { setErr("Choose the location: search a place or click the map."); return; }
    setBusy(true);
    try {
      const body = { ...f, capacity: Number(f.capacity), occupancy: Number(f.occupancy || 0), contact: f.contact || null, note: f.note || null };
      if (id) await opsApi(`/api/admin/shelters/${id}`, { method: "PUT", json: body }); else await opsApi("/api/admin/shelters", { method: "POST", json: body });
      done(id ? `${f.name} updated.` : `${f.name} added.`);
    } catch (x: any) { setErr(x.message); setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-slate-950/60 p-3 sm:p-6" onClick={close}>
      <form onSubmit={submit} className="card !bg-white mx-auto w-full max-w-3xl space-y-4 p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h3 className="text-lg font-bold text-slate-900">{id ? "Edit shelter" : "Add shelter"}</h3><button type="button" onClick={close} aria-label={t("Close")}><X className="h-5 w-5" /></button></div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Name")}</span><input className="field" value={f.name} onChange={(e) => set("name", e.target.value)} required minLength={3} maxLength={100} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Capacity (people)")}</span><input className="field" type="number" min={1} max={20000} value={f.capacity} onChange={(e) => set("capacity", e.target.value === "" ? "" : Number(e.target.value))} required /></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("People now")}</span><input className="field" type="number" min={0} value={f.occupancy} onChange={(e) => set("occupancy", e.target.value === "" ? "" : Number(e.target.value))} /></label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Condition")}</span><select className="field" value={f.condition} onChange={(e) => set("condition", e.target.value)}>{["open", "limited", "full", "closed"].map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Contact phone")}</span><input className="field" value={f.contact} onChange={(e) => set("contact", e.target.value)} maxLength={40} placeholder="0300-0000000" /></label>
            </div>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Note (shown to citizens)")}</span><input className="field" value={f.note} onChange={(e) => set("note", e.target.value)} maxLength={300} /></label>
            <div className="grid grid-cols-2 gap-2">{FAC.map(([k, l, Ic]) => <label key={k} className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-sky-600" checked={!!f[k]} onChange={(e) => set(k, e.target.checked)} /><Ic className="h-4 w-4 text-slate-400" />{l}</label>)}</div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800"><input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={f.verified} onChange={(e) => set("verified", e.target.checked)} /><BadgeCheck className="h-4 w-4" /> {t("Verified by an officer")}</label>
          </div>
          <div className="space-y-3">
            <div><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Location: search a place, then click the map to fine-tune")}</span><PlaceSearch onPick={pick} placeholder={t("Search a town to jump there...")} /></div>
            <MapView key={pos ? "p" : "n"} center={pos ?? [30.2, 69.3]} zoom={pos ? 14 : 5} height={260} pin={pos} onClick={(a, b) => { set("lat", +a.toFixed(5)); set("lon", +b.toFixed(5)); }} />
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Latitude")}</span><input className="field" type="number" step="any" min={23} max={38} value={f.lat} onChange={(e) => set("lat", e.target.value === "" ? "" : Number(e.target.value))} required /></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Longitude")}</span><input className="field" type="number" step="any" min={60} max={78} value={f.lon} onChange={(e) => set("lon", e.target.value === "" ? "" : Number(e.target.value))} required /></label>
            </div>
          </div>
        </div>
        {err && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={close} className="btn-ghost">{t("Cancel")}</button><button disabled={busy} className="btn-primary">{id ? "Save changes" : "Add shelter"}</button></div>
      </form>
    </div>
  );
}
