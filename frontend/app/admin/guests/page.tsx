"use client";
import { Fragment, Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BellRing, Eraser, ChevronDown, Trash2, X, Download, Globe, Radio, Repeat, Search, Smartphone, UserCheck, UserPlus, Users } from "lucide-react";
import { opsApi } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";

type Dev = { id: string; label: string; city_id: string | null; city: string | null; installed: boolean; push_on: boolean; lang: string; device: string;
  user_id: string | null; user_name: string | null; user_email: string | null; converted_at: string | null; places: number; first_seen: string; last_seen: string;
  ip: string; visits: number; returning: boolean; ua: string; device_id: string };
type Stats = { devices: number; active_7d: number; installed: number; push_on: number; guests: number; signed_in: number; new_today: number; returning: number; online_now: number; unique_ips: number };
const KINDS = [["all", "All"], ["guests", "Guests"], ["signed_in", "Signed in"], ["converted", "Converted guests"], ["installed", "Installed app"], ["push", "Push on"]] as const;

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60000));
  return m < 2 ? "now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
};

/** Every browser or phone that opened FloodSense: guests get an id (G-XXXXXX); guests who sign in show as "Converted". */
export default function GuestsPage() { return <Suspense fallback={null}><Guests /></Suspense>; }

function Guests() {
  const { t } = useT();
  const sp = useSearchParams();
  const [rows, setRows] = useState<Dev[]>([]);
  const [st, setSt] = useState<Stats | null>(null);
  const [kind, setKind] = useState<string>(sp.get("kind") || "all");
  const [cityF, setCityF] = useState<string>(sp.get("city") || "");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(() => {
    setBusy(true);
    const p = new URLSearchParams({ kind, limit: "500" }); if (q.trim()) p.set("q", q.trim()); if (cityF) p.set("city", cityF);
    Promise.all([opsApi<Dev[]>(`/api/devices/list?${p}`), opsApi<Stats>("/api/devices/stats")])
      .then(([r, s]) => { setRows(r); setSt(s); setErr(null); }).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  }, [kind, q, cityF]);
  useEffect(() => { const id = setTimeout(load, 250); return () => clearTimeout(id); }, [load]);

  const card = (icon: React.ReactNode, n: number | string, label: string, k?: string) => (
    <div onClick={k ? () => { setKind(k); setCityF(""); } : undefined} role={k ? "button" : undefined} className={`card card-pad flex items-center gap-3 ${k ? "cursor-pointer transition hover:-translate-y-0.5 hover:shadow-lg" : ""} ${k && k === kind && !cityF ? "ring-2 ring-sky-500" : ""}`}><span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600">{icon}</span><div><p className="text-2xl font-extrabold tabular-nums text-slate-900">{n}</p><p className="text-xs text-slate-500">{label}</p></div></div>
  );
  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <PageHead title={t("Guests and devices")} subtitle={t("Everyone who opened FloodSense, with or without an account. Each guest has an id and the city they chose. A guest who signs in becomes a user and keeps their city and saved places.")} />
      {st && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 xl:grid-cols-9">
        {card(<Users className="h-5 w-5" />, st.guests, t("Guests (no account)"), "guests")}
        {card(<UserCheck className="h-5 w-5" />, st.signed_in, t("Signed-in devices"), "signed_in")}
        {card(<Smartphone className="h-5 w-5" />, st.devices, t("All devices"), "all")}
        {card(<Download className="h-5 w-5" />, st.installed, t("Installed as app"), "installed")}
        {card(<BellRing className="h-5 w-5" />, st.push_on, t("Notifications on"), "push")}
        {card(<Radio className="h-5 w-5" />, st.online_now, t("Online now (15 min)"))}
        {card(<UserPlus className="h-5 w-5" />, st.new_today, t("New today"))}
        {card(<Repeat className="h-5 w-5" />, st.returning, t("Repeat visitors"))}
        {card(<Globe className="h-5 w-5" />, st.unique_ips, t("Different IP addresses"))}
      </div>}
      <CleanupCard onDone={load} t={t} />
      <div className="card card-pad">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {KINDS.map(([k, l]) => <button key={k} onClick={() => setKind(k)} className={`rounded-full border px-3 py-1.5 text-xs font-bold ${kind === k ? "border-sky-600 bg-sky-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{t(l)}</button>)}
          <label className="relative ms-auto w-full sm:w-64"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="field ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search id (G-AB12CD), IP, name or e-mail")} /></label>
        </div>
        {cityF && <p className="mb-3 flex items-center gap-2 text-xs"><span className="chip bg-sky-100 text-sky-800">{t("City")}: {cityF === "__none__" ? t("no city chosen") : cityF}</span><button onClick={() => setCityF("")} className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"><X className="h-3 w-3" />{t("Show all cities")}</button></p>}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-500">{rows.length} {t("devices shown")}{picked.size > 0 ? ` · ${picked.size} ${t("selected")}` : ""}</p>
          {picked.size > 0 && <span className="flex gap-2"><button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setPicked(new Set())}>{t("Clear selection")}</button>
            <button className="btn-primary !bg-rose-600 !px-3 !py-1.5 text-xs" onClick={async () => { if (!confirm(`${t("Delete")} ${picked.size} ${t("selected guest devices?")}`)) return; try { const r = await opsApi<any>("/api/admin/devices/delete", { method: "POST", json: { ids: [...picked] } }); setPicked(new Set()); setErr(null); load(); alert(`${t("Removed")} ${r.removed}`); } catch (x: any) { setErr(x.message); } }}><Trash2 className="h-3.5 w-3.5" /> {t("Delete selected")}</button></span>}
        </div>
        {err && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead><tr className="border-b border-slate-200 text-start text-xs uppercase tracking-wide text-slate-500">
              <th className="w-8 px-2 py-2"><input type="checkbox" aria-label={t("Select all shown guests")} checked={rows.some((d) => !d.user_id) && rows.filter((d) => !d.user_id).every((d) => picked.has(d.id))} onChange={(e) => setPicked(e.target.checked ? new Set(rows.filter((d) => !d.user_id).map((d) => d.id)) : new Set())} /></th>
              {["Guest id", "Status", "City", "Device", "IP address", "Visits", "Alerts", "First seen", "Last seen"].map((h) => <th key={h} className="px-2 py-2 text-start font-semibold">{t(h)}</th>)}</tr></thead>
            <tbody>{rows.map((d) => (
              <Fragment key={d.id}>
              <tr onClick={() => setOpen(open === d.id ? null : d.id)} className="cursor-pointer border-b border-slate-100 align-top hover:bg-slate-50">
                <td className="px-2 py-2.5" onClick={(e) => e.stopPropagation()}>{!d.user_id && <input type="checkbox" aria-label={t("Select this guest")} checked={picked.has(d.id)} onChange={(e) => { const n = new Set(picked); e.target.checked ? n.add(d.id) : n.delete(d.id); setPicked(n); }} />}</td>
                <td className="px-2 py-2.5 font-mono text-xs font-bold text-slate-800"><span className="inline-flex items-center gap-1"><ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition ${open === d.id ? "rotate-180" : ""}`} />{d.label}</span></td>
                <td className="px-2 py-2.5">{d.user_id
                  ? <span><span className={`chip ${d.converted_at ? "bg-emerald-100 text-emerald-700" : "bg-sky-100 text-sky-700"}`}>{d.converted_at ? t("Converted guest") : t("User")}</span><span className="mt-1 block text-xs text-slate-600">{d.user_name}{d.user_email ? ` · ${d.user_email}` : ""}</span></span>
                  : <span className="chip bg-slate-100 text-slate-600">{t("Guest")}</span>}</td>
                <td className="px-2 py-2.5">{d.city ?? <span className="text-slate-400">{t("none chosen")}</span>}{d.places > 0 && <span className="block text-xs text-slate-500">+{d.places} {t("saved places")}</span>}</td>
                <td className="px-2 py-2.5 text-xs text-slate-600">{d.device}{d.installed && <span className="chip ms-1 bg-indigo-100 text-indigo-700">{t("App")}</span>}</td>
                <td className="px-2 py-2.5 font-mono text-xs text-slate-700">{d.ip || <span className="text-slate-400">-</span>}</td>
                <td className="px-2 py-2.5 text-xs"><span className="font-bold text-slate-800">{d.visits}</span>{d.returning && <span className="chip ms-1 bg-amber-100 text-amber-800">{t("repeat")}</span>}</td>
                <td className="px-2 py-2.5">{d.push_on ? <span className="chip bg-emerald-100 text-emerald-700">{t("Push")}</span> : <span className="text-xs text-slate-400">{t("no push")}</span>}</td>
                <td className="px-2 py-2.5 text-xs text-slate-500">{new Date(d.first_seen).toLocaleDateString([], { day: "numeric", month: "short" })}</td>
                <td className="px-2 py-2.5 text-xs text-slate-500">{ago(d.last_seen)}</td>
              </tr>
              {open === d.id && <tr className="border-b border-slate-100 bg-slate-50"><td colSpan={10} className="px-4 py-3 text-xs text-slate-600">
                <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                  <div><dt className="inline font-semibold">{t("Device id")}: </dt><dd className="inline break-all font-mono">{d.device_id}</dd></div>
                  <div><dt className="inline font-semibold">{t("IP address")}: </dt><dd className="inline font-mono">{d.ip || t("not stored")}</dd></div>
                  <div className="sm:col-span-2"><dt className="inline font-semibold">{t("Browser")}: </dt><dd className="inline break-all">{d.ua || "-"}</dd></div>
                  <div><dt className="inline font-semibold">{t("Status")}: </dt><dd className="inline">{d.user_id ? (d.converted_at ? `${t("Converted guest")} (${new Date(d.converted_at).toLocaleString()})` : t("Signed-in user")) : t("Guest (no account)")}{d.user_email ? ` · ${d.user_name || ""} ${d.user_email}` : ""}</dd></div>
                  <div><dt className="inline font-semibold">{t("City")}: </dt><dd className="inline">{d.city ?? t("none chosen")}{d.places > 0 ? ` (+${d.places} ${t("saved places")})` : ""}</dd></div>
                  <div><dt className="inline font-semibold">{t("Notifications")}: </dt><dd className="inline">{d.push_on ? t("on (OneSignal)") : t("off")}</dd></div>
                  <div><dt className="inline font-semibold">{t("Installed as app")}: </dt><dd className="inline">{d.installed ? t("yes") : t("no")}</dd></div>
                  <div><dt className="inline font-semibold">{t("Language")}: </dt><dd className="inline">{d.lang}</dd></div>
                  <div><dt className="inline font-semibold">{t("Visits")}: </dt><dd className="inline">{d.visits} ({t("a visit = back after 30 minutes")})</dd></div>
                  <div><dt className="inline font-semibold">{t("First seen")}: </dt><dd className="inline">{new Date(d.first_seen).toLocaleString()}</dd></div>
                  <div><dt className="inline font-semibold">{t("Last seen")}: </dt><dd className="inline">{new Date(d.last_seen).toLocaleString()}</dd></div>
                </dl>{!d.user_id && <button className="btn-ghost mt-3 !px-3 !py-1.5 text-xs text-rose-700" onClick={async (e) => { e.stopPropagation(); if (!confirm(t("Remove this guest device?"))) return; try { await opsApi(`/api/admin/devices/${d.id}`, { method: "DELETE" }); setOpen(null); load(); } catch (x: any) { setErr(x.message); } }}><Trash2 className="h-3.5 w-3.5" /> {t("Remove this guest device")}</button>}</td></tr>}
              </Fragment>))}
              {!rows.length && !busy && <tr><td colSpan={10} className="px-2 py-8 text-center text-slate-400">{t("No devices match.")}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">{t("Guest ids are anonymous: no name, e-mail or location is collected. Send alerts to a guest's city from Send alert.")}</p>
      </div>
    </div>
  );
}


