"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Link2Off, Printer } from "lucide-react";
import ReportView from "@/components/features/ReportView";
import { Spinner } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";

export default function SharedReport() {
  const { t } = useT();
  const { token } = useParams<{ token: string }>();
  const [d, setD] = useState<any | null | undefined>(undefined);
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setD(null); return; }
    sb.rpc("get_shared_report", { p_token: token }).then(({ data, error }) => setD(error ? null : data));
  }, [token]);
  if (d === undefined) return <Spinner label={t("Loading report")} />;
  if (!d) return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Link2Off className="h-7 w-7" /></span>
      <h2 className="mt-4 text-xl font-bold text-slate-900">{t("This link is not available")}</h2><p className="muted mt-1">{t("It may have expired or been deleted.")}</p>
      <Link href="/" className="btn-primary mt-5">{t("Open FloodSense")}</Link>
    </div>
  );
  return (
    <>
      <div className="no-print mx-auto flex max-w-3xl justify-end px-4 pt-6 sm:px-6"><button onClick={() => window.print()} className="btn-ghost"><Printer className="h-4 w-4" /> {t("Print")}</button></div>
      <ReportView p={d.payload} sharedBy={d.shared_by} createdAt={d.created_at} />
    </>
  );
}
