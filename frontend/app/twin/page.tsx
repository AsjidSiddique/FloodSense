"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, CheckCircle2, Loader2, MapPin, Route, Star, Waves } from "lucide-react";
import { API } from "@/lib/api";
import { getToken, opsApi, useOps } from "@/lib/auth/ops";
import { dropCache } from "@/lib/api/cache";
import { useT } from "@/lib/i18n";
import { SimGrid, cellOf, leafletBounds, renderWater } from "@/lib/api/grid";
import MapView from "@/components/map/MapView";
import PlaceSearch from "@/components/map/PlaceSearch";
import { ErrorBox, LevelChip, PageHead, Spinner, Stat } from "@/components/ui";

type Shelter = { id: string; name: string; lat: number; lon: number; distance_km: number; free: number; condition: string | null; in_area: boolean; checked?: boolean; floods: boolean; arrival_h: number | null };
type Overview = SimGrid & {
  elevation: number[];
  area: { id: string; name: string; lat: number; lon: number; custom: boolean; size_km: number; elev_min: number; elev_max: number };
  risk: { probability: number; level: string; color: string; estimated_from: string | null; rise_m: number };
  shelters: Shelter[];
};
type Early = { name: string; risk: Overview["risk"]; shelters: Shelter[] };
type Area = { lat: number; lon: number; name: string } | null;

