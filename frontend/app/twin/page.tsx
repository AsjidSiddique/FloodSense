"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Waves } from "lucide-react";
import { opsApi } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { SimGrid, cellOf, leafletBounds, renderWater } from "@/lib/api/grid";
import MapView from "@/components/map/MapView";
import { ErrorBox, PageHead, Spinner, Stat } from "@/components/ui";

type Terrain = { n: number; bounds: any; pilot: { name: string; lat: number; lon: number }; shelters: any[]; dem_source: string; elevation: number[]; river_bed_m: number };
const PRESETS: [string, number, number][] = [["Moderate flood", 3, 0.3], ["Severe flood", 6, 0.4], ["Extreme flood", 9, 0.8]];

export default function TwinPage() {
  const { t } = useT();
  const [terrain, setTerrain] = useState<Terrain | null>(null);
  const [rise, setRise] = useState(6);
  const [rate, setRate] = useState(0.4);
  const [hour, setHour] = useState(48);
  const [playing, setPlaying] = useState(false);
  const [sim, setSim] = useState<SimGrid | null>(null);
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const timer = useRef<any>(null);

  useEffect(() => { opsApi<Terrain>("/api/twin/terrain").then(setTerrain).catch((e) => setErr(e.message)); }, []);
  useEffect(() => {
    const h = setTimeout(() => { opsApi<SimGrid>(`/api/twin/simulate?rise=${rise}&rate=${rate}`).then(setSim).catch((e) => setErr(e.message)); }, 200);
    return () => clearTimeout(h);
  }, [rise, rate]);
  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => setHour((h) => { if (h >= 48) { setPlaying(false); return 48; } return +(h + 0.5).toFixed(1); }), 120);
    return () => clearInterval(timer.current);
  }, [playing]);

  const overlay = useMemo(() => (sim && terrain ? [{ url: renderWater(sim, hour), bounds: leafletBounds(sim.bounds), opacity: 0.85 }] : []), [sim, hour, terrain]);
  const impact = useMemo(() => {
    if (!sim || !pin) return null;
    const c = cellOf(sim.bounds, sim.n, pin[0], pin[1]);
    if (!c) return { outside: true as const };
    const i = c[0] * sim.n + c[1];
    return { outside: false as const, arrival: sim.arrival_h[i], depth: sim.depth[i], elev: terrain?.elevation[i] };
  }, [sim, pin, terrain]);

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!terrain) return <Spinner />;
  const shelters = terrain.shelters.map((s) => {
    const si = sim?.shelter_impact?.find((x) => x.id === s.id);
    const wet = si?.floods && (si.arrival_h ?? 99) <= hour;
    return { lat: s.lat, lon: s.lon, color: si?.floods ? "#dc2626" : "#16a34a", ring: !!wet, radius: 15, label: `${s.name}${si?.floods ? ` — ${t("floods in")} ${si.arrival_h} h` : ` — ${t("stays dry")}`}` };
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Flood digital twin")} subtitle={t("An elevation-based simulator for one pilot district. Raise the river, press play, and click the map to see how soon water reaches a place.")} />
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="space-y-4 lg:col-span-1">
          <div className="card card-pad space-y-5">
            <div className="flex flex-wrap gap-2">{PRESETS.map(([n, r, q]) => <button key={n} onClick={() => { setRise(r); setRate(q); setHour(48); }} className={`chip border ${rise === r ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600"}`}>{t(n)}</button>)}</div>
            <label className="block text-sm font-semibold text-slate-700">{t("River rise above normal")}: <span className="text-sky-700">{rise.toFixed(1)} m</span>
              <input type="range" min={0} max={12} step={0.5} value={rise} onChange={(e) => setRise(+e.target.value)} className="rng mt-2" style={{ background: "linear-gradient(90deg,#bae6fd,#0ea5e9)" }} aria-label={t("River rise")} /></label>
            <label className="block text-sm font-semibold text-slate-700">{t("How fast the river climbs")}: <span className="text-sky-700">{rate.toFixed(2)} m/h</span>
              <input type="range" min={0.1} max={1.5} step={0.05} value={rate} onChange={(e) => setRate(+e.target.value)} className="rng mt-2" style={{ background: "linear-gradient(90deg,#bae6fd,#0ea5e9)" }} aria-label={t("Rise rate")} /></label>
            <div>
              <p className="text-sm font-semibold text-slate-700">{t("Time since the river started rising")}: <span className="text-sky-700">{hour} h</span></p>
              <div className="mt-2 flex items-center gap-3">
                <button onClick={() => { if (hour >= 48) setHour(0); setPlaying(!playing); }} className="btn-primary px-3 py-2" aria-label={playing ? "Pause" : "Play"}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>
                <input type="range" min={0} max={48} step={0.5} value={hour} onChange={(e) => { setHour(+e.target.value); setPlaying(false); }} className="rng" style={{ background: "linear-gradient(90deg,#e2e8f0,#2563eb)" }} aria-label={t("Time")} />
              </div>
            </div>
          </div>
          {sim && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <Stat label={t("Flooded area")} value={`${sim.flooded_km2} km²`} sub={`${Math.round((sim.flooded_cells / (sim.n * sim.n)) * 100)}% ${t("of the district")}`} icon={<Waves className="h-5 w-5 text-sky-500" />} />
              <Stat label={t("Deepest water")} value={`${sim.max_depth_m} m`} />
            </div>
          )}
          <div className="card card-pad text-sm">
            <p className="font-semibold text-slate-800">{t("Selected place")}</p>
            {!impact && <p className="muted mt-1">{t("Click anywhere on the map.")}</p>}
            {impact?.outside && <p className="muted mt-1">{t("Outside the pilot district.")}</p>}
            {impact && !impact.outside && (impact.arrival >= 0
              ? <p className="mt-1 text-rose-700"><b>{t("Water arrives in")} {impact.arrival.toFixed(1)} h</b>, {t("depth")} {impact.depth.toFixed(1)} m. {t("Ground height")} {impact.elev?.toFixed(1)} m.</p>
              : <p className="mt-1 text-emerald-700"><b>{t("Stays dry")}</b> {t("in this scenario")}. {t("Ground height")} {impact.elev?.toFixed(1)} m.</p>)}
          </div>
        </div>
        <div className="lg:col-span-3">
          <MapView center={[terrain.pilot.lat, terrain.pilot.lon]} zoom={12} height={600} overlays={overlay} markers={shelters} onClick={(a, b) => setPin([a, b])} pin={pin}
            rects={[{ bounds: leafletBounds(terrain.bounds), color: "#475569", fill: 0 }]} />
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-green-600" /> {t("Shelter stays dry")}</span>
            <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-red-600" /> {t("Shelter floods")}</span>
            <span className="flex items-center gap-1.5"><i className="h-3 w-6 rounded bg-gradient-to-r from-sky-300 to-blue-800" /> {t("shallow to deep water")}</span>
          </div>
          <p className="muted mt-2">{t("Terrain")}: {terrain.dem_source}. {t("A simplified model for planning and demonstration; it does not replace official NDMA/PMD flood forecasts.")}</p>
        </div>
      </div>
    </div>
  );
}
