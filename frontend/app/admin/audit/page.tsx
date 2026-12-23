"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { opsApi } from "@/lib/auth/ops";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";

type Act = { id: number; actor: string; role: string; action: string; entity: string; entity_id: string; details: Record<string, any>; created_at: string };

export default function AuditPage() {
  const { t } = useT();
  const [rows, setRows] = useState<Act[] | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { opsApi<Act[]>("/api/admin/activity?limit=500").then(setRows).catch((e) => setErr(e.message)); }, []);
  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!rows) return <Spinner />;
  const shown = rows.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Audit log")} subtitle={t("Every change made by people and agents, newest first.")} right={<div className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="field ps-9" placeholder={t("Filter")} value={q} onChange={(e) => setQ(e.target.value)} /></div>} />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b border-slate-100 text-start text-xs uppercase tracking-wider text-slate-400"><th className="p-3 text-start">{t("When")}</th><th className="p-3 text-start">{t("Who")}</th><th className="p-3 text-start">{t("Action")}</th><th className="p-3 text-start">{t("Details")}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r) => (
              <tr key={r.id}><td className="whitespace-nowrap p-3 text-slate-500">{new Date(r.created_at).toLocaleString()}</td>
                <td className="p-3"><span className="font-medium text-slate-800">{r.actor}</span> <span className="chip bg-slate-100 text-slate-600">{r.role}</span></td>
                <td className="p-3 font-semibold text-slate-800">{r.action.replace(/_/g, " ")}</td>
                <td className="max-w-md truncate p-3 text-xs text-slate-500" title={JSON.stringify(r.details)}>{r.entity} {r.entity_id} {Object.keys(r.details).length ? JSON.stringify(r.details) : ""}</td></tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-slate-400">{t("Nothing matches.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
