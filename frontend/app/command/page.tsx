"use client";
import { useCallback, useEffect, useState } from "react";
import { Bot, CheckCircle2, ChevronDown, CircleSlash, Loader2, Play, Send, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import Need from "@/components/ui/Need";
import { ErrorBox, PageHead, Stat } from "@/components/ui";

type Check = { rule: string; ok: boolean; detail: string };
type Draft = {
  id: string; city_name: string; severity: string; probability: number; title_en: string; title_ur: string; body_en: string; body_ur: string; status: string;
  wording: string; edited: number; reviewed_by: string | null; reject_reason: string | null; created_at: string; sent_at: string | null; checks: Check[];
  agent_trace: { agent: string; action: string; detail: any }[];
};
const SEV: Record<string, string> = { Severe: "bg-rose-600", High: "bg-orange-500", Moderate: "bg-amber-500" };
const ST: Record<string, string> = { pending: "bg-amber-100 text-amber-800", sent: "bg-emerald-100 text-emerald-800", rejected: "bg-slate-200 text-slate-700", approved: "bg-sky-100 text-sky-800" };

export default function CommandPage() { return <Need roles={["officer", "analyst", "admin"]}><Command /></Need>; }

function Command() {
  const { t } = useT();
  const { role } = useOps();
  const canApprove = role === "officer" || role === "admin";
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [activity, setActivity] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [running, setRunning] = useState(false);
  const [minLevel, setMinLevel] = useState("High");
  const [drill, setDrill] = useState("");
  const [runOut, setRunOut] = useState<any>(null);

  const load = useCallback(() => {
    Promise.all([opsApi<Draft[]>("/api/alerts/drafts"), opsApi<any>("/api/admin/summary"), opsApi<any[]>("/api/admin/activity?limit=40&agent_only=true")])
      .then(([d, s, a]) => { setDrafts(d); setSummary(s); setActivity(a); setErr(null); }).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, [load]);

  const run = async () => {
    setRunning(true); setMsg(null);
    try {
      const r = await opsApi<any>("/api/agents/run", { method: "POST", json: { min_level: minLevel, force_level: drill || null, city_ids: drill ? ["sukkur", "multan", "lahore"] : null } });
      setRunOut(r); load();
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
    setRunning(false);
  };

  const pending = drafts.filter((d) => d.status === "pending");
  const done = drafts.filter((d) => d.status !== "pending").slice(0, 8);
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("Command centre")} subtitle={t("AI agents monitor risk and draft bilingual alerts. Nothing goes public until an officer approves it.")} />
      {err && <ErrorBox message={err} />}
      {msg && <div className={`rounded-xl border px-4 py-3 text-sm font-medium ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>{msg.text}</div>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={t("Waiting for approval")} value={summary?.pending_drafts ?? "-"} icon={<Bot className="h-5 w-5 text-amber-500" />} />
        <Stat label={t("Alerts sent")} value={summary?.sent_alerts ?? "-"} icon={<Send className="h-5 w-5 text-emerald-500" />} />
        <Stat label={t("Unapproved sends blocked")} value={summary?.gate_blocked ?? "-"} icon={<ShieldCheck className="h-5 w-5 text-sky-500" />} />
        <Stat label={t("People in shelters")} value={summary?.people_sheltered ?? "-"} />
      </div>

      {/* pipeline */}
      <div className="card card-pad">
        <h2 className="h-section">{t("Agent workflow")}</h2>
        <div className="mt-4 grid gap-2 text-center text-xs sm:grid-cols-5">
          {[["1", "Data in", "Risk model + live rain"], ["2", "Monitor agent", "Assess severity"], ["3", "Warning agent", "Drafts English + Urdu"], ["4", "Verify agent", "9 safety rules"], ["5", "Officer approval gate", "Approve, edit or reject"]].map(([n, a, b], i) => (
            <div key={n} className={`rounded-xl border p-3 ${i === 4 ? "border-sky-300 bg-sky-50" : "border-slate-200 bg-slate-50"}`}>
              <p className="font-bold text-slate-800">{t(a)}</p><p className="mt-0.5 text-slate-500">{t(b)}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm"><span className="muted block">{t("Alert from level")}</span>
            <select className="field mt-1 w-40" value={minLevel} onChange={(e) => setMinLevel(e.target.value)}>{["Moderate", "High", "Severe"].map((l) => <option key={l}>{l}</option>)}</select></label>
          <label className="text-sm"><span className="muted block">{t("Drill: pretend risk level")}</span>
            <select className="field mt-1 w-48" value={drill} onChange={(e) => setDrill(e.target.value)}><option value="">{t("Off (use model)")}</option>{["Moderate", "High", "Severe"].map((l) => <option key={l}>{l}</option>)}</select></label>
          <button onClick={run} disabled={running} className="btn-primary">{running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {t("Run agent team")}</button>
        </div>
        {runOut && (
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
            <p className="font-semibold text-slate-700">{t("Engine")}: {runOut.engine}</p>
            <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">{runOut.results.map((r: any) => <li key={r.city} className="flex justify-between border-b border-slate-100 py-1"><span>{r.city}</span><span className="text-slate-500">{r.result.replace(/_/g, " ")}</span></li>)}</ul>
          </div>
        )}
      </div>

      <section>
        <h2 className="h-section mb-3 flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-amber-500" /> {t("Approval queue")} <span className="chip bg-amber-100 text-amber-800">{pending.length}</span></h2>
        {pending.length === 0 && <div className="card card-pad text-center text-sm text-slate-500">{t("No drafts are waiting. Press Run agent team (try a drill level) to create some.")}</div>}
        <div className="space-y-4">{pending.map((d) => <DraftCard key={d.id} d={d} canApprove={canApprove} reload={load} setMsg={setMsg} />)}</div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card card-pad">
          <h2 className="h-section">{t("Decided alerts")}</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {done.length === 0 && <li className="py-4 text-slate-500">{t("Nothing yet.")}</li>}
            {done.map((d) => (
              <li key={d.id} className="py-2.5"><div className="flex items-center justify-between gap-2"><span className="font-semibold">{d.city_name} <span className={`chip ${ST[d.status]}`}>{t(d.status)}</span></span><span className="text-xs text-slate-400">{d.reviewed_by ?? ""}</span></div>
                <p className="mt-0.5 line-clamp-2 text-slate-600">{d.status === "rejected" ? `${t("Reason")}: ${d.reject_reason}` : d.body_en}</p></li>
            ))}
          </ul>
        </section>
        <section className="card card-pad">
          <h2 className="h-section">{t("Agent activity log")}</h2>
          <ul className="mt-3 max-h-80 space-y-1.5 overflow-y-auto text-xs">
            {activity.map((a) => (
              <li key={a.id} className="rounded-lg bg-slate-50 px-3 py-2"><b className="text-sky-700">{a.actor}</b> · {a.action.replace(/_/g, " ")} <span className="text-slate-400">· {a.entity_id}</span>
                <span className="block text-slate-500">{Object.entries(a.details).slice(0, 4).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ")}</span></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function DraftCard({ d, canApprove, reload, setMsg }: { d: Draft; canApprove: boolean; reload: () => void; setMsg: (m: any) => void }) {
  const { t } = useT();
  const [en, setEn] = useState(d.body_en);
  const [ur, setUr] = useState(d.body_ur);
  const [checks, setChecks] = useState<Check[]>(d.checks);
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [trace, setTrace] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = en !== d.body_en || ur !== d.body_ur;
  const failed = checks.filter((c) => !c.ok);

  const act = async (fn: () => Promise<any>, ok: string) => {
    setBusy(true);
    try { const r = await fn(); setMsg({ ok: true, text: ok + (r?.in_app != null ? ` (${r.in_app} in-app, ${r.seconds}s)` : "") }); reload(); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); reload(); }
    setBusy(false);
  };
  const save = async () => { const r = await opsApi<any>(`/api/alerts/drafts/${d.id}`, { method: "PATCH", json: { body_en: en, body_ur: ur } }); setChecks(r.checks); return r; };

  return (
    <div className="card overflow-hidden">
      <div className={`flex items-center justify-between gap-3 px-5 py-2.5 text-white ${SEV[d.severity]}`}>
        <p className="font-bold">{d.city_name} · {t(d.severity)} · {Math.round(d.probability * 100)}%</p>
        <p className="text-xs opacity-90">{d.wording}{d.edited ? ` · ${t("edited")}` : ""}</p>
      </div>
      <div className="grid gap-4 p-5 lg:grid-cols-2">
        <label className="block"><span className="muted font-semibold">{t("English")}</span><textarea value={en} onChange={(e) => setEn(e.target.value)} rows={5} maxLength={480} disabled={!canApprove} className="field mt-1" /></label>
        <label className="block"><span className="muted font-semibold">اردو</span><textarea value={ur} onChange={(e) => setUr(e.target.value)} rows={5} maxLength={480} disabled={!canApprove} dir="rtl" lang="ur" className="field mt-1 text-base" style={{ fontFamily: '"Noto Naskh Arabic", serif' }} /></label>
      </div>
      <div className="border-t border-slate-100 px-5 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">{failed.length === 0 ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-rose-500" />} {t("Safety checks")}: {checks.length - failed.length}/{checks.length} {dirty && <span className="chip bg-amber-100 text-amber-800">{t("save to re-check")}</span>}</p>
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">{checks.map((c) => <li key={c.rule} className={c.ok ? "text-slate-500" : "font-semibold text-rose-600"}>{c.ok ? "✓" : "✗"} {c.rule}</li>)}</ul>
        <button onClick={() => setTrace(!trace)} className="mt-2 flex items-center gap-1 text-xs font-semibold text-sky-700"><ChevronDown className={`h-3.5 w-3.5 transition ${trace ? "rotate-180" : ""}`} /> {t("Agent trace")}</button>
        {trace && <ol className="mt-2 space-y-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{d.agent_trace.map((s, i) => <li key={i}><b>{s.agent}</b> · {s.action}: {JSON.stringify(s.detail)}</li>)}</ol>}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
        {canApprove ? (
          <>
            <button disabled={busy || dirty && failed.length > 0} onClick={() => act(async () => { if (dirty) await save(); return opsApi(`/api/alerts/drafts/${d.id}/approve`, { method: "POST" }); }, t("Approved and sent"))} className="btn-primary"><Send className="h-4 w-4" /> {dirty ? t("Save, approve and send") : t("Approve and send")}</button>
            {dirty && <button disabled={busy} onClick={() => act(save, t("Saved"))} className="btn-ghost">{t("Save edits")}</button>}
            <button onClick={() => setRejecting(!rejecting)} className="btn-danger"><CircleSlash className="h-4 w-4" /> {t("Reject")}</button>
            <button disabled={busy} onClick={() => act(() => opsApi(`/api/alerts/drafts/${d.id}/send`, { method: "POST" }), "")} className="btn-ghost ms-auto text-xs" title={t("Proves the gate: sending without approval is refused")}>{t("Try to send without approval")}</button>
          </>
        ) : <p className="text-sm text-slate-500">{t("Only officers and admins can approve. You can read drafts and checks.")}</p>}
        {rejecting && (
          <div className="flex w-full gap-2"><input className="field" placeholder={t("Reason (required)")} value={reason} onChange={(e) => setReason(e.target.value)} />
            <button disabled={busy || reason.trim().length < 3} onClick={() => act(() => opsApi(`/api/alerts/drafts/${d.id}/reject`, { method: "POST", json: { reason } }), t("Rejected"))} className="btn-danger">{t("Confirm reject")}</button></div>
        )}
      </div>
    </div>
  );
}
