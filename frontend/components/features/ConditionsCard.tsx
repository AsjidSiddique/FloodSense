"use client";
import { useEffect, useState } from "react";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, Droplets, Eye, Gauge, Info, Loader2, Moon, OctagonAlert, Snowflake, Sun, Thermometer, TriangleAlert, Wind, WifiOff } from "lucide-react";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";

export type Cond = {
  weather_ok: boolean; aqi_ok: boolean; source: string;
  current?: { label: string; icon: string; temp: number | null; feels_like: number | null; humidity: number | null; is_day: boolean; precip_mm: number | null; cloud: number | null; pressure: number | null; wind_kmh: number | null; wind_dir: string; gust_kmh: number | null; visibility_m: number | null; uv: number | null; foggy: boolean; raining: boolean };
  daily?: { date: string; label: string; icon: string; tmax: number | null; tmin: number | null; rain_mm: number | null }[];
  aqi?: { us_aqi: number | null; category: string; color: string; pollutants: Record<string, number | null>; daily: { date: string; us_aqi: number; category: string; color: string }[] };
  tips: { level: "info" | "warn" | "danger"; text: string }[];
};

export function WxIcon({ icon, isDay = true, className = "h-6 w-6" }: { icon: string; isDay?: boolean; className?: string }) {
  const m: Record<string, [any, string]> = {
    clear: [isDay ? Sun : Moon, isDay ? "text-amber-400" : "text-indigo-300"], partly: [isDay ? CloudSun : CloudMoon, "text-sky-300"], cloudy: [Cloud, "text-slate-400"], fog: [CloudFog, "text-slate-400"],
    drizzle: [CloudDrizzle, "text-sky-400"], rain: [CloudRain, "text-sky-500"], storm: [CloudLightning, "text-violet-400"], snow: [Snowflake, "text-cyan-300"],
  };
  const [I, c] = m[icon] ?? m.cloudy;
  return <I className={`${className} ${c}`} aria-hidden />;
}

