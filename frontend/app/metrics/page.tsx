"use client";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CircleHelp, Loader2, Play, Radio, XCircle } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { ErrorBox, PageHead } from "@/components/ui";

type M = { id: string; name: string; target: string; measured: string; status: "pass" | "fail" | "not_measured"; note: string; evidence?: any };
const S = { pass: ["bg-emerald-600", CheckCircle2, "Target met"], fail: ["bg-rose-600", XCircle, "Target not met"], not_measured: ["bg-slate-500", CircleHelp, "Not measured yet"] } as const;

export default function MetricsPage() {
  const { t } = useT();
  const { role } = useOps();
  const [m, setM] = useState<M[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const staff = role === "officer" || role === "analyst" || role === "admin";
  const load = useCallback(() => { opsApi<M[]>("/api/metrics").then(setM).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);
  const run = async (kind: "selftest" | "live-probe") => { setBusy(kind); try { await opsApi(`/api/metrics/${kind}`, { method: "POST" }); load(); } catch (e: any) { setErr(e.message); } setBusy(""); };
  const pass = m?.filter((x) => x.status === "pass").length ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <PageHead title={t("Success metrics")} subtitle={t("The five measures from section 4.3 of the proposal, computed from this running system.")}
        right={<div className="flex gap-2 no-print">
          <button disabled={!staff || !!busy} onClick={() => run("selftest")} className="btn-primary">{busy === "selftest" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {t("Run approval-gate self-test")}</button>
          <button disabled={!staff || !!busy} onClick={() => run("live-probe")} className="btn-ghost">{busy === "live-probe" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />} {t("Probe Open-Meteo")}</button></div>} />
      {err && <ErrorBox message={err} />}
      {!staff && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t("Pick an officer, analyst or admin role to run the tests.")}</p>}
      {m && <p className="text-sm font-semibold text-slate-700">{pass} / {m.length} {t("targets met")}</p>}
      {m?.map((x) => {
        const [bg, Icon, label] = S[x.status];
        return (
          <div key={x.id} className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-3"><h2 className="h-section">{t(x.name)}</h2><span className={`chip text-white ${bg}`}><Icon className="h-3.5 w-3.5" /> {t(label)}</span></div>
            <div className="space-y-2 border-t border-slate-100 px-5 py-4 text-sm">
              <p><span className="font-semibold text-slate-700">{t("Target")}:</span> {x.target}</p>
              <p><span className="font-semibold text-slate-700">{t("Measured")}:</span> {x.measured}</p>
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{x.note}</p>
              {x.id === "reports" && x.evidence?.confusion && (
                <table className="w-full max-w-md text-xs"><thead><tr className="text-slate-400"><th className="text-start" />{["verified", "uncertain", "rejected"].map((c) => <th key={c} className="py-1 text-end">{t(c)}</th>)}</tr></thead>
                  <tbody>{["real", "fake"].map((r) => <tr key={r} className="border-t border-slate-100"><td className="py-1 font-semibold">{t(r)}</td>{["verified", "uncertain", "rejected"].map((c) => <td key={c} className={`py-1 text-end ${(r === "real" && c === "verified") || (r === "fake" && c === "rejected") ? "font-bold text-emerald-700" : r === "fake" && c === "verified" ? "font-bold text-rose-600" : ""}`}>{x.evidence.confusion[r][c]}</td>)}</tr>)}</tbody></table>)}
              {x.id === "gate" && x.evidence?.selftest && <p className="text-xs text-slate-500">{t("Last self-test")}: {x.evidence.selftest.at}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