export default function TwinPage() {
  const { t } = useT();
  const { actor, refresh } = useOps();
  const [area, setArea] = useState<Area>(null);                      // null = the built-in Sukkur demo
  const [river, setRiver] = useState<[number, number] | null>(null);
  const [pickArea, setPickArea] = useState(false);
  const [pickRiver, setPickRiver] = useState(false);
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const q = (area ? `area_lat=${area.lat}&area_lon=${area.lon}&name=${encodeURIComponent(area.name)}` : "") + (area && river ? `&river_lat=${river[0]}&river_lon=${river[1]}` : "");
  const [early, setEarly] = useState<Early | null>(null);        // the risk level and shelters arrive first, before the terrain is ready
  const [stage, setStage] = useState<{ step: number; text: string } | null>(null);
  const done = useRef(new Map<string, Overview>());               // places already opened in this visit appear instantly

  useEffect(() => {
    const hit = done.current.get(q);
    setSaved(null); setErr(null);
    if (hit) { setData(hit); setEarly(null); setStage(null); setLoading(false); return; }
    const ctl = new AbortController();
    setLoading(true); setEarly(null); setStage({ step: 1, text: "Starting" });
    (async () => {
      try {
        const tk = getToken();
        const r = await fetch(`${API}/api/twin/stream?${q.replace(/^&/, "")}`, { headers: tk ? { Authorization: `Bearer ${tk}` } : {}, signal: ctl.signal, cache: "no-store" });
        if (!r.ok || !r.body) throw new Error(r.status === 404 ? "The server has not been updated yet. Redeploy Railway from the new zip." : "Could not load this place. Try again.");
        const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = "";
        for (;;) {
          const { done: end, value } = await rd.read();
          if (end) break;
          buf += dec.decode(value, { stream: true });
          let i: number;
          while ((i = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
            if (!line) continue;
            const ev = JSON.parse(line);
            if (ev.type === "stage") setStage({ step: ev.step, text: ev.text });
            else if (ev.type === "risk") setEarly({ name: ev.name, risk: ev.risk, shelters: ev.shelters });
            else if (ev.type === "result") { done.current.set(q, ev.data); setData(ev.data); setEarly(null); setStage(null); setLoading(false); }
            else if (ev.type === "error") throw new Error(ev.message);
          }
        }
      } catch (e: any) { if (e.name !== "AbortError") { setErr(e.message); setLoading(false); setStage(null); } }
    })();
    return () => ctl.abort();
  }, [q, retry]);

  const choose = (a: Area) => { setArea(a); setRiver(null); setPin(null); setPickArea(false); setPickRiver(false); };
  const overlay = useMemo(() => (data ? [{ url: renderWater(data, 48), bounds: leafletBounds(data.bounds), opacity: 0.85 }] : []), [data]);
  const spot = useMemo(() => {
    if (!data || !pin) return null;
    const c = cellOf(data.bounds, data.n, pin[0], pin[1]);
    if (!c) return { outside: true as const };
    const i = c[0] * data.n + c[1];
    return { outside: false as const, arrival: data.arrival_h[i], depth: data.depth[i], elev: data.elevation[i] };
  }, [data, pin]);

  const saveCity = async () => {
    if (!data) return;
    try {
      await opsApi("/api/my/cities", { method: "POST", json: { name: data.area.name, province: "", lat: data.area.lat, lon: data.area.lon } });
      dropCache("/api/cities"); dropCache("rank:"); refresh();
      setSaved(`${data.area.name} ${t("saved as your city. It will open automatically next time.")}`);
    } catch (e: any) { setErr(e.message); }
  };

  if (!data && !early && loading) return <Spinner label={t("Loading terrain")} />;
  const riskNow = early?.risk ?? data?.risk;
  const sheltersNow = early?.shelters ?? data?.shelters ?? [];
  const nameNow = early?.name ?? data?.area.name;
  const shelterMarks = (data?.shelters ?? []).map((s) => ({
    lat: s.lat, lon: s.lon, color: s.in_area ? (s.floods ? "#dc2626" : "#16a34a") : "#64748b", ring: s.in_area && s.floods, radius: 15,
    label: `${s.name} · ${s.distance_km} km${s.in_area ? (s.floods ? ` · ${t("floods in")} ${s.arrival_h} h` : ` · ${t("stays dry")}`) : ""}`,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Flood digital twin")} subtitle={t("Choose any place in Pakistan. The twin reads its ground height, takes its flood-risk level, and shows which land and which shelters would go under water.")} />
      {err && <div className="mb-4"><ErrorBox message={err} /><div className="mt-2 flex gap-2"><button className="btn-ghost" onClick={() => setRetry((n) => n + 1)}>{t("Try again")}</button><button className="btn-ghost" onClick={() => choose(null)}>{t("Use the Sukkur demo")}</button></div></div>}

      <div className="card card-pad mb-6 flex flex-wrap items-center gap-3">
        <div className="min-w-[16rem] flex-1"><PlaceSearch onPick={(p) => choose({ lat: p.lat, lon: p.lon, name: p.name })} placeholder={t("Search a city, town or village in Pakistan...")} /></div>
        <button onClick={() => { setPickArea((v) => !v); setPickRiver(false); }} className={`chip border ${pickArea ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 text-slate-600"}`}><MapPin className="h-3.5 w-3.5" /> {pickArea ? t("Zoom out, then click any place") : t("Pick on map")}</button>
        <button onClick={() => choose(null)} className={`chip border ${!area ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 text-slate-600"}`}>{t("Sukkur demo")}</button>
        {data && <p className="w-full text-xs text-slate-500"><MapPin className="me-1 inline h-3.5 w-3.5" />{data.area.name} · {data.area.size_km} × {data.area.size_km} km · {t("ground")} {data.area.elev_min}–{data.area.elev_max} m{loading ? ` · ${t("loading terrain...")}` : ""}</p>}
      </div>

      {loading && stage && (
        <div className="card card-pad mb-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Loader2 className="h-4 w-4 animate-spin text-sky-600" /> {nameNow ? `${nameNow}: ` : ""}{t(stage.text)}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500 transition-all duration-700" style={{ width: `${Math.min(95, stage.step * 30)}%` }} /></div>
          <p className="mt-1.5 text-xs text-slate-400">{t("Step")} {Math.min(3, stage.step)} / 3</p>
        </div>
      )}

      {(data || early) && riskNow && (
        <div className={`grid gap-6 lg:grid-cols-4 transition-opacity ${loading && data ? "opacity-60" : "opacity-100"}`}>
          <div className="space-y-4 lg:col-span-1">
            <div className="card card-pad">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Flood risk level")}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-3xl font-extrabold tabular-nums" style={{ color: riskNow.color }}>{(riskNow.probability * 100).toFixed(0)}%</span>
                <LevelChip level={riskNow.level} color={riskNow.color} />
              </div>
              <p className="muted mt-2">{t("The twin tests a flood that matches this level: the river rises")} <b>{riskNow.rise_m} m</b>.{riskNow.estimated_from ? ` ${t("Risk scores are estimated from")} ${riskNow.estimated_from}.` : ""}</p>
            </div>
            {data && <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <Stat label={t("Flooded area")} value={`${data.flooded_km2} km²`} sub={`${Math.round((data.flooded_cells / (data.n * data.n)) * 100)}% ${t("of the area")}`} icon={<Waves className="h-5 w-5 text-sky-500" />} />
              <Stat label={t("Deepest water")} value={`${data.max_depth_m} m`} />
            </div>}
            <div className="card card-pad text-sm">
              <p className="font-semibold text-slate-800">{t("Selected spot")}</p>
              {!spot && <p className="muted mt-1">{t("Click anywhere on the map.")}</p>}
              {spot?.outside && <p className="muted mt-1">{t("Outside the mapped area.")}</p>}
              {spot && !spot.outside && (spot.arrival >= 0
                ? <p className="mt-1 text-rose-700"><b>{t("Water arrives in")} {spot.arrival.toFixed(1)} h</b>, {t("depth")} {spot.depth.toFixed(1)} m. {t("Ground height")} {spot.elev.toFixed(1)} m.</p>
                : <p className="mt-1 text-emerald-700"><b>{t("Stays dry")}</b>. {t("Ground height")} {spot.elev.toFixed(1)} m.</p>)}
            </div>
            <div className="card card-pad space-y-2">
              {actor
                ? <button onClick={saveCity} className="btn-ghost w-full justify-center"><Star className="h-4 w-4" /> {t("Save as my city")}</button>
                : <Link href="/login?next=/twin" className="btn-ghost w-full justify-center"><Star className="h-4 w-4" /> {t("Sign in to save as my city")}</Link>}
              {saved && <p className="flex items-start gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />{saved}</p>}
              <Link href="/evacuate" className="btn-primary w-full justify-center"><Route className="h-4 w-4" /> {t("Make my evacuation plan")}</Link>
              <Link href="/shelters" className="btn-ghost w-full justify-center"><Building2 className="h-4 w-4" /> {t("Open Shelters")}</Link>
              <button onClick={() => { setPickRiver((v) => !v); setPickArea(false); }} className={`w-full text-center text-xs underline ${pickRiver ? "text-sky-700" : "text-slate-500"}`}>{pickRiver ? t("Click the river on the map") : t("Wrong river? Choose it on the map")}</button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-3">
            {data ? (<>
            <MapView key={data.area.id + String(river)} center={[data.area.lat, data.area.lon]} zoom={12} height={520} overlays={overlay} markers={shelterMarks} pin={pickRiver || pickArea ? null : pin}
              onClick={(a, b) => { if (pickArea) { choose({ lat: a, lon: b, name: `Area near ${a.toFixed(2)}, ${b.toFixed(2)}` }); return; } if (pickRiver) { setRiver([a, b]); setPickRiver(false); return; } setPin([a, b]); }}
              rects={[{ bounds: leafletBounds(data.bounds), color: "#475569", fill: 0 }]} />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-green-600" /> {t("Shelter stays dry")}</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-red-600" /> {t("Shelter floods")}</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-slate-500" /> {t("Outside the mapped area")}</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-6 rounded bg-gradient-to-r from-sky-300 to-blue-800" /> {t("shallow to deep water")}</span>
            </div>
            </>) : <div className="card card-pad grid h-64 place-items-center text-sm text-slate-500"><span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin text-sky-600" /> {t("Preparing the map...")}</span></div>}

            <div className="card card-pad">
              <h2 className="h-section">{t("Nearest shelters")}</h2>
              {sheltersNow.length === 0
                ? <p className="muted mt-2">{t("No shelter is registered within 80 km of this place yet. Officers and admins can add shelters on the Shelters tab.")}</p>
                : <ul className="mt-3 divide-y divide-slate-100">
                  {sheltersNow.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div className="min-w-0"><p className="truncate font-semibold text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{s.distance_km} km · {s.free} {t("places free")}</p></div>
                      <div className="flex items-center gap-2">
                        <span className={`chip ${!s.checked ? "bg-slate-100 text-slate-500" : !s.in_area ? "bg-slate-100 text-slate-600" : s.floods ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>{!s.checked ? t("Checking flood...") : !s.in_area ? t("Outside map") : s.floods ? `${t("Floods in")} ${s.arrival_h} h` : t("Safe")}</span>
                        <Link href="/shelters" className="btn-ghost px-3 py-1.5 text-xs">{t("Go to Shelters")}</Link>
                      </div>
                    </li>
                  ))}
                </ul>}
            </div>
            <p className="muted">{t("Terrain")}: {data?.dem_source}. {t("A simplified model for planning and demonstration; it does not replace official NDMA/PMD flood forecasts.")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
