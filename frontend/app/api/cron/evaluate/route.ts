import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isCron } from "@/lib/notify/auth";
import { dispatchQueued } from "@/lib/notify/dispatch";
import { rainForecastMm } from "@/lib/api/liveRain";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduled job (Vercel Cron daily, or Supabase pg_cron / GitHub Actions hourly):
 *  1. (optional, setting live_rain_adjustment) create fresh snapshots from the 7-day rain forecast
 *     -> the database fires alerts for matching rules automatically
 *  2. send everything that is queued (email, push)
 */
export async function GET(req: Request) {
  if (!isCron(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const sb = createAdminClient();
  const out: any = { snapshots: 0, skipped: 0 };

  const { data: settings } = await sb.from("app_settings").select("key,value").in("key", ["live_rain_adjustment", "rain_mm_per_point"]);
  const set = Object.fromEntries((settings ?? []).map((s: any) => [s.key, s.value]));
  if (set.live_rain_adjustment === true) {
    const perPoint = Number(set.rain_mm_per_point ?? 15) || 15;
    const { data: cities } = await sb.from("city_latest").select("city_id,lat,lon,factors,monsoon_level").eq("is_active", true);
    for (const c of (cities ?? []) as any[]) {
      // base = last human-set snapshot, so live adjustments never compound
      const { data: base } = await sb.from("city_snapshots").select("factors").eq("city_id", c.city_id).in("source", ["seed", "admin", "import"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
      const baseFactors = (base?.factors ?? c.factors) as Record<string, number>;
      const mm = await rainForecastMm(c.lat, c.lon);
      if (mm == null) { out.skipped++; continue; }
      const live = Math.max(baseFactors.MonsoonIntensity, Math.min(10, Math.round(mm / perPoint)));
      if (live === c.factors.MonsoonIntensity) { out.skipped++; continue; }
      const { error } = await sb.rpc("save_city_snapshot", { p_city: c.city_id, p_factors: { ...baseFactors, MonsoonIntensity: live }, p_monsoon: c.monsoon_level, p_note: `live rain 7d = ${mm.toFixed(0)} mm`, p_source: "cron" });
      if (error) out.error = error.message; else out.snapshots++;
    }
  }
  try { out.delivery = await dispatchQueued(200); } catch (e: any) { out.delivery_error = e.message; }
  return NextResponse.json(out);
}
