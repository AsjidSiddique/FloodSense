"use client";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Droplets, HeartPulse, Loader2, Plus, QrCode, Utensils, Baby, Accessibility, X } from "lucide-react";
import QRCode from "qrcode";
import { opsApi, useOps } from "@/lib/auth/ops";
import { onFresh } from "@/lib/api";
import { useT } from "@/lib/i18n";
import MapView from "@/components/map/MapView";
import QrScanner from "@/components/features/QrScanner";
import { useRouter, useSearchParams } from "next/navigation";
import PlaceSearch from "@/components/map/PlaceSearch";
import { MyRequests, RequestModal, RequestsBoard } from "@/components/features/ShelterRequests";
import { useReqBadges } from "@/lib/requests/badges";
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
  const [only, setOnly] = useState({ free: false });
  const [ask, setAsk] = useState<S | null>(null);
  const [mineKey, setMineKey] = useState(0);
  const [tab, setTab] = useState<"shelters" | "requests" | "mine">("shelters");
  const { c: badges } = useReqBadges();
  useEffect(() => { const t0 = new URLSearchParams(location.search).get("tab"); if (t0 === "requests" || t0 === "mine") setTab(t0); }, []);
  const go = (k: "shelters" | "requests" | "mine") => { setTab(k); history.replaceState(null, "", k === "shelters" ? "/shelters" : `/shelters?tab=${k}`); };
  const router = useRouter();
  const [scan, setScan] = useState(false);
  const [qr, setQr] = useState<{ name: string; url: string; link: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const manage = is("officer", "admin");
  const reporter = is("officer", "admin") || (role === "volunteer" && !!actor?.volunteer_verified);

  const load = useCallback(() => { opsApi<S[]>("/api/shelters").then(setRows).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { load(); const i = setInterval(load, 20000); return () => clearInterval(i); }, [load, actor?.id]);
  useEffect(() => onFresh(load), [load]);

  const act = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg(ok); load(); } catch (e: any) { setMsg(e.message); } };
  const showQr = async (s: S) => { const link = `${location.origin}/checkin/${s.token}`; setQr({ name: s.name, link, url: await QRCode.toDataURL(link, { width: 360, margin: 1 }) }); };

  const shown = (rows ?? []).filter((s) => (!only.free || (s.capacity - s.occupancy > 0 && ["open", "limited"].includes(s.condition))));
  const cur = rows?.find((s) => s.id === sel);
  const color = (s: S) => (s.condition === "closed" ? "#64748b" : s.condition === "full" ? "#dc2626" : s.condition === "limited" ? "#f59e0b" : "#16a34a");

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Trusted shelters")} subtitle={t("Shelters added by officers and admins, with live capacity and facilities. Ask for a place, or check in with the shelter's QR code.")}
        right={<div className="flex gap-2"><button onClick={() => setScan(true)} className="btn-ghost"><ScanLine className="h-4 w-4" /> {t("Scan QR")}</button>{manage && <button onClick={() => setAdding(true)} className="btn-primary"><Plus className="h-4 w-4" /> {t("Add shelter")}</button>}</div>} />
      {scan && <QrScanner onClose={() => setScan(false)} onScan={(txt) => { setScan(false); const m = txt.match(/\/checkin\/[A-Za-z0-9_-]+/); if (m) router.push(m[0]); else setMsg(t("That QR code is not a FloodSense shelter code.")); }} />}
      {err && <ErrorBox message={err} />}
      {msg && <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">{msg}</div>}
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label={t("Shelter sections")}>
        {([["shelters", t("Shelters"), 0, 0], ...(manage ? [["requests", t("Place requests"), badges.staff?.pending ?? 0, badges.staff?.unseen ?? 0]] : []), ["mine", t("My requests"), badges.mine.unseen, badges.mine.unseen]] as [string, string, number, number][]).map(([k, label, n, fresh]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k as any)} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${tab === k ? "border-sky-500 bg-sky-500 text-white shadow-glow" : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"}`}>
            {label}{n > 0 && <span className={`grid min-w-[1.25rem] place-items-center rounded-full px-1.5 text-[11px] font-bold ${fresh > 0 ? "bg-rose-600 text-white" : tab === k ? "bg-white/25 text-white" : "bg-amber-100 text-amber-800"}`}>{n}</span>}
          </button>))}
      </div>
      {tab === "requests" && manage && <RequestsBoard onChange={load} />}
      {tab === "mine" && <MyRequests refreshKey={mineKey} />}
      {tab === "shelters" && (<>
      <div className="mb-4 flex flex-wrap gap-2">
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
                  {sel === s.id && <Detail s={s} manage={manage} reporter={reporter} act={act} showQr={() => showQr(s)} ask={() => setAsk(s)} t={t} />}
                </div>
              );
            })}
          </div>
        </div>
        <div className="space-y-4 lg:col-span-3">
          <MapView center={[30.2, 69.3]} zoom={5} height={560} fit markers={shown.map((s) => ({ lat: s.lat, lon: s.lon, color: color(s), radius: s.verified ? 17 : 13, ring: sel === s.id, label: `${s.name} · ${s.capacity - s.occupancy} ${t("places free")}`, onClick: () => setSel(s.id) }))} />
          <p className="muted">{t("Green = open, amber = limited, red = full, grey = closed. Click a dot to see the shelter.")}</p>
        </div>
      </div>
      </>)}
      {ask && <RequestModal shelter={{ id: ask.id, name: ask.name, free: ask.capacity - ask.occupancy }} people={Math.min(5, ask.capacity - ask.occupancy)} onClose={() => setAsk(null)} onDone={() => { setAsk(null); setMineKey((k) => k + 1); setMsg(t("Request sent. An officer will answer soon: you will get an e-mail and a notification.")); go("mine"); }} />}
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