/** Admin: remove guest devices that are not in touch any more. Signed-in and converted devices are never touched. */
function CleanupCard({ onDone, t }: { onDone: () => void; t: (s: string) => string }) {
  const [days, setDays] = useState(14);
  const [all, setAll] = useState(false);
  const [pv, setPv] = useState<{ stale: number; total: number; keep: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const look = useCallback(() => { opsApi<any>(`/api/admin/devices/cleanup?days=${days}&include_reachable=${all}`).then(setPv).catch(() => setPv(null)); }, [days, all]);
  useEffect(() => { look(); }, [look]);
  const run = async () => {
    if (!pv?.stale || !confirm(`${t("Remove")} ${pv.stale} ${t("guest devices")}${days ? ` ${t("not seen for")} ${days} ${t("days")}` : ""}?`)) return;
    setBusy(true); setMsg(null);
    try { const r = await opsApi<any>("/api/admin/devices/cleanup", { method: "POST", json: { days, include_reachable: all } }); setMsg(`${t("Removed")} ${r.removed} ${t("devices")}. ${r.left} ${t("left")}.`); onDone(); look(); }
    catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };
  return (
    <div className="card card-pad">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="h-section flex items-center gap-2"><Eraser className="h-5 w-5 text-rose-500" /> {t("Clean up inactive guests")}</h2>
          <p className="muted mt-0.5">{t("Removes guest devices that have not opened FloodSense for a while. Signed-in users and converted guests are never removed.")}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">{t("Not seen for")}
            <select className="field !w-auto !py-1.5" value={days} onChange={(e) => setDays(+e.target.value)}><option value={0}>{t("any time (all guests)")}</option>{[1, 3, 7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} {d === 1 ? t("day") : t("days")}</option>)}</select></label>
          <button className="btn-ghost !px-3 !py-2 text-sm text-rose-700" disabled={busy || !pv?.stale} onClick={run}><Trash2 className="h-4 w-4" /> {pv ? `${t("Remove")} ${pv.stale}` : t("Remove")}</button>
        </div>
      </div>
      <label className="mt-2 flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />{t("Also remove guests with the app installed or notifications on")}</label>
      {pv && <p className="mt-2 text-xs text-slate-500">{pv.stale} {t("of")} {pv.total} {t("devices would be removed")} · {pv.keep} {t("stay")}{pv.stale === 0 ? ` · ${t("No guest has been away that long. Choose a shorter time, or tick guests in the list below and press Delete selected.")}` : ""}</p>}
      {msg && <p className="mt-2 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900" role="status">{msg}</p>}
    </div>
  );
}
