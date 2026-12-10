"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { opsApi } from "@/lib/auth/ops";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";

const FIELDS: { key: string; label: string; hint: string; type: "select" | "number" | "bool"; options?: string[] }[] = [
  { key: "agent_min_level", label: "Lowest level that creates an alert draft", hint: "Agents ignore areas below this level.", type: "select", options: ["Moderate", "High", "Severe"] },
  { key: "banner_ttl_hours", label: "Alert banner lifetime (hours)", hint: "How long an approved alert stays on screen.", type: "number" },
  { key: "rain_escalation_mm", label: "Rain that raises the level (mm)", hint: "Forecast rain above this escalates the alert.", type: "number" },
  { key: "report_fresh_hours", label: "Citizen photo is fresh within (hours)", hint: "Newer photos score higher.", type: "number" },
  { key: "report_stale_hours", label: "Citizen photo is stale after (hours)", hint: "Older photos are marked stale.", type: "number" },
  { key: "patrol_max_distance_m", label: "Home-Watch patrol distance (metres)", hint: "Volunteer must be this close to count as on site.", type: "number" },
  { key: "use_llm_wording", label: "Use an AI model to word alerts", hint: "Off = approved templates only.", type: "bool" },
];

export default function SettingsAdmin() {
  const { t } = useT();
  const [v, setV] = useState<Record<string, any> | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { opsApi<Record<string, any>>("/api/admin/settings").then(setV).catch((e) => setMsg({ ok: false, text: e.message })); }, []);
  if (!v) return msg ? <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={msg.text} /></div> : <Spinner />;
  const save = async () => { try { await opsApi("/api/admin/settings", { method: "PUT", json: v }); setMsg({ ok: true, text: "Settings saved." }); } catch (e: any) { setMsg({ ok: false, text: e.message }); } };
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <PageHead title={t("Settings")} subtitle={t("Rules used by the alert agents and the verification checks.")} />
      <div className="card card-pad space-y-5">
        {FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="text-sm font-semibold text-slate-800">{f.label}</span><span className="mb-1.5 block text-xs text-slate-500">{f.hint}</span>
            {f.type === "select" && <select className="field" value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>}
            {f.type === "number" && <input className="field" type="number" min={0} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: Number(e.target.value) })} />}
            {f.type === "bool" && <input type="checkbox" className="h-5 w-5 accent-sky-600" checked={!!v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.checked })} />}
          </label>
        ))}
        <button onClick={save} className="btn-primary"><Save className="h-4 w-4" /> {t("Save settings")}</button>
        {msg && <p role="status" className={`rounded-xl px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{msg.text}</p>}
      </div>
    </div>
  );
}
