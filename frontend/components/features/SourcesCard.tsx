"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, CircleOff } from "lucide-react";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";

type Src = { name: string; key: string; on: boolean; use: string };
/** Shows which real data services the API is using right now and which keys are still missing. */
export default function SourcesCard() {
  const { t } = useT();
  const [rows, setRows] = useState<Src[] | null>(null);
  useEffect(() => { api<{ items: Src[] }>("/api/sources").then((r) => setRows(r.items)).catch(() => setRows([])); }, []);
  if (!rows || !rows.length) return null;
  return (
    <div className="card p-5">
      <h2 className="text-base font-bold text-slate-900">{t("Real data services")}</h2>
      <ul className="mt-3 divide-y divide-slate-100 text-sm">
        {rows.map((r) => (
          <li key={r.name} className="flex items-start gap-3 py-2">
            {r.on ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <CircleOff className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />}
            <div className="min-w-0"><div className="font-medium text-slate-800">{r.name}</div>
              <div className="muted text-xs">{r.use} · {r.on ? t("on") : `${t("add")} ${r.key}`}</div></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
