"use client";
import { useConsent } from "@/lib/auth/consent";
import { useT } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Crosshair, ExternalLink, Radio, RefreshCw } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import { api, levelColor, RankRow } from "@/lib/api";
import { getCities, getRank } from "@/lib/api/cities";
import { Dev, STATUS_COLOR } from "@/lib/api/iot";
import { cachedApi, useCached } from "@/lib/api/cache";
import MapView, { MapMarker } from "@/components/map/MapView";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";

type Feed = { available: boolean; items: { city_id: string; name: string; lat: number; lon: number; rain_now: number | null; temp: number | null; rain_today: number; rain_3d: number; river_flow: number | null; river_ratio: number | null; status: string }[] };
type Shel = { id: string; name: string; lat: number; lon: number; capacity: number; occupancy: number; condition: string };

const SHEL_COLOR: Record<string, string> = { open: "#16a34a", limited: "#f59e0b", full: "#dc2626", closed: "#64748b" };
const km = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const ago = (iso: string | null) => {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  return s < 90 ? `${Math.round(s)}s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`;
};

function Spark({ id, color }: { id: string; color: string }) {
  const { t } = useT();
  const { data } = useCached<{ readings: { ts: string; value: number }[] }>(`spark:${id}`, () => api(`/api/iot/devices/${id}/readings?hours=24`), 60_000);
  if (!data || data.readings.length < 2) return <div className="h-10 text-[11px] text-slate-400">{t("no history yet")}</div>;
  return <div className="h-10"><ResponsiveContainer width="100%" height="100%"><LineChart data={data.readings}><YAxis hide domain={["auto", "auto"]} /><Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>;
}

