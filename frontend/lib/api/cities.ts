import { api, City, RankRow } from "@/lib/api";
import { cachedGet, ck } from "@/lib/api/cache";
import { getSupabaseData } from "@/lib/supabase/client";
import { deviceId } from "@/lib/alerts/device";

/** Cities with their latest factor snapshot. Reads Supabase when configured and seeded, else the FastAPI presets. */
let sbBroken = false;     // one failed Supabase read (e.g. wrong key) switches it off until the page is reloaded: no repeated 401s
export async function getCities(): Promise<City[]> {
  const sb = sbBroken ? null : getSupabaseData();
  if (sb) {
    const { data, error } = await sb
      .from("city_latest")
      .select("city_id,name,province,lat,lon,factors,monsoon_level,is_active")
      .eq("is_active", true)
      .order("name");
    if (error) sbBroken = true;
    if (!error && data && data.length) {
      return data.map((r: any) => ({ id: r.city_id, name: r.name, province: r.province, lat: r.lat, lon: r.lon, factors: r.factors, monsoon_level: r.monsoon_level }));
    }
  }
  // signed in: the token is sent, so your saved places are included. Guest: this device's saved places are included.
  const signedIn = typeof window !== "undefined" && !!localStorage.getItem("fs-token");
  const path = signedIn || typeof window === "undefined" ? "/api/cities" : `/api/cities?device=${deviceId()}`;
  return cachedGet(ck(path), () => api<City[]>(path), 30_000);
}

/** Scores every city with the FastAPI model and returns them ranked. */
export async function getRank(cities?: City[]): Promise<RankRow[]> {
  const list = cities ?? (await getCities());
  const body = JSON.stringify({ items: list.map((c) => ({ id: c.id, name: c.name, province: c.province, lat: c.lat, lon: c.lon, factors: c.factors, monsoon_level: c.monsoon_level })) });
  return cachedGet(ck("rank:" + list.map((c) => c.id).join(",")), () => rankFetch(body), 60_000);
}
const rankFetch = (body: string) => api<RankRow[]>("/api/predict-many", { method: "POST", headers: { "Content-Type": "application/json" }, body });
