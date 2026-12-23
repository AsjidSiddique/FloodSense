"use client";
import { useT } from "@/lib/i18n";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useOps } from "@/lib/auth/ops";
import { getAlertCity } from "@/lib/alerts/device";
import { AlertOctagon, CheckCircle2, Lightbulb, MapPin, MessageCircle, Printer, RotateCcw, Save, Share2, ShieldAlert, Wand2 } from "lucide-react";
import { api, City, Meta, Place, PredictResult, pct } from "@/lib/api";
import { getCities } from "@/lib/api/cities";
import { getSupabaseData } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import { ErrorBox, LevelChip, PageHead, Spinner } from "@/components/ui";
import Slider from "@/components/ui/Slider";
import Gauge from "@/components/ui/Gauge";
import DriverBars from "@/components/ui/DriverBars";
import PlaceSearch from "@/components/map/PlaceSearch";
import ConditionsCard from "@/components/features/ConditionsCard";
import WeekForecast, { Week } from "@/components/features/WeekForecast";
import YearOverview from "@/components/features/YearOverview";
import { buildPayload, createShareLink, openPrintReport, whatsappUrl } from "@/lib/api/report";

const CUSTOM = "custom";

function PredictInner() {
  const { t } = useT();
  const search = useSearchParams();
  const { actor: me } = useOps();
  const mine = me?.city_id || getAlertCity() || undefined;
  const [meta, setMeta] = useState<Meta | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [cityId, setCityId] = useState<string>(CUSTOM);
  const [values, setValues] = useState<Record<string, number>>({});
  const [base, setBase] = useState<Record<string, number>>({});
  const [level, setLevel] = useState("Medium");
  const [result, setResult] = useState<PredictResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [customName, setCustomName] = useState<string | null>(null);
  const [place, setPlace] = useState<(Place & { estimated_from: string | null }) | null>(null);      // a searched place that is not in the list
  const seq = useRef(0);
  const { user } = useAuth();

  const city = useMemo(() => cities.find((c) => c.id === cityId) ?? null, [cities, cityId]);
  const cityName = city?.name ?? place?.name ?? customName ?? "Custom input";

  // initial load
  useEffect(() => {
    Promise.all([api<Meta>("/api/meta"), getCities()])
      .then(([m, c]) => {
        setMeta(m);
        setCities(c);
        let pick: City | undefined = c.find((x) => x.id === search.get("city")) ?? c.find((x) => x.id === mine) ?? c[0];   // ?city= wins, then the user's saved city
        // loaded from History?
        try {
          const raw = localStorage.getItem("floodsense:load");
          if (raw) {
            localStorage.removeItem("floodsense:load");
            const h = JSON.parse(raw);
            const hc = c.find((x) => x.id === h.city_id);
            setCityId(hc ? hc.id : CUSTOM);
            setCustomName(hc ? null : h.city);
            setBase(hc ? hc.factors : h.factors);
            setValues(h.factors);
            setLevel(h.monsoon_level);
            return;
          }
        } catch {}
        if (pick) {
          setCityId(pick.id);
          setBase(pick.factors);
          setValues(pick.factors);
          setLevel(pick.monsoon_level);
        }
      })
      .catch((e) => setErr(e.message));
  }, [search, mine]);

  // live prediction (not saved) whenever inputs change
  useEffect(() => {
    if (!meta || Object.keys(values).length === 0) return;
    const id = ++seq.current;
    setBusy(true);
    const t = setTimeout(() => {
      api<PredictResult>("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factors: values, monsoon_level: level, save: false }),
      })
        .then((r) => id === seq.current && (setResult(r), setErr(null)))
        .catch((e) => id === seq.current && setErr(e.message))
        .finally(() => id === seq.current && setBusy(false));
    }, 250);
    return () => clearTimeout(t);
  }, [values, level, meta]);

  /** Any town in Pakistan: the server estimates its factor scores from the nearest listed city; the sliders start from those. */
  const pickPlace = async (p: Place) => {
    setSaved(false); setErr(null);
    try {
      const w = await api<Week>("/api/week", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lat: p.lat, lon: p.lon, name: p.name }) });
      setPlace({ ...p, estimated_from: w.estimated_from }); setCityId(CUSTOM); setCustomName(null);
      setBase(w.factors); setValues(w.factors); setLevel(w.monsoon_level);
    } catch (e: any) { setErr(e.message); }
  };

  const chooseCity = (id: string) => {
    setSaved(false);
    setCityId(id);
    if (id === CUSTOM) { setCustomName(null); return; }
    setPlace(null);
    const c = cities.find((x) => x.id === id);
    if (c) { setBase(c.factors); setValues(c.factors); setLevel(c.monsoon_level); }
  };

  const setAll = (n: number) => {
    setSaved(false);
    setValues(Object.fromEntries(meta!.factors.map((f) => [f.key, n])));
  };

  const reset = () => {
    setSaved(false);
    if (city) { setValues(city.factors); setLevel(city.monsoon_level); }
    else setAll(5);
  };

  const randomize = () => {
    setSaved(false);
    setValues(Object.fromEntries(meta!.factors.map((f) => [f.key, Math.floor(Math.random() * 11)])));
  };

  const save = useCallback(async () => {
    if (!user) { window.location.href = "/login?next=/predict"; return; }
    try {
      const sb = getSupabaseData();
      if (sb && user && result) {
        const { error } = await sb.from("predictions").insert({
          user_id: user.id, city_id: city?.id ?? null, city_label: cityName, factors: values, monsoon_level: level,
          probability: result.probability, risk_level: result.level, high_risk: result.high_risk, source: "web",
        });
        if (error) throw new Error(error.message);
      } else {
        await api<PredictResult>("/api/predict", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ factors: values, monsoon_level: level, save: true, city_id: city?.id ?? null, city_name: cityName }),
        });
      }
      setSaved(true);
    } catch (e: any) { setErr(e.message); }
  }, [values, level, city, cityName, user, result]);

  const [shareLink, setShareLink] = useState<string | null>(null);
  const payload = useMemo(() => (result && meta ? buildPayload({ city: cityName, province: city?.province, result, values, level, labels: Object.fromEntries(meta.factors.map((f) => [f.key, f.label])) }) : null), [result, meta, cityName, city, values, level]);
  const doShare = async () => {
    if (!payload) return;
    try { const u = await createShareLink(payload); if (u) { setShareLink(u); try { await navigator.clipboard.writeText(u); } catch {} } else setShareLink(""); } catch (e: any) { setErr(e.message); }
  };

  if (err && !meta) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} hint="Start the backend:  cd backend  then  uvicorn main:app --reload --port 8000" /></div>;
  if (!meta) return <Spinner label={t("Loading model")} />;

  const groups = Array.from(new Set(meta.factors.map((f) => f.group)));
  const editedCount = meta.factors.filter((f) => base[f.key] !== undefined && base[f.key] !== values[f.key]).length;
  const provinces = Array.from(new Set(cities.map((c) => c.province)));

  const loc = city ?? place;                                          // where the live data is taken from
  const weekPlace = city ? { city_id: city.id } : place ? { lat: place.lat, lon: place.lon, name: place.name } : null;
  const Step = ({ n, title, hint }: { n: number; title: string; hint?: string }) => (
    <div className="mb-3 flex items-center gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-500 text-sm font-bold text-white">{n}</span><div><h2 className="text-lg font-bold text-slate-900">{title}</h2>{hint && <p className="text-xs text-slate-500">{hint}</p>}</div></div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead
        title={t("Flood risk forecast")}
        subtitle={t("Choose or search any place in Pakistan: flood risk now, live weather and the 7-day prediction. Then adjust the factors to see what changes.")}
      />
      {err && <div className="mb-4"><ErrorBox message={err} /></div>}

      {/* 1. place */}
      <section className="mb-6">
        <Step n={1} title={t("Choose the place")} hint={t("Pick a listed city, or search any town or village.")} />
        <div className="card card-pad relative z-30">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Listed cities")}</label>
              <select className="field" value={cityId} onChange={(e) => chooseCity(e.target.value)}>
                <option value={CUSTOM}>{place ? `${place.name} (${t("searched place")})` : t("Custom input")}</option>
                {provinces.map((p) => (
                  <optgroup key={p} label={p}>
                    {cities.filter((c) => c.province === p).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Or search any place")}</label>
              <PlaceSearch onPick={pickPlace} placeholder={t("Search a city, town or village in Pakistan...")} />
            </div>
          </div>
          {place && !city && <p className="mt-3 text-xs text-sky-800"><MapPin className="me-1 inline h-3.5 w-3.5" />{place.name}{place.province ? `, ${place.province}` : ""} · {place.lat.toFixed(3)}, {place.lon.toFixed(3)} · {t("factor scores estimated from")} {place.estimated_from}</p>}
        </div>
      </section>

      {/* 2. result now */}
      <section className="mb-6">
        <Step n={2} title={t("Flood risk now")} hint={t("The risk model on this place's 20 factor scores.")} />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="card overflow-hidden">
              <div className="h-1.5 w-full transition-colors duration-500" style={{ background: result?.color ?? "#e2e8f0" }} />
              <div className="card-pad">
                <div className="mb-1 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Predicted flood probability")}</p>
                    <p className="text-sm font-semibold text-slate-800">{cityName}</p>
                  </div>
                  {result && <LevelChip level={result.level} color={result.color} />}
                </div>
                {result ? (
                  <div className={`transition-opacity ${busy ? "opacity-70" : "opacity-100"}`}>
                    <Gauge probability={result.probability} color={result.color} level={result.level} />
                    <div className={`mt-3 flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm ${result.high_risk ? "bg-orange-50 text-orange-800" : "bg-emerald-50 text-emerald-800"}`}>
                      {result.high_risk ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
                      <p>
                        {result.high_risk
                          ? <>{t("Above the")} <b>{pct(result.threshold, 0)}</b> {t("high-risk threshold. Flag this area for officer review.")}</>
                          : <>{t("Below the")} <b>{pct(result.threshold, 0)}</b> {t("high-risk threshold. Keep monitoring.")}</>}
                      </p>
                    </div>
                    <button onClick={save} disabled={saved} className="btn-primary mt-4 w-full">
                      {saved ? <><CheckCircle2 className="h-4 w-4" /> {t("Saved to history")}</> : <><Save className="h-4 w-4" /> {user ? "Save to my history" : "Save to history"}</>}
                    </button>
                    {payload && (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <button onClick={doShare} className="btn-ghost px-2 text-xs"><Share2 className="h-4 w-4" /> {t("Share")}</button>
                        <a href={whatsappUrl(payload, shareLink || undefined)} target="_blank" rel="noreferrer" className="btn-ghost px-2 text-xs"><MessageCircle className="h-4 w-4" /> {t("WhatsApp")}</a>
                        <button onClick={() => openPrintReport(payload)} className="btn-ghost px-2 text-xs"><Printer className="h-4 w-4" /> {t("Print")}</button>
                      </div>
                    )}
                    {shareLink !== null && <p className="mt-2 break-all rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">{shareLink || "Sign in to create a public link. WhatsApp and Print work without an account."}</p>}
                  </div>
                ) : <Spinner label={t("Predicting")} />}
              </div>
            </div>

          </div>
          <div className="space-y-6 lg:col-span-7">
            {result && (
              <>
                <div className="card card-pad">
                  <h3 className="h-section">{t("What is driving this")}</h3>
                  <p className="muted mb-3">{t("Effect of each factor versus the training average, in percentage points (pp).")}</p>
                  <DriverBars drivers={result.drivers} />
                </div>
                {result.advice.length > 0 && (
                  <div className="card card-pad">
                    <h3 className="flex items-center gap-2 font-semibold text-slate-900"><Lightbulb className="h-4 w-4 text-amber-500" /> {t("Fix these first")}</h3>
                    <ul className="mt-3 space-y-3">
                      {result.advice.map((a) => (
                        <li key={a.factor} className="rounded-xl border border-amber-100 bg-amber-50/50 px-3.5 py-3">
                          <p className="text-sm font-semibold text-slate-800">{a.factor}</p>
                          <p className="mt-0.5 text-[13px] text-slate-600">{a.tip}</p>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400"><AlertOctagon className="h-3 w-3" /> {t("Suggestions are fixed rules, not model output.")}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* 3. weather and air */}
      <section className="mb-6">
        <Step n={3} title={t("Weather and air now")} hint={t("Temperature, rain, fog, wind, UV and air quality (AQI) from Open-Meteo.")} />
        {loc ? <ConditionsCard lat={loc.lat} lon={loc.lon} name={loc.name} /> : <div className="card card-pad"><p className="muted py-8 text-center">{t("Choose or search a place to see its weather and air quality.")}</p></div>}
      </section>

      {/* 4. week */}
      <section className="mb-6">
        <Step n={4} title={t("Weekly prediction")} hint={t("Next 7 days with Open-Meteo rain and river forecast.")} />
        {weekPlace ? <><WeekForecast place={weekPlace} factors={values} level={level} /><YearOverview place={weekPlace} /></> : <div className="card card-pad"><p className="muted py-8 text-center">{t("Choose or search a place to see its weekly prediction.")}</p></div>}
      </section>


      {/* 4. what-if inputs */}
      <section>
        <Step n={5} title={t("What if? Adjust the factors")} hint={t("0 = no problem, 10 = severe. The result and the weekly prediction above update live.")} />
        <div className="card card-pad mb-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="w-full sm:w-80">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Monsoon level")}</label>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                {meta.monsoon_levels.map((l) => (
                  <button key={l} onClick={() => { setLevel(l); setSaved(false); }}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${level === l ? "bg-white text-sky-700 shadow" : "text-slate-500 hover:text-slate-800"}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-400">{t("Quick set:")}</span>
              {[["Calm", 2], ["Average", 5], ["Severe", 8]].map(([n, v]) => (
                <button key={n} onClick={() => setAll(v as number)} className="rounded-full border border-slate-200 px-3 py-1 font-medium text-slate-600 transition hover:border-sky-300 hover:bg-sky-50">{n} ({v})</button>
              ))}
              <button onClick={reset} className="btn-ghost !px-3 !py-1.5 text-xs"><RotateCcw className="h-3.5 w-3.5" /> {t("Reset")}</button>
              <button onClick={randomize} className="btn-ghost !px-3 !py-1.5 text-xs"><Wand2 className="h-3.5 w-3.5" /> {t("Random")}</button>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">{editedCount ? `${editedCount} ${t("changed from the place's own scores")}` : t("Showing the place's own factor scores (illustrative).")}</p>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
        {groups.map((g) => (
          <div key={g} className="card card-pad">
            <h2 className="h-section mb-3">{g}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {meta.factors.filter((f) => f.group === g).map((f) => (
                <Slider
                  key={f.key}
                  label={f.label}
                  hint={f.hint}
                  value={values[f.key] ?? 0}
                  edited={base[f.key] !== undefined && base[f.key] !== values[f.key]}
                  onChange={(v) => { setValues((s) => ({ ...s, [f.key]: v })); setSaved(false); }}
                />
              ))}
            </div>
          </div>
        ))}
        </div>
      </section>
    </div>
  );
}

export default function PredictPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <PredictInner />
    </Suspense>
  );
}