export default function LivePage() {
  const { ask } = useConsent();
  const { t } = useT();
  const [tick, setTick] = useState(0);
  const [auto, setAuto] = useState(true);
  const [layers, setLayers] = useState({ risk: true, shelters: true, sensors: true, weather: true });
  const [me, setMe] = useState<[number, number] | null>(null);
  const [geoErr, setGeoErr] = useState<string | null>(null);
  const [updated, setUpdated] = useState<number | null>(null);
  const [, force] = useState(0);
  const [devs, setDevs] = useState<Dev[] | null>(null);
  const [shel, setShel] = useState<Shel[]>([]);
  const [rank, setRank] = useState<RankRow[]>([]);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (hard: boolean) => {
    const ttl = hard ? 0 : 10_000;
    try {
      const [d, s] = await Promise.all([cachedApi<Dev[]>("/api/iot/devices", ttl), cachedApi<Shel[]>("/api/shelters", ttl)]);
      setDevs(d); setShel(s); setUpdated(Date.now()); setErr(null);
    } catch (e: any) { setErr((p) => p ?? e.message); }
  }, []);
  useEffect(() => { load(tick > 0); }, [tick, load]);
  useEffect(() => { cachedApi<Feed>("/api/live-feed", tick > 0 ? 0 : 300_000).then(setFeed).catch(() => {}); }, [tick]);
  useEffect(() => { getCities().then((c) => getRank(c)).then(setRank).catch(() => {}); }, []);
  useEffect(() => { if (!auto) return; const i = setInterval(() => setTick((t) => t + 1), 30_000); return () => clearInterval(i); }, [auto]);
  useEffect(() => { const i = setInterval(() => force((n) => n + 1), 5_000); return () => clearInterval(i); }, []);

  const locate = async () => {
    setGeoErr(null);
    if (!(await ask("location"))) return;
    if (!navigator.geolocation) return setGeoErr("This browser cannot share a location.");
    navigator.geolocation.getCurrentPosition((p) => setMe([p.coords.latitude, p.coords.longitude]), () => setGeoErr("Location is blocked. Allow it in the browser settings to see your nearest shelters."), { enableHighAccuracy: true, timeout: 12_000 });
  };

  const nearest = useMemo(() => me ? shel.filter((s) => s.condition !== "closed").map((s) => ({ ...s, d: km(me, [s.lat, s.lon]) })).sort((a, b) => a.d - b.d).slice(0, 4) : [], [me, shel]);

  const markers = useMemo<MapMarker[]>(() => {
    const m: MapMarker[] = [];
    if (layers.risk) rank.forEach((r) => m.push({ lat: r.lat, lon: r.lon, color: levelColor(r.level), radius: 9, label: r.name, popup: `<b>${r.name}</b><br/>Flood risk: ${r.level} (${(r.probability * 100).toFixed(0)}%)` }));
    if (layers.shelters) shel.forEach((s) => m.push({ lat: s.lat, lon: s.lon, color: SHEL_COLOR[s.condition] ?? "#64748b", radius: 6, ring: true, label: s.name, popup: `<b>${s.name}</b><br/>Shelter: ${s.condition}<br/>${s.occupancy}/${s.capacity} people` }));
    if (layers.sensors) (devs ?? []).forEach((d) => m.push({ lat: d.lat, lon: d.lon, color: STATUS_COLOR[d.status] ?? "#94a3b8", radius: 7, pulse: d.status === "danger", label: d.name, popup: `<b>${d.name}</b><br/>${d.kind_label}: ${d.value ?? "-"} ${d.unit}<br/>${d.status} · ${ago(d.last_seen)}` }));
    if (layers.weather && feed?.available) feed.items.forEach((w) => m.push({ lat: w.lat, lon: w.lon, color: STATUS_COLOR[w.status], radius: 11, ring: true, label: w.name, popup: `<b>${w.name}</b> {t("(auto weather)")}<br/>Rain today: ${w.rain_today} mm · next 3 days: ${w.rain_3d} mm<br/>River flow: ${w.river_flow ?? "-"} m³/s${w.river_ratio ? ` (${w.river_ratio}x normal)` : ""}` }));
    if (me) m.push({ lat: me[0], lon: me[1], color: "#2563eb", radius: 8, pulse: true, label: "You are here", popup: "You are here" });
    return m;
  }, [layers, rank, shel, devs, me, feed]);

  if (err && !devs) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!devs) return <Spinner />;
  const alerts = devs.filter((d) => d.status === "danger" || d.status === "warning");
  const toggle = (k: keyof typeof layers) => setLayers((l) => ({ ...l, [k]: !l[k] }));
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-sky-500 bg-sky-50 text-sky-700" : "border-slate-200 bg-white text-slate-500"}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Live map")} subtitle={t("Flood risk, open shelters and live river, rain and soil sensors on one map. It refreshes on its own.")}
        right={<div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${auto ? "animate-pulse bg-emerald-500" : "bg-slate-300"}`} />{updated ? `Updated ${ago(new Date(updated).toISOString())}` : "Loading"}</span>
          <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setTick((t) => t + 1)}><RefreshCw size={13} /> {t("Refresh")}</button>
          <label className="flex items-center gap-1"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> {t("Auto")}</label>
        </div>} />
      <div className="mb-3 flex flex-wrap gap-2">
        <button className={chip(layers.risk)} onClick={() => toggle("risk")}>{t("Risk cities")}</button>
        <button className={chip(layers.shelters)} onClick={() => toggle("shelters")}>{t("Shelters")}</button>
        <button className={chip(layers.sensors)} onClick={() => toggle("sensors")}>{t("Sensors")}</button>
        <button className={chip(layers.weather)} onClick={() => toggle("weather")}>{t("Auto weather (free)")}</button>
        <button className="rounded-full border border-blue-500 bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white" onClick={locate}><Crosshair size={12} className="mr-1 inline" />{t("Locate me")}</button>
      </div>
      {geoErr && <p className="mb-3 text-sm text-rose-600">{geoErr}</p>}
      {alerts.length > 0 && <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
        <b>{alerts.length} sensor{alerts.length > 1 ? "s" : ""} above the safe level:</b> {alerts.map((a) => `${a.name} (${a.value} ${a.unit})`).join(", ")}
      </div>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 shadow-card"><MapView markers={markers} fit height="min(70vh, 560px)" center={me ?? undefined} zoom={me ? 11 : undefined} /></div>
        <div className="min-w-0 space-y-4">
          {me && <div className="card p-4">
            <h3 className="mb-2 text-sm font-bold">{t("Nearest shelters to you")}</h3>
            {nearest.length === 0 ? <p className="text-sm text-slate-500">{t("No open shelter found.")}</p> : nearest.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 border-t border-slate-100 py-2 first:border-0">
                <div className="min-w-0"><div className="truncate text-sm font-semibold">{s.name}</div><div className="text-xs text-slate-500">{s.d.toFixed(1)} km · {s.occupancy}/{s.capacity} · {s.condition}</div></div>
                <a className="btn-ghost !px-2.5 !py-1.5 text-xs" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&origin=${me[0]},${me[1]}&destination=${s.lat},${s.lon}`}><ExternalLink size={12} /> Go</a>
              </div>))}
          </div>}
          {feed?.available && <div className="card p-4">
            <h3 className="mb-1 text-sm font-bold">{t("Auto weather and river flow")}</h3>
            <p className="mb-2 text-[11px] text-slate-400">{t("Free satellite and model data (Open-Meteo). No device or key needed.")}</p>
            <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
              {[...feed.items].sort((a, b) => b.rain_3d - a.rain_3d).map((w) => (
                <div key={w.city_id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STATUS_COLOR[w.status] }} /><span className="truncate">{w.name}</span></span>
                  <span className="shrink-0 text-xs text-slate-500">{w.rain_today} mm today · {w.rain_3d} mm 3d{w.river_ratio ? ` · river ${w.river_ratio}x` : ""}</span>
                </div>))}
            </div>
          </div>}
          <div className="card p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold"><Radio size={14} /> Sensors ({devs.length})</h3>
            {devs.length === 0 && <p className="text-sm text-slate-500">{t("No sensors yet. An admin can add them under Admin, Sensors.")}</p>}
            <div className="max-h-[480px] space-y-3 overflow-y-auto pr-1">
              {devs.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-100 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><div className="truncate text-sm font-semibold">{d.name}</div><div className="text-xs text-slate-500">{t(d.kind_label)}{d.city ? ` · ${d.city}` : ""}</div></div>
                    <div className="text-right"><div className="text-base font-bold" style={{ color: STATUS_COLOR[d.status] }}>{d.value ?? "-"} <span className="text-xs font-medium">{d.unit}</span></div><div className="text-[11px] capitalize text-slate-400">{d.status} · {ago(d.last_seen)}</div></div>
                  </div>
                  <Spark id={d.id} color={STATUS_COLOR[d.status] ?? "#94a3b8"} />
                </div>))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
