"use client";
import { useCallback, useEffect, useState } from "react";
import { BellRing, Download, Search, Smartphone, UserCheck, Users } from "lucide-react";
import { opsApi } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";

type Dev = { id: string; label: string; city_id: string | null; city: string | null; installed: boolean; push_on: boolean; lang: string; device: string;
  user_id: string | null; user_name: string | null; user_email: string | null; converted_at: string | null; places: number; first_seen: string; last_seen: string };
type Stats = { devices: number; active_7d: number; installed: number; push_on: number; guests: number; signed_in: number };
const KINDS = [["all", "All"], ["guests", "Guests"], ["signed_in", "Signed in"], ["converted", "Converted guests"], ["installed", "Installed app"], ["push", "Push on"]] as const;

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60000));
  return m < 2 ? "now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
};

/** Every browser or phone that opened FloodSense: guests get an id (G-XXXXXX); guests who sign in show as "Converted". */
export default function GuestsPage() {
  const { t } = useT();
  const [rows, setRows] = useState<Dev[]>([]);
  const [st, setSt] = useState<Stats | null>(null);
  const [kind, setKind] = useState<string>("all");
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setBusy(true);
    const p = new URLSearchParams({ kind, limit: "300" }); if (q.trim()) p.set("q", q.trim());
    Promise.all([opsApi<Dev[]>(`/api/devices/list?${p}`), opsApi<Stats>("/api/devices/stats")])
      .then(([r, s]) => { setRows(r); setSt(s); setErr(null); }).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  }, [kind, q]);
  useEffect(() => { const id = setTimeout(load, 250); return () => clearTimeout(id); }, [load]);

  const card = (icon: React.ReactNode, n: number | string, label: string) => (
    <div className="card card-pad flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600">{icon}</span><div><p className="text-2xl font-extrabold tabular-nums text-slate-900">{n}</p><p className="text-xs text-slate-500">{label}</p></div></div>
  );
  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <PageHead title={t("Guests and devices")} subtitle={t("Everyone who opened FloodSense, with or without an account. Each guest has an id and the city they chose. A guest who signs in becomes a user and keeps their city and saved places.")} />
      {st && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {card(<Users className="h-5 w-5" />, st.guests, t("Guests (no account)"))}
        {card(<UserCheck className="h-5 w-5" />, st.signed_in, t("Signed-in devices"))}
        {card(<Smartphone className="h-5 w-5" />, st.devices, t("All devices"))}
        {card(<Download className="h-5 w-5" />, st.installed, t("Installed as app"))}
        {card(<BellRing className="h-5 w-5" />, st.push_on, t("Notifications on"))}
      </div>}
      <div className="card card-pad">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {KINDS.map(([k, l]) => <button key={k} onClick={() => setKind(k)} className={`rounded-full border px-3 py-1.5 text-xs font-bold ${kind === k ? "border-sky-600 bg-sky-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{t(l)}</button>)}
          <label className="relative ms-auto w-full sm:w-64"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="field ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search id (G-AB12CD), name or e-mail")} /></label>
        </div>
        {err && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b border-slate-200 text-start text-xs uppercase tracking-wide text-slate-500">
              {["Guest id", "Status", "City", "Device", "Alerts", "First seen", "Last seen"].map((h) => <th key={h} className="px-2 py-2 text-start font-semibold">{t(h)}</th>)}</tr></thead>
            <tbody>{rows.map((d) => (
              <tr key={d.id} className="border-b border-slate-100 align-top hover:bg-slate-50">
                <td className="px-2 py-2.5 font-mono text-xs font-bold text-slate-800">{d.label}</td>
                <td className="px-2 py-2.5">{d.user_id
                  ? <span><span className={`chip ${d.converted_at ? "bg-emerald-100 text-emerald-700" : "bg-sky-100 text-sky-700"}`}>{d.converted_at ? t("Converted guest") : t("User")}</span><span className="mt-1 block text-xs text-slate-600">{d.user_name}{d.user_email ? ` · ${d.user_email}` : ""}</span></span>
                  : <span className="chip bg-slate-100 text-slate-600">{t("Guest")}</span>}</td>
                <td className="px-2 py-2.5">{d.city ?? <span className="text-slate-400">{t("none chosen")}</span>}{d.places > 0 && <span className="block text-xs text-slate-500">+{d.places} {t("saved places")}</span>}</td>
                <td className="px-2 py-2.5 text-xs text-slate-600">{d.device}{d.installed && <span className="chip ms-1 bg-indigo-100 text-indigo-700">{t("App")}</span>}</td>
                <td className="px-2 py-2.5">{d.push_on ? <span className="chip bg-emerald-100 text-emerald-700">{t("Push")}</span> : <span className="text-xs text-slate-400">{t("no push")}</span>}</td>
                <td className="px-2 py-2.5 text-xs text-slate-500">{new Date(d.first_seen).toLocaleDateString([], { day: "numeric", month: "short" })}</td>
                <td className="px-2 py-2.5 text-xs text-slate-500">{ago(d.last_seen)}</td>
              </tr>))}
              {!rows.length && !busy && <tr><td colSpan={7} className="px-2 py-8 text-center text-slate-400">{t("No devices match.")}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">{t("Guest ids are anonymous: no name, e-mail or location is collected. Send alerts to a guest's city from Send alert.")}</p>
      </div>
    </div>
  );
}
