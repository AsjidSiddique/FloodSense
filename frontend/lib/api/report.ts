import { Driver, PredictResult } from "@/lib/api";
import { getSupabase } from "@/lib/supabase/client";

export type ReportPayload = {
  city: string; province?: string; level: string; color: string; probability: number; high_risk: boolean; threshold: number;
  monsoon_level: string; factors: Record<string, number>; labels: Record<string, string>;
  drivers: Driver[]; advice: { factor: string; tip: string }[]; generated_at: string; model: string;
};
export const REPORT_KEY = "floodsense:report";

export function buildPayload(o: { city: string; province?: string; result: PredictResult; values: Record<string, number>; level: string; labels: Record<string, string> }): ReportPayload {
  const r = o.result;
  return {
    city: o.city, province: o.province, level: r.level, color: r.color, probability: r.probability, high_risk: r.high_risk, threshold: r.threshold,
    monsoon_level: o.level, factors: o.values, labels: o.labels, drivers: r.drivers.slice(0, 10), advice: r.advice, generated_at: new Date().toISOString(), model: r.model,
  };
}

export const whatsappUrl = (p: ReportPayload, link?: string) =>
  `https://wa.me/?text=${encodeURIComponent(`FloodSense: ${p.city} flood risk is ${(p.probability * 100).toFixed(1)}% (${p.level}).${link ? " " + link : ""}`)}`;

/** Creates a public read-only link (signed-in users). Returns null for guests. */
export async function createShareLink(p: ReportPayload): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data, error } = await sb.rpc("create_shared_report", { p_payload: p, p_days: 30 });
  if (error || !data) throw new Error(error?.message ?? "Could not create link");
  return `${window.location.origin}/share/${data}`;
}

export function openPrintReport(p: ReportPayload) {
  sessionStorage.setItem(REPORT_KEY, JSON.stringify(p));
  window.open("/report?print=1", "_blank");
}
