"use client";
import { useT } from "@/lib/i18n";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useCallback, useEffect, useState } from "react";
import { Check, Play, X } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";

type Draft = { id: string; city_name: string; severity: string; probability: number; title_en: string; body_en: string; status: string; created_at: string; reviewed_by: string | null; checks: { rule: string; ok: boolean }[] };
const CHIP: Record<string, string> = { pending: "bg-amber-100 text-amber-800", approved: "bg-emerald-100 text-emerald-800", sent: "bg-sky-100 text-sky-800", rejected: "bg-slate-200 text-slate-700" };

export default function AlertsAdminPage() { return <Suspense fallback={null}><AlertsAdmin /></Suspense>; }

function AlertsAdmin() {
  const { t } = useT();
  const { is } = useOps();
  const [rows, setRows] = useState<Draft[] | null>(null);
  const sp = useSearchParams();
  const [f, setF] = useState(sp.get("status") ?? "pending");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const canReview = is("officer", "admin");
  const load = useCallback(() => { opsApi<Draft[]>("/api/alerts/drafts" + (f ? `?status=${f}` : "")).then(setRows).catch((e) => setErr(e.message)); }, [f]);
  useEffect(load, [load]);
  const go = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg(ok); load(); } catch (e: any) { setMsg(e.message); } };
  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <PageHead title={t("Alerts")} subtitle={t("Drafts written by the agents. Nothing is sent until an officer or admin approves it.")} right={<div className="flex gap-2">
        {canReview && <button className="btn-ghost" onClick={() => go(() => opsApi("/api/agents/run", { method: "POST", json: {} }), "Agents ran. New drafts appear below.")}><Play className="h-4 w-4" /> {t("Run agents")}</button>}
        <Link href="/command" className="btn-primary">{t("Open command centre")}</Link></div>} />
      {msg && <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">{msg}</div>}
      <div className="mb-4 flex flex-wrap gap-2">{["pending", "approved", "sent", "rejected", ""].map((s) => <button key={s || "all"} onClick={() => setF(s)} className={`chip border ${f === s ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600"}`}>{s || "all"}</button>)}</div>
      {!rows ? <Spinner /> : (
        <div className="space-y-3">
          {rows.map((d) => (
            <div key={d.id} className="card card-pad">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold text-slate-900">{d.title_en}</p><span className={`chip ${CHIP[d.status]}`}>{d.status}</span></div>
              <p className="mt-1 text-xs text-slate-500">{d.city_name} · {d.severity} · {(d.probability * 100).toFixed(0)}% · {new Date(d.created_at).toLocaleString()}{d.reviewed_by ? ` · reviewed by ${d.reviewed_by}` : ""}</p>
              <p className="mt-2 text-sm text-slate-700">{d.body_en}</p>
              {d.status === "pending" && canReview && (
                <div className="mt-3 flex gap-2">
                  <button className="btn-primary" onClick={() => go(() => opsApi(`/api/alerts/drafts/${d.id}/approve`, { method: "POST" }), "Approved and delivered.")}><Check className="h-4 w-4" /> {t("Approve")}</button>
                  <button className="btn-danger" onClick={() => { const reason = prompt("Why reject this draft?"); if (reason && reason.length >= 3) go(() => opsApi(`/api/alerts/drafts/${d.id}/reject`, { method: "POST", json: { reason } }), "Rejected."); }}><X className="h-4 w-4" /> {t("Reject")}</button>
                </div>
              )}
            </div>
          ))}
          {rows.length === 0 && <div className="card card-pad text-center text-sm text-slate-400">{t("No drafts here.")}</div>}
        </div>
      )}
    </div>
  );
}
