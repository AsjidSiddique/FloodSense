"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, CheckCircle2, Clock, Footprints, Loader2, MapPin, Navigation, Phone, Send, X, XCircle } from "lucide-react";
import { opsApi } from "@/lib/auth/ops";
import { useOps } from "@/lib/auth/ops";
import { deviceId } from "@/lib/alerts/device";
import { enablePushDetailed } from "@/components/providers/PushInit";
import { onFresh } from "@/lib/api";
import { pingRequests, useReqBadges } from "@/lib/requests/badges";
import { useT } from "@/lib/i18n";

export type NearShelter = { id: string; name: string; lat: number; lon: number; capacity: number; occupancy: number; free: number; distance_km: number; road_km: number; eta_min: number; fits: boolean; missing: string[]; contact?: string | null; medical: number; women_children: number; accessible: number; livestock: number; food_ok: number; water_ok: number; rank: number };
const dir = (lat: number, lon: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

/** One status for a request, in plain words, with its colour. approved + progress = what the family reported. */
export function statusOf(r: { status: string; progress?: string | null }): { key: string; label: string; cls: string } {
  if (r.status === "approved" && r.progress === "going") return { key: "going", label: "On the way", cls: "bg-sky-100 text-sky-800" };
  if (r.status === "approved" && r.progress === "reached") return { key: "reached", label: "Says reached: please confirm", cls: "bg-violet-100 text-violet-800" };
  const m: Record<string, [string, string]> = {
    pending: ["Pending", "bg-amber-100 text-amber-800"], approved: ["Approved", "bg-emerald-100 text-emerald-800"], rejected: ["Rejected", "bg-rose-100 text-rose-800"],
    arrived: ["Arrived", "bg-sky-100 text-sky-800"], released: ["Released", "bg-slate-200 text-slate-700"], cancelled: ["Cancelled", "bg-slate-200 text-slate-700"],
  };
  const [label, cls] = m[r.status] ?? [r.status, "bg-slate-200 text-slate-700"];
  return { key: r.status, label, cls };
}
const Chip = ({ r }: { r: any }) => { const { t } = useT(); const s = statusOf(r); return <span className={`chip shrink-0 ${s.cls}`}>{t(s.label)}</span>; };

/** Anyone (no sign-in) asks a shelter for places. An officer or admin answers; the answer comes by e-mail and push. */
export function RequestModal({ shelter, people, onClose, onDone }: { shelter: { id: string; name: string; free?: number }; people: number; onClose: () => void; onDone: () => void }) {
  const { t } = useT();
  const { actor } = useOps();
  const [f, setF] = useState({ name: actor?.name?.split(" (")[0] ?? "", phone: "", email: actor?.email ?? "", people, note: "" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [push, setPush] = useState<string>("");
  const pushOn = typeof window !== "undefined" && localStorage.getItem("fs-push-on") === "1";
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await opsApi("/api/shelter-requests", { method: "POST", json: { shelter_id: shelter.id, device_id: deviceId(), ...f, email: f.email.trim() || null, note: f.note || null } }); pingRequests(); onDone(); }
    catch (x: any) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-slate-950/60 p-0 backdrop-blur-sm sm:place-items-center sm:p-4" onClick={onClose}>
      <form onSubmit={send} className="modal-card max-h-[92vh] w-full max-w-md space-y-3 overflow-y-auto rounded-b-none p-5 sm:rounded-b-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div><h3 className="text-lg font-bold text-slate-900">{t("Request a place")}</h3><p className="mt-0.5 text-sm text-slate-500">{shelter.name}{shelter.free != null ? ` · ${shelter.free} ${t("places free")}` : ""}</p></div>
          <button type="button" onClick={onClose} aria-label={t("Close")} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{t("Your name")}</span><input className="field" value={f.name} onChange={(e) => set("name", e.target.value)} required minLength={2} /></label>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{t("Phone number")}</span><input className="field" inputMode="tel" placeholder="03xx xxxxxxx" value={f.phone} onChange={(e) => set("phone", e.target.value)} required minLength={7} /></label>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{t("E-mail (optional, for the answer)")}</span><input className="field" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></label>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2"><span className="text-sm font-semibold text-slate-700">{t("People who need a place")}</span>
          <span className="flex items-center gap-2"><button type="button" className="btn-ghost !h-8 !w-8 !p-0" onClick={() => set("people", Math.max(1, f.people - 1))}>−</button><b className="w-6 text-center">{f.people}</b><button type="button" className="btn-ghost !h-8 !w-8 !p-0" onClick={() => set("people", Math.min(60, f.people + 1))}>+</button></span></div>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-600">{t("Note: elderly, medicines, wheelchair... (optional)")}</span><input className="field" value={f.note} onChange={(e) => set("note", e.target.value)} /></label>
        <div className="rounded-xl bg-sky-50 px-3 py-2 text-xs leading-relaxed text-sky-900">
          {t("An officer will check your request. You get the answer by e-mail (if you wrote one) and as a notification on this phone.")}
          {!pushOn && !push && <button type="button" className="ms-1 inline-flex items-center gap-1 font-bold underline" onClick={async () => { const r = await enablePushDetailed(); setPush(r.ok ? t("Notifications are on.") : r.reason); }}><BellRing className="h-3 w-3" />{t("Turn on notifications")}</button>}
          {push && <span className="ms-1 font-semibold">{push}</span>}
        </div>
        {err && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {t("Send request")}</button>
      </form>
    </div>
  );
}

/** A request with its answer. progress buttons let an approved family say "on the way" / "reached". */
export function RequestCard({ r, onChange }: { r: any; onChange: () => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const act = async (path: string, json?: any) => { setBusy(true); try { await opsApi(path, { method: "POST", json }); pingRequests(); onChange(); } catch {} setBusy(false); };
  const approved = r.status === "approved";
  const done = r.status === "pending" ? 1 : r.status === "arrived" || r.progress === "reached" ? 4 : r.progress === "going" ? 3 : approved ? 2 : 0;   // how many steps are lit
  return (
    <div className={`rounded-xl border p-3 text-sm ${r.user_seen === 0 ? "border-sky-300 bg-sky-50/50" : "border-slate-200"}`}>
      <div className="flex items-start justify-between gap-2"><p className="font-bold text-slate-900">{r.shelter_name}{r.user_seen === 0 && <span className="ms-2 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{t("new")}</span>}</p><Chip r={r} /></div>
      <p className="mt-0.5 text-slate-500">{r.people} {t("people")} · {when(r.created_at)}</p>
      {["pending", "approved", "arrived"].includes(r.status) && (
        <ol className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-slate-500" aria-label={t("Progress")}>
          {[t("Sent"), t("Approved"), t("On the way"), t("Reached")].map((l, i) => (
            <li key={l} className="flex flex-1 items-center gap-1"><span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] ${i < done ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-500"}`}>{i + 1}</span><span className="truncate">{l}</span>{i < 3 && <span className="h-px flex-1 bg-slate-200" />}</li>
          ))}
        </ol>
      )}
      {approved && <p className="mt-2 text-emerald-800"><CheckCircle2 className="me-1 inline h-4 w-4" />{r.places} {t("places kept until")} {when(r.hold_until)}{r.decided_by ? ` · ${t("approved by")} ${r.decided_by}` : ""}</p>}
      {r.status === "rejected" && <p className="mt-2 text-rose-700"><XCircle className="me-1 inline h-4 w-4" />{r.reason || t("Please choose another shelter.")}</p>}
      {r.status === "pending" && <p className="mt-2 text-amber-700"><Clock className="me-1 inline h-4 w-4" />{t("You will get a notification when an officer answers.")}</p>}
      {r.status === "arrived" && <p className="mt-2 text-sky-800"><CheckCircle2 className="me-1 inline h-4 w-4" />{t("Arrival confirmed by the shelter.")}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {approved && r.progress !== "reached" && <>
          {r.progress !== "going" && <button disabled={busy} className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => act(`/api/shelter-requests/${r.id}/progress`, { progress: "going", device_id: deviceId() })}><Footprints className="h-3.5 w-3.5" /> {t("I am on my way")}</button>}
          <button disabled={busy} className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => act(`/api/shelter-requests/${r.id}/progress`, { progress: "reached", device_id: deviceId() })}><CheckCircle2 className="h-3.5 w-3.5" /> {t("I have reached")}</button>
        </>}
        {["pending", "approved"].includes(r.status) && <a className="btn-ghost !px-3 !py-1.5 text-xs" href={dir(r.lat, r.lon)} target="_blank" rel="noreferrer"><Navigation className="h-3.5 w-3.5" /> {t("Directions")}</a>}
        {r.contact && approved && <a className="btn-ghost !px-3 !py-1.5 text-xs" href={`tel:${r.contact}`}><Phone className="h-3.5 w-3.5" /> {r.contact}</a>}
        {["pending", "approved"].includes(r.status) && <button disabled={busy} className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => act(`/api/shelter-requests/${r.id}/cancel?device_id=${deviceId()}`)}>{t("Cancel request")}</button>}
      </div>
    </div>
  );
}

/** The family's own requests. Opening it marks the answers as seen. */
export function MyRequests({ refreshKey = 0, compact = false }: { refreshKey?: number; compact?: boolean }) {
  const { t } = useT();
  const [rows, setRows] = useState<any[]>([]);
  const seenOnce = useRef(false);
  const load = useCallback(() => { opsApi<any[]>(`/api/shelter-requests/mine?device_id=${deviceId()}`).then(setRows).catch(() => {}); }, []);
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, [load, refreshKey]);
  useEffect(() => onFresh(load), [load]);
  useEffect(() => {                                                     // after the answers have been on screen for a moment they count as seen
    if (!rows.some((r) => r.user_seen === 0) || seenOnce.current) return;
    seenOnce.current = true;
    const x = setTimeout(() => { opsApi(`/api/shelter-requests/seen?device_id=${deviceId()}`, { method: "POST" }).then(() => { pingRequests(); seenOnce.current = false; }).catch(() => { seenOnce.current = false; }); }, 4000);
    return () => clearTimeout(x);
  }, [rows]);
  if (!rows.length) return compact ? null : <div className="card card-pad"><h2 className="h-section">{t("My shelter requests")}</h2><p className="muted mt-2">{t("You have not asked for a place yet. Find the nearest shelters in the Evacuation planner and press Request places here.")}</p></div>;
  return (
    <div id="my-requests" className="card card-pad space-y-3">
      <h2 className="h-section">{t("My shelter requests")}</h2>
      {rows.slice(0, compact ? 3 : 15).map((r) => <RequestCard key={r.id} r={r} onChange={load} />)}
    </div>
  );
}

const SUBS: { key: string; label: string; match: (r: any) => boolean }[] = [
  { key: "pending", label: "Pending", match: (r) => r.status === "pending" },
  { key: "approved", label: "Approved", match: (r) => r.status === "approved" },
  { key: "arrived", label: "Arrived", match: (r) => r.status === "arrived" },
  { key: "rejected", label: "Rejected", match: (r) => r.status === "rejected" },
  { key: "closed", label: "Closed", match: (r) => r.status === "released" || r.status === "cancelled" },
];

/** Officer / admin: one board with a section for every state. New requests are tagged NEW until the board has been open. */
export function RequestsBoard({ onChange }: { onChange?: () => void }) {
  const { t } = useT();
  const [rows, setRows] = useState<any[] | null>(null);
  const [sub, setSub] = useState("pending");
  const [msg, setMsg] = useState<string | null>(null);
  const [places, setPlaces] = useState<Record<string, number>>({});
  const fresh = useRef<Set<string>>(new Set());                          // ids that were unseen when the board opened
  const marked = useRef(false);
  const load = useCallback(() => {
    opsApi<any[]>("/api/admin/shelter-requests").then((d) => {
      d.forEach((r) => { if (!r.staff_seen) fresh.current.add(r.id); });
      setRows(d);
      if (!marked.current && d.some((r) => !r.staff_seen)) { marked.current = true; opsApi("/api/admin/shelter-requests/seen", { method: "POST" }).then(() => { pingRequests(); setTimeout(() => (marked.current = false), 2500); }).catch(() => (marked.current = false)); }
    }).catch((e) => setMsg(e.message));
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 8000); return () => clearInterval(i); }, [load]);
  useEffect(() => onFresh(load), [load]);
  const decide = async (r: any, approve: boolean) => {
    let reason: string | undefined;
    if (!approve) { const x = prompt(t("Reason for the family (optional)")); if (x === null) return; reason = x || undefined; }
    try { const o: any = await opsApi(`/api/admin/shelter-requests/${r.id}/decide`, { method: "POST", json: { approve, places: approve ? (places[r.id] ?? r.people) : undefined, reason } }); setMsg(approve ? `${t("Approved")}: ${o.places} ${t("places kept")}. ${t("The family is being told by e-mail and push.")}` : t("Rejected. The family is being told.")); load(); pingRequests(); onChange?.(); }
    catch (e: any) { setMsg(e.message); }
  };
  const status = async (id: string, s: "arrived" | "released") => { try { await opsApi(`/api/admin/shelter-requests/${id}/status`, { method: "POST", json: { status: s } }); load(); pingRequests(); onChange?.(); } catch (e: any) { setMsg(e.message); } };
  const all = rows ?? [];
  const list = all.filter(SUBS.find((s) => s.key === sub)!.match);
  const count = (k: string) => all.filter(SUBS.find((s) => s.key === k)!.match).length;
  const unseen = (k: string) => all.filter((r) => SUBS.find((s) => s.key === k)!.match(r) && fresh.current.has(r.id)).length;
  return (
    <div id="requests" className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("Request sections")}>
        {SUBS.map((s) => { const n = count(s.key), u = unseen(s.key), on = sub === s.key; return (
          <button key={s.key} role="tab" aria-selected={on} onClick={() => setSub(s.key)} className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${on ? "border-sky-500 bg-sky-500 text-white shadow-glow" : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"}`}>
            {t(s.label)}<span className={`rounded-full px-2 py-0.5 text-xs ${on ? "bg-white/25 text-white" : "bg-slate-100 text-slate-600"}`}>{n}</span>{u > 0 && <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{u} {t("new")}</span>}
          </button>); })}
      </div>
      {msg && <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900" role="status">{msg}</p>}
      {!rows && <p className="muted">{t("Loading")}...</p>}
      {rows && !list.length && <div className="card card-pad text-center"><p className="muted">{sub === "pending" ? t("No requests are waiting.") : t("Nothing here yet.")}</p></div>}
      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((r) => (
          <div key={r.id} className={`card card-pad text-sm ${fresh.current.has(r.id) ? "ring-2 ring-rose-400/70" : ""}`}>
            <div className="flex items-start justify-between gap-2">
              <div><p className="font-bold text-slate-900">{r.name} · {r.people} {t("people")}{fresh.current.has(r.id) && <span className="ms-2 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{t("new")}</span>}</p>
                <p className="mt-0.5 text-slate-600"><MapPin className="me-1 inline h-3.5 w-3.5" />{r.shelter_name} · {r.free} {t("places free")}</p></div>
              <Chip r={r} />
            </div>
            <p className="mt-2 text-xs text-slate-600"><Phone className="me-1 inline h-3 w-3" /><a className="font-semibold text-sky-700" href={`tel:${r.phone}`}>{r.phone}</a>{r.email ? ` · ${r.email}` : ""}{r.device ? ` · ${t("push possible")}` : ""}</p>
            {(r.needs || r.note) && <p className="mt-1 text-xs text-slate-700">{r.needs} {r.note}</p>}
            <p className="mt-1 text-xs text-slate-500">{t("Asked")} {when(r.created_at)}{r.decided_at && r.status !== "pending" ? ` · ${t("answered")} ${when(r.decided_at)}${r.decided_by ? ` ${t("by")} ${r.decided_by}` : ""}` : ""}{r.hold_until && r.status === "approved" ? ` · ${t("kept until")} ${when(r.hold_until)}` : ""}</p>
            {r.status === "approved" && r.progress && <p className="mt-1 rounded-lg bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-800">{r.progress === "going" ? t("The family says: on the way") : t("The family says: reached the shelter")} · {when(r.progress_at)}</p>}
            {r.reason && <p className="mt-1 text-xs text-rose-700">{t("Reason")}: {r.reason}</p>}
            {r.notified && <p className="mt-1 text-[11px] text-slate-400">{t("Told")}: {r.notified}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {r.status === "pending" && <>
                <label className="flex items-center gap-1.5 text-xs font-semibold">{t("Places")}<input type="number" min={1} max={Math.max(1, r.free)} className="field !w-20 !py-1" value={places[r.id] ?? r.people} onChange={(e) => setPlaces({ ...places, [r.id]: Math.max(1, +e.target.value || 1) })} /></label>
                <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => decide(r, true)}>{t("Approve and notify")}</button>
                <button className="btn-ghost !px-3 !py-1.5 text-xs text-rose-700" onClick={() => decide(r, false)}>{t("Reject")}</button>
              </>}
              {r.status === "approved" && <>
                <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => status(r.id, "arrived")}>{t("Confirm arrived")}</button>
                <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => status(r.id, "released")}>{t("Release places")}</button>
              </>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Dashboard: what happened to my shelter requests, and for officers how many requests wait. */
export function ShelterHomeCard() {
  const { t } = useT();
  const { c } = useReqBadges();
  return (
    <>
      {c.staff && c.staff.pending > 0 && (
        <Link href="/shelters?tab=requests" className="card card-pad flex items-center justify-between gap-3 border-amber-300 transition hover:-translate-y-0.5">
          <span className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700"><Clock className="h-5 w-5" /></span>
            <span><b className="block text-slate-900">{c.staff.pending} {t("shelter requests are waiting for an answer")}</b><span className="text-xs text-slate-500">{c.staff.unseen > 0 ? `${c.staff.unseen} ${t("new")} · ` : ""}{c.staff.going > 0 ? `${c.staff.going} ${t("families on the way")}` : t("Open the requests")}</span></span></span>
          <span className="btn-primary !px-3 !py-1.5 text-xs">{t("Open")}</span>
        </Link>
      )}
      <MyRequests compact />
    </>
  );
}
