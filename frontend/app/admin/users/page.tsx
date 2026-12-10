"use client";
import { useT } from "@/lib/i18n";
import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, KeyRound, Plus, Search, X } from "lucide-react";
import { OpsRole, opsApi, useOps } from "@/lib/auth/ops";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";

type U = { id: string; name: string; email: string | null; role: OpsRole; active: number; volunteer_verified: number; created_at: string; last_login?: string | null; login_via?: string; avatar?: string | null };
const ROLES: OpsRole[] = ["citizen", "volunteer", "officer", "analyst", "admin"];
const CHIP: Record<string, string> = { admin: "bg-rose-100 text-rose-700", officer: "bg-indigo-100 text-indigo-700", analyst: "bg-violet-100 text-violet-700", volunteer: "bg-emerald-100 text-emerald-700", citizen: "bg-sky-100 text-sky-700" };

export default function UsersAdmin() {
  const { t } = useT();
  const { actor, is } = useOps();
  const isAdmin = is("admin");
  const [rows, setRows] = useState<U[] | null>(null);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const load = useCallback(() => { opsApi<U[]>("/api/admin/users").then(setRows).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);
  const patch = async (id: string, body: object, ok: string) => { try { await opsApi(`/api/admin/users/${id}`, { method: "PATCH", json: body }); setMsg(ok); load(); } catch (e: any) { setMsg(e.message); } };
  const reset = async (u: U) => { const pw = prompt(`New password for ${u.name} (8+ characters). They will be signed out everywhere.`); if (!pw) return; try { await opsApi(`/api/admin/users/${u.id}/password`, { method: "POST", json: { password: pw } }); setMsg("Password changed."); } catch (e: any) { setMsg(e.message); } };
  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!rows) return <Spinner />;
  const shown = rows.filter((u) => (role === "all" || u.role === role) && `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <PageHead title={t("Users and roles")} subtitle={isAdmin ? "Create staff accounts, change roles, disable or reset accounts." : "Officers can verify volunteers. Roles are managed by admins."}
        right={isAdmin && <button onClick={() => setAdding(true)} className="btn-primary"><Plus className="h-4 w-4" /> {t("Add user")}</button>} />
      {msg && <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">{msg}</div>}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="field w-56 ps-9" placeholder={t("Search name or e-mail")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="field w-40" value={role} onChange={(e) => setRole(e.target.value)}><option value="all">{t("All roles")}</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400"><th className="p-3 text-start">{t("User")}</th><th className="p-3 text-start">{t("Role")}</th><th className="p-3 text-start">{t("Joined")}</th><th className="p-3 text-start">{t("Status")}</th><th className="p-3 text-end">{t("Actions")}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((u) => (
              <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                <td className="p-3"><p className="font-semibold text-slate-800">{u.name.split(" (")[0]}{u.id === actor?.id && <span className="ms-2 text-xs text-slate-400">{t("(you)")}</span>}</p><p className="text-xs text-slate-500">{u.email}</p><p className="text-[11px] text-slate-400">{u.login_via ?? ""}{u.last_login ? ` · ${t("last login")} ${new Date(u.last_login).toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}` : ` · ${t("never signed in")}`}</p></td>
                <td className="p-3">{isAdmin && u.id !== actor?.id
                  ? <select className="field !w-36 !py-1.5" value={u.role} onChange={(e) => patch(u.id, { role: e.target.value }, "Role updated.")}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
                  : <span className={`chip ${CHIP[u.role]}`}>{u.role}</span>}</td>
                <td className="p-3 text-slate-500">{new Date(u.created_at).toLocaleDateString()}</td>
                <td className="p-3">{u.active ? <span className="chip bg-emerald-50 text-emerald-700">{t("active")}</span> : <span className="chip bg-slate-200 text-slate-600">{t("disabled")}</span>}{u.role === "volunteer" && u.volunteer_verified ? <span className="chip ms-1 bg-emerald-50 text-emerald-700"><BadgeCheck className="h-3 w-3" /> {t("verified")}</span> : null}</td>
                <td className="p-3"><div className="flex flex-wrap justify-end gap-1.5">
                  {u.role === "volunteer" && <button className="btn-ghost !px-2.5 !py-1 text-xs" onClick={() => patch(u.id, { volunteer_verified: !u.volunteer_verified }, u.volunteer_verified ? "Verification removed." : "Volunteer verified.")}>{u.volunteer_verified ? "Unverify" : "Verify"}</button>}
                  {isAdmin && u.id !== actor?.id && <>
                    <button className="btn-ghost !px-2.5 !py-1 text-xs" onClick={() => patch(u.id, { active: !u.active }, u.active ? "Account disabled." : "Account enabled.")}>{u.active ? "Disable" : "Enable"}</button>
                    <button className="btn-ghost !px-2.5 !py-1 text-xs" onClick={() => reset(u)}><KeyRound className="h-3 w-3" /> {t("Reset")}</button></>}
                </div></td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">{t("No users match.")}</td></tr>}
          </tbody>
        </table>
      </div>
      {adding && <AddUser close={() => setAdding(false)} done={() => { setAdding(false); setMsg("User created."); load(); }} />}
    </div>
  );
}

function AddUser({ close, done }: { close: () => void; done: () => void }) {
  const { t } = useT();
  const [f, setF] = useState({ name: "", email: "", password: "", role: "officer" });
  const [err, setErr] = useState<string | null>(null);
  const go = async (e: React.FormEvent) => { e.preventDefault(); setErr(null); try { await opsApi("/api/admin/users", { method: "POST", json: f }); done(); } catch (x: any) { setErr(x.message); } };
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/60 p-4" onClick={close}>
      <form onSubmit={go} className="modal-card w-full max-w-md space-y-3 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h3 className="text-lg font-bold text-slate-900">{t("Add user")}</h3><button type="button" onClick={close} aria-label={t("Close")}><X className="h-5 w-5" /></button></div>
        <input className="field" placeholder={t("Full name")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} />
        <input className="field" type="email" placeholder={t("E-mail")} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <input className="field" type="text" placeholder={t("Temporary password (8+ characters)")} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={8} />
        <select className="field" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
        {err && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
        <button className="btn-primary w-full">{t("Create account")}</button>
      </form>
    </div>
  );
}
