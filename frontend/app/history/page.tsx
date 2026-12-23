"use client";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { History as HistoryIcon, PlayCircle, Trash2 } from "lucide-react";
import { api, HistoryItem, pct } from "@/lib/api";
import { getSupabaseData } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import { ErrorBox, LevelChip, PageHead, Spinner } from "@/components/ui";

export default function HistoryPage() {
  const { t } = useT();
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const COL: Record<string, string> = { Low: "#10b981", Moderate: "#f59e0b", High: "#f97316", Severe: "#ef4444" };
  const load = () => {
    const sb = getSupabaseData();
    if (sb && user) {
      sb.from("predictions").select("id,created_at,city_id,city_label,monsoon_level,probability,risk_level,factors").order("created_at", { ascending: false }).limit(300)
        .then(({ data, error }) => error ? setErr(error.message) : setItems((data ?? []).map((h: any) => ({ id: h.id, time: h.created_at, city_id: h.city_id, city: h.city_label, monsoon_level: h.monsoon_level, probability: Number(h.probability), level: h.risk_level, color: COL[h.risk_level], factors: h.factors }))));
    } else api<HistoryItem[]>("/api/history").then(setItems).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const del = async (id: string) => { const sb = getSupabaseData(); if (sb && user) await sb.from("predictions").delete().eq("id", id); else await api(`/api/history/${id}`, { method: "DELETE" }); load(); };
  const clear = async () => { if (confirm("Delete all saved predictions?")) { const sb = getSupabaseData(); if (sb && user) await sb.from("predictions").delete().eq("user_id", user.id); else await api("/api/history", { method: "DELETE" }); load(); } };
  const exportCsv = () => {
    const rows = items!.map((h) => `"${h.time}","${h.city.replace(/"/g, '""')}",${h.monsoon_level},${(h.probability * 100).toFixed(2)},${h.level}`);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["time,area,monsoon_level,probability_percent,level\n" + rows.join("\n")], { type: "text/csv" }));
    a.download = "floodsense_history.csv"; a.click();
  };
  const open = (h: HistoryItem) => {
    localStorage.setItem("floodsense:load", JSON.stringify({ city_id: h.city_id, city: h.city, factors: h.factors, monsoon_level: h.monsoon_level }));
    router.push("/predict");
  };

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!items) return <Spinner />;

  const chart = [...items].reverse().map((h, i) => ({ n: i + 1, p: +(h.probability * 100).toFixed(2), city: h.city }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead
        title={t("Prediction history")}
        subtitle={user ? "Your saved predictions, stored in your account." : "Saved on this computer (sign in to keep them in your account)."}
        right={items.length > 0 && <div className="flex gap-2"><button onClick={exportCsv} className="btn-ghost">{t("Export CSV")}</button><button onClick={clear} className="btn-danger"><Trash2 className="h-4 w-4" /> {t("Clear all")}</button></div>}
      />
      {items.length === 0 ? (
        <div className="card grid place-items-center px-6 py-20 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-slate-100 text-slate-400"><HistoryIcon className="h-8 w-8" /></span>
          <p className="mt-4 font-semibold text-slate-800">{t("No saved predictions yet")}</p>
          <p className="muted mt-1">Use the predictor and press &quot;Save to history&quot;.</p>
          <Link href="/predict" className="btn-primary mt-5">{t("Open predictor")}</Link>
        </div>
      ) : (
        <div className="space-y-6">
          {chart.length > 1 && (
            <div className="card card-pad">
              <h2 className="h-section mb-1">{t("Saved predictions over time")}</h2>
              <p className="muted mb-4">{t("Oldest to newest. Dashed line is the 55% high-risk threshold.")}</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chart} margin={{ left: -10, right: 10, top: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="n" tick={{ fontSize: 11 }} />
                    <YAxis domain={[25, 75]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip formatter={(v: any) => `${v}%`} labelFormatter={(n, p) => `#${n} ${p?.[0]?.payload?.city ?? ""}`} />
                    <ReferenceLine y={55} stroke="#f97316" strokeDasharray="5 4" />
                    <Line dataKey="p" stroke="#0ea5e9" strokeWidth={3} dot={{ r: 4, fill: "#0ea5e9" }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-semibold">{t("When")}</th>
                    <th className="px-5 py-3 font-semibold">{t("Area")}</th>
                    <th className="px-5 py-3 font-semibold">{t("Monsoon")}</th>
                    <th className="px-5 py-3 font-semibold">{t("Probability")}</th>
                    <th className="px-5 py-3 font-semibold">{t("Level")}</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((h) => (
                    <tr key={h.id} className="transition hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">{new Date(h.time).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</td>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">{h.city}</td>
                      <td className="px-5 py-3.5 text-slate-600">{h.monsoon_level}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="w-14 font-bold tabular-nums" style={{ color: h.color }}>{pct(h.probability)}</span>
                          <div className="hidden h-2 w-28 overflow-hidden rounded-full bg-slate-100 sm:block"><div className="h-full rounded-full" style={{ width: `${h.probability * 100}%`, background: h.color }} /></div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5"><LevelChip level={h.level} color={h.color} /></td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <button onClick={() => open(h)} className="mr-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50"><PlayCircle className="h-4 w-4" /> {t("Open")}</button>
                        <button onClick={() => del(h.id)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={t("Delete")}><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