function Detail({ s, manage, reporter, act, showQr, ask, t }: any) {
  const [reps, setReps] = useState<any[]>([]);
  const [kind, setKind] = useState("water_out");
  const [note, setNote] = useState("");
  useEffect(() => { opsApi<any[]>(`/api/shelters/${s.id}/reports`).then(setReps).catch(() => {}); }, [s.id, s.updated_at]);
  return (
    <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 text-sm" onClick={(e) => e.stopPropagation()}>
      {s.contact && <p className="text-slate-600">{t("Contact")}: {s.contact}</p>}
      {["open", "limited"].includes(s.condition) && s.capacity - s.occupancy > 0 && <button className="btn-primary w-full !py-2" onClick={ask}>{t("Request a place here")}</button>}
      <a className="btn-ghost w-full !py-2 text-center" href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`} target="_blank" rel="noreferrer">{t("Directions")}</a>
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
  const [f, setF] = useState<any>({ name: "", capacity: 100, medical: false, women_children: false, accessible: false, livestock: false, food_ok: true, water_ok: true, contact: "", note: "" });
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [view, setView] = useState<{ c: [number, number]; z: number }>({ c: [30.2, 69.3], z: 5 });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  const save = async () => {
    if (!pin) { setErr(t("Click the map to choose where the shelter is.")); return; }
    setBusy(true); setErr("");
    try { await opsApi("/api/shelters", { method: "POST", json: { ...f, lat: +pin[0].toFixed(6), lon: +pin[1].toFixed(6), contact: f.contact || null, note: f.note || null } }); done(); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/60 p-4" onClick={close}>
      <div className="modal-card my-auto w-full max-w-4xl p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h2 className="h-section">{t("Add shelter")}</h2><button onClick={close} aria-label={t("Close")}><X className="h-5 w-5" /></button></div>
        <p className="muted mt-1">{t("Shelters you add are verified at once and shown to everyone.")}</p>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <input className="field" placeholder={t("Shelter name")} value={f.name} onChange={(e) => set("name", e.target.value)} />
            <label className="flex items-center justify-between text-sm font-semibold text-slate-700">{t("Capacity (people)")}<input className="field !w-28" type="number" min={1} value={f.capacity} onChange={(e) => set("capacity", Math.max(1, +e.target.value || 1))} /></label>
            <input className="field" placeholder={t("Contact phone (optional)")} value={f.contact} onChange={(e) => set("contact", e.target.value)} />
            <input className="field" placeholder={t("Note (optional)")} value={f.note} onChange={(e) => set("note", e.target.value)} />
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">{[["food_ok", "Food"], ["water_ok", "Water"], ["medical", "Medical"], ["women_children", "Women and children"], ["accessible", "Accessible"], ["livestock", "Livestock pen"]].map(([k, l]) => <label key={k} className="flex items-center gap-1.5"><input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} />{t(l)}</label>)}</div>
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">{pin ? <>{t("Place chosen")}: <b>{pin[0].toFixed(5)}, {pin[1].toFixed(5)}</b></> : t("No place chosen yet. Search a town or click the map.")}</p>
          </div>
          <div className="space-y-2">
            <PlaceSearch placeholder={t("Search a town to move the map...")} onPick={(p: any) => { setView({ c: [p.lat, p.lon], z: 13 }); setPin([p.lat, p.lon]); }} />
            <MapView key={view.c.join(",")} center={view.c} zoom={view.z} height={300} pin={pin} onClick={(a, b) => setPin([a, b])} />
            <p className="muted">{t("Click the map to put the shelter exactly where it is. Click again to move it.")}</p>
          </div>
        </div>
        {err && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
        <div className="mt-4 flex justify-end gap-2"><button className="btn-ghost" onClick={close}>{t("Cancel")}</button><button className="btn-primary" disabled={busy || f.name.trim().length < 3} onClick={save}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{t("Save")}</button></div>
      </div>
    </div>
  );
}
