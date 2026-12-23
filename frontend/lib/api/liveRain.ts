/** SERVER ONLY. Optional heuristic: raise a city's MonsoonIntensity from the 7-day rain forecast (Open-Meteo, free, no key). */
export async function rainForecastMm(lat: number, lon: number): Promise<number | null> {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=precipitation_sum&forecast_days=7&timezone=auto`, { cache: "no-store" });
    if (!r.ok) return null;
    const j: any = await r.json();
    return ((j.daily?.precipitation_sum ?? []) as (number | null)[]).reduce<number>((a, b) => a + (b ?? 0), 0);
  } catch { return null; }
}
