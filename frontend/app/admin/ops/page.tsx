"use client";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Download, RotateCcw, Save } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import Need from "@/components/ui/Need";
import { ErrorBox, PageHead, Stat } from "@/components/ui";

const ROLES = ["citizen", "volunteer", "officer", "analyst", "admin"];
const RC: Record<string, string> = { admin: "bg-violet-100 text-violet-800", officer: "bg-sky-100 text-sky-800", analyst: "bg-indigo-100 text-indigo-800", volunteer: "bg-emerald-100 text-emerald-800", citizen: "bg-slate-100 text-slate-700" };
export default function OpsConsole() { return <Need roles={["officer", "admin"]}><Console /></Need>; }

function Console() {
  const { t } = useT();
  const { role, actor, refresh } = useOps();
  const admin = role === "admin";
  const [tab, setTab] = useState<"users" | "activity" | "settings">("users");
  const [users, setUsers] = useState<any[]>([]);
  const [sum, setSum] = useState<any>(null);
  const [act, setAct] = useState<any[]>([]);
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const load = useCallback(() => {
    Promise.all([opsApi<any[]>("/api/admin/users"), opsApi<any>("/api/admin/summary"), opsApi<any[]>("/api/admin/activity?limit=200"), opsApi<any>("/api/admin/settings")])
      .then(([u, s, a, st]) => { setUsers(u); setSum(s); setAct(a); setSettings(st); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(load, [load]);
  const patch = async (id: string, body: any, ok: string) => { try { await opsApi(`/api/admin/users/${id}`, { method: "PATCH", json: body }); setMsg(ok); load(); if (id === actor?.id) refresh(); } catch (e: any) { setMsg(e.message); } };
  const csv = () => { const rows = ["time,actor,role,action,entity,id", ...act.map((a) => `${a.created_at},"${a.actor}",${a.role},${a.action},${a.entity},${a.entity_id}`)].join("\n"); const el = document.createElement("a"); el.href = URL.createObjectURL(new Blob([rows], { type: "text/csv" })); el.download = "floodsense_activity.csv"; el.click(); };
  const shown = users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <PageHead title={t("Operations console")} subtitle={t("Roles, volunteer verification, the full activity log and alert settings.")} />
      {err && <ErrorBox message={err} />}
      {msg && <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">{msg}</div>}
      {sum && <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat href="/admin/users" label={t("Users")} value={sum.users} sub={sum.by_role.map((r: any) => `${r.n} ${r.role}`).join(" · ")} />
        <Stat href="/admin/alerts?status=sent" label={t("Alerts sent")} value={sum.sent_alerts} sub={`${sum.pending_drafts} ${t("pending")} · ${sum.rejected_drafts} ${t("rejected")}`} />
        <Stat href="/admin/shelters" label={t("Verified shelters")} value={`${sum.verified_shelters}/${sum.shelters}`} />
        <Stat label={t("Homes evacuated")} value={sum.homes_evacuated} sub={`${sum.patrols} ${t("patrols")}`} />
        <Stat href="/reports" label={t("Reports")} value={sum.reports.reduce((a: number, r: any) => a + r.n, 0)} sub={sum.reports.map((r: any) => `${r.n} ${r.verdict}`).join(" · ")} />
      </div>}
      <div className="flex gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-card">{(["users", "activity", "settings"] as const).map((k) => <button key={k} onClick={() => setTab(k)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === k ? "bg-gradient-to-r from-sky-500 to-blue-600 text-white" : "text-slate-500 hover:bg-slate-50"}`}>{t({ users: "Users and roles", activity: "Activity log", settings: "Settings" }[k])}</button>)}</div>

      {tab === "users" && (
        <div className="card overflow-hidden">
          <div className="p-4"><input className="field max-w-sm" placeholder={t("Search users")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-2.5 text-start">{t("User")}</th><th className="px-4 py-2.5 text-start">{t("Role")}</th><th className="px-4 py-2.5 text-start">{t("Volunteer")}</th><th className="px-4 py-2.5 text-start">{t("Active")}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{shown.map((u) => (
              <tr key={u.id}><td className="px-4 py-3"><p className="font-semibold text-slate-800">{u.name}</p><p className="text-xs text-slate-400">{u.email}</p></td>
                <td className="px-4 py-3">{admin ? <select className="field w-36 py-1.5" value={u.role} disabled={u.id === actor?.id} onChange={(e) => patch(u.id, { role: e.target.value }, `${u.name}: ${e.target.value}`)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select> : <span className={`chip ${RC[u.role]}`}>{u.role}</span>}</td>
                <td className="px-4 py-3">{u.role === "volunteer" ? <button onClick={() => patch(u.id, { volunteer_verified: !u.volunteer_verified }, u.volunteer_verified ? t("Verification removed") : t("Volunteer verified"))} className={`chip border ${u.volunteer_verified ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-500"}`}><BadgeCheck className="h-3.5 w-3.5" /> {u.volunteer_verified ? t("Verified") : t("Verify")}</button> : <span className="text-slate-300">-</span>}</td>
                <td className="px-4 py-3">{admin ? <input type="checkbox" className="h-5 w-5 accent-sky-600" checked={!!u.active} disabled={u.id === actor?.id} onChange={(e) => patch(u.id, { active: e.target.checked }, e.target.checked ? t("Account enabled") : t("Account disabled"))} /> : (u.active ? "✓" : "✗")}</td></tr>))}</tbody></table></div>
          {!admin && <p className="muted p-4">{t("Officers can verify volunteers. Admins also change roles and disable accounts.")}</p>}
        </div>
      )}
      {tab === "activity" && (
        <div className="card overflow-hidden"><div className="flex justify-between p-4"><p className="muted">{t("Every agent action, approval, rejection, alert, check-in and role change.")}</p><button onClick={csv} className="btn-ghost px-3 py-1.5 text-xs"><Download className="h-4 w-4" /> {t("CSV")}</button></div>
          <div className="max-h-[560px] overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-400"><tr><th className="px-3 py-2 text-start">{t("Time")}</th><th className="px-3 py-2 text-start">{t("Who")}</th><th className="px-3 py-2 text-start">{t("Action")}</th><th className="px-3 py-2 text-start">{t("Details")}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{act.map((a) => <tr key={a.id}><td className="whitespace-nowrap px-3 py-2 text-slate-400">{new Date(a.created_at).toLocaleString()}</td><td className="px-3 py-2"><span className={`chip ${a.actor.startsWith("agent:") ? "bg-violet-100 text-violet-800" : RC[a.role] ?? "bg-slate-100 text-slate-600"}`}>{a.actor}</span></td><td className="px-3 py-2 font-semibold text-slate-700">{a.action.replace(/_/g, " ")}</td><td className="max-w-md truncate px-3 py-2 text-slate-500">{JSON.stringify(a.details)}</td></tr>)}</tbody></table></div></div>
      )}
      {tab === "settings" && (
        <div className="card card-pad space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">{Object.entries(settings).map(([k, v]) => (
            <label key={k} className="text-sm"><span className="font-semibold text-slate-700">{k.replace(/_/g, " ")}</span>
              {typeof v === "boolean" ? <input type="checkbox" disabled={!admin} className="ms-3 h-5 w-5 align-middle accent-sky-600" checked={v} onChange={(e) => setSettings({ ...settings, [k]: e.target.checked })} />
                : k === "agent_min_level" ? <select disabled={!admin} className="field mt-1" value={v} onChange={(e) => setSettings({ ...settings, [k]: e.target.value })}>{["Moderate", "High", "Severe"].map((l) => <option key={l}>{l}</option>)}</select>
                : <input disabled={!admin} type="number" className="field mt-1" value={v} onChange={(e) => setSettings({ ...settings, [k]: +e.target.value })} />}</label>))}</div>
          {admin ? <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={() => opsApi("/api/admin/settings", { method: "PUT", json: settings }).then(() => setMsg(t("Settings saved"))).catch((e) => setMsg(e.message))}><Save className="h-4 w-4" /> {t("Save settings")}</button>
            <button className="btn-danger" onClick={() => confirm(t("Reset all demo data?")) && opsApi("/api/admin/reseed", { method: "POST" }).then(() => { setMsg(t("Demo data reset")); load(); })}><RotateCcw className="h-4 w-4" /> {t("Reset demo data")}</button></div> : <p className="muted">{t("Only admins can change settings.")}</p>}
          <p className="muted">use_llm_wording: {t("lets an LLM rephrase the English alert (needs ANTHROPIC_API_KEY). The Verify agent rejects any rewrite that drops the city, level, percentage or safety action.")}</p>
        </div>
      )}
    </div>
  );
}