const Metric = ({ icon: I, label, value, hint }: { icon: any; label: string; value: string; hint?: string }) => (
  <div className="rounded-xl border border-slate-200 px-3 py-2.5">
    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400"><I className="h-3.5 w-3.5" />{label}</p>
    <p className="mt-0.5 text-base font-bold text-slate-900">{value}</p>
    {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
  </div>
);
const n = (x: number | null | undefined, d = 0) => (x == null ? "-" : x.toFixed(d));
const uvLabel = (u: number | null) => (u == null ? "" : u >= 11 ? "Extreme" : u >= 8 ? "Very high" : u >= 6 ? "High" : u >= 3 ? "Moderate" : "Low");

/** Weather (temperature, rain, fog, wind, UV) and air quality (US AQI and pollutants) for the chosen place, from Open-Meteo. */
export default function ConditionsCard({ lat, lon, name }: { lat: number; lon: number; name: string }) {
  const { t } = useT();
  const [d, setD] = useState<Cond | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let off = false; setD(null); setErr(false);
    api<Cond>(`/api/conditions?lat=${lat}&lon=${lon}&name=${encodeURIComponent(name)}`).then((r) => !off && setD(r)).catch(() => !off && setErr(true));
    return () => { off = true; };
  }, [lat, lon, name]);

  if (!d) return <div className="card card-pad">{err ? <p className="muted py-8 text-center"><WifiOff className="me-1 inline h-4 w-4" />{t("Weather and air quality could not be loaded. Check the connection and try again.")}</p> : <p className="muted flex items-center justify-center gap-2 py-10"><Loader2 className="h-4 w-4 animate-spin" />{t("Loading weather and air quality")}...</p>}</div>;
  if (!d.weather_ok && !d.aqi_ok) return <div className="card card-pad"><p className="muted py-8 text-center"><WifiOff className="me-1 inline h-4 w-4" />{t("Open-Meteo cannot be reached right now, so weather and air quality are not available.")}</p></div>;
  const c = d.current, a = d.aqi, aqi = a?.us_aqi ?? null;
  const pos = aqi == null ? 0 : Math.min(100, (aqi / 300) * 100);
  const ti = { info: [Info, "text-sky-600 bg-sky-50"], warn: [TriangleAlert, "text-amber-700 bg-amber-50"], danger: [OctagonAlert, "text-rose-700 bg-rose-50"] } as const;
  return (
    <div className="card card-pad">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="h-section">{t("Weather and air quality")} · {name}</h2>
        <span className="chip bg-slate-100 text-slate-500">Open-Meteo</span>
      </div>
      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        {c && (
          <div>
            <div className="flex items-center gap-4">
              <WxIcon icon={c.icon} isDay={c.is_day} className="h-14 w-14" />
              <div>
                <p className="text-4xl font-extrabold leading-none text-slate-900">{n(c.temp)}°C</p>
                <p className="mt-1 text-sm font-semibold text-slate-700">{t(c.label)}{c.feels_like != null ? <span className="font-normal text-slate-500"> · {t("feels like")} {n(c.feels_like)}°</span> : null}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {c.raining && <span className="chip bg-sky-100 text-sky-800">{t("Raining now")}{c.precip_mm ? ` · ${c.precip_mm} mm` : ""}</span>}
                  {c.foggy && <span className="chip bg-slate-200 text-slate-800">{t("Foggy")}</span>}
                  {!c.raining && !c.foggy && <span className="chip bg-emerald-100 text-emerald-800">{t("No rain or fog now")}</span>}
                </div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Metric icon={Droplets} label={t("Humidity")} value={`${n(c.humidity)}%`} />
              <Metric icon={Wind} label={t("Wind")} value={`${n(c.wind_kmh)} km/h ${c.wind_dir}`} hint={c.gust_kmh ? `${t("gusts")} ${n(c.gust_kmh)}` : undefined} />
              <Metric icon={Eye} label={t("Visibility")} value={c.visibility_m == null ? "-" : c.visibility_m >= 1000 ? `${(c.visibility_m / 1000).toFixed(1)} km` : `${Math.round(c.visibility_m)} m`} />
              <Metric icon={Cloud} label={t("Cloud cover")} value={`${n(c.cloud)}%`} />
              <Metric icon={Gauge} label={t("Pressure")} value={`${n(c.pressure)} hPa`} />
              <Metric icon={Sun} label="UV" value={n(c.uv, 1)} hint={t(uvLabel(c.uv))} />
            </div>
          </div>
        )}
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400"><Wind className="h-3.5 w-3.5" />{t("Air quality (US AQI)")}</p>
          {a && aqi != null ? (
            <>
              <div className="mt-1 flex items-end gap-3"><span className="text-5xl font-extrabold leading-none" style={{ color: a.color }}>{Math.round(aqi)}</span><span className="pb-1 text-sm font-bold" style={{ color: a.color }}>{t(a.category)}</span></div>
              <div className="relative mt-3 h-2.5 rounded-full" style={{ background: "linear-gradient(90deg,#16a34a 0%,#eab308 17%,#f97316 33%,#dc2626 50%,#9333ea 67%,#7f1d1d 100%)" }} role="img" aria-label={`AQI ${Math.round(aqi)}`}>
                <span className="absolute top-1/2 h-4 w-1.5 -translate-y-1/2 rounded bg-white shadow ring-1 ring-slate-900/40" style={{ left: `calc(${pos}% - 3px)` }} />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-slate-400"><span>0</span><span>50</span><span>100</span><span>150</span><span>200</span><span>300+</span></div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {Object.entries(a.pollutants).filter(([, v]) => v != null).map(([k, v]) => <span key={k} className="chip bg-slate-100 text-slate-700">{k} <b className="ms-1">{v}</b></span>)}
              </div>
              <p className="mt-1 text-[10px] text-slate-400">µg/m³</p>
              {a.daily.length > 1 && (
                <div className="mt-3 grid grid-cols-5 gap-1.5" aria-label={t("AQI forecast")}>
                  {a.daily.slice(0, 5).map((x, i) => (
                    <div key={x.date} className="rounded-lg border border-slate-200 px-1 py-1.5 text-center" style={{ borderTop: `3px solid ${x.color}` }}>
                      <p className="text-[10px] font-semibold text-slate-500">{i === 0 ? t("Today") : new Date(x.date).toLocaleDateString([], { weekday: "short" })}</p>
                      <p className="text-sm font-extrabold" style={{ color: x.color }}>{x.us_aqi}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : <p className="muted mt-3">{t("Air quality is not available for this place right now.")}</p>}
        </div>
      </div>
      {d.tips.length > 0 && (
        <ul className="mt-4 space-y-2">
          {d.tips.map((x, i) => { const [I, cls] = ti[x.level]; return <li key={i} className={`flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm ${cls}`}><I className="mt-0.5 h-4 w-4 shrink-0" /><span>{t(x.text)}</span></li>; })}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-slate-400">{t("Data")}: {d.source}. {t("Tips are fixed rules, not medical advice.")}</p>
    </div>
  );
}
