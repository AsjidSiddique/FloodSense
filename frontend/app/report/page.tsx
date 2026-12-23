"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import ReportView from "@/components/features/ReportView";
import { REPORT_KEY, ReportPayload } from "@/lib/api/report";

export default function ReportPage() {
  const { t } = useT();
  const [p, setP] = useState<ReportPayload | null | undefined>(undefined);
  useEffect(() => {
    try { const raw = sessionStorage.getItem(REPORT_KEY); setP(raw ? JSON.parse(raw) : null); } catch { setP(null); }
  }, []);
  useEffect(() => {
    if (p && new URLSearchParams(window.location.search).get("print") === "1") setTimeout(() => window.print(), 600);
  }, [p]);
  if (p === undefined) return null;
  if (!p) return <div className="mx-auto max-w-lg px-4 py-16 text-center"><h2 className="text-xl font-bold text-slate-900">{t("No report to show")}</h2><p className="muted mt-1">{t("Open the predictor and press Print report.")}</p><Link href="/predict" className="btn-primary mt-5">{t("Open predictor")}</Link></div>;
  return (
    <>
      <div className="no-print mx-auto flex max-w-3xl justify-end px-4 pt-6 sm:px-6"><button onClick={() => window.print()} className="btn-primary"><Printer className="h-4 w-4" /> {t("Print or save as PDF")}</button></div>
      <ReportView p={p} />
    </>
  );
}
