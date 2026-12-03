"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bell, Check, HeartPulse, MapPin, MessageCircle, Printer, Share2, SlidersHorizontal, Star, Wand2 } from "lucide-react";
import { api, City, Meta, PredictResult, pct } from "@/lib/api";
import { getCities } from "@/lib/api/cities";
import { getSupabaseData } from "@/lib/supabase/client";
import { buildPayload, createShareLink, openPrintReport, whatsappUrl } from "@/lib/api/report";
import { useWatchlist } from "@/lib/auth/useWatchlist";
import { ErrorBox, LevelChip, Spinner } from "@/components/ui";
import Gauge from "@/components/ui/Gauge";
import DriverBars from "@/components/ui/DriverBars";
import LiveCard from "@/components/features/LiveCard";
import Forecast7 from "@/components/features/Forecast7";
import { scoreColor } from "@/components/ui/Slider";

export default function CityPage() {
  const { t } = useT();
  const { id } = useParams<{ id: string }>();
  const [city, setCity] = useState<City | null | undefined>(undefined);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [res, setRes] = useState<PredictResult | null>(null);
  const [hist, setHist] = useState<{ t: string; p: number }[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const watch = useWatchlist();

  useEffect(() => {
    Promise.all([getCities(), api<Meta>("/api/meta")]).then(([cs, m]) => { setMeta(m); setCity(cs.find((c) => c.id === id) ?? null); }).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(() => {
    if (!city) return;
    api<PredictResult>("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ factors: city.factors, monsoon_level: city.monsoon_level, save: false }) }).then(setRes).catch((e) => setErr(e.message));
    const sb = getSupabaseData();
    if (sb) sb.from("city_snapshots").select("probability,created_at").eq("city_id", city.id).order("created_at", { ascending: false }).limit(30)
      .then(({ data }) => setHist((data ?? []).reverse().map((s: any) => ({ t: new Date(s.created_at).toLocaleDateString([], { month: "short", day: "numeric" }), p: +(s.probability * 100).toFixed(2) }))));
  }, [city]);

  const labels = useMemo(() => Object.fromEntries((meta?.factors ?? []).map((f) => [f.key, f.label])), [meta]);
  const payload = useMemo(() => (city && res ? buildPayload({ city: city.name, province: city.province, result: res, values: city.factors, level: city.monsoon_level, labels }) : null), [city, res, labels]);

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (city === undefined || !meta) return <Spinner />;
  if (city === null) return <div className="mx-auto max-w-lg px-4 py-16 text-center"><h2 className="text-xl font-bold text-slate-900">{t("City not found")}</h2><Link href="/" className="btn-primary mt-5">{t("Back to dashboard")}</Link></div>;

  const share = async () => {
    if (!payload) return;
    try { const u = await createShareLink(payload); if (u) { setLink(u); try { await navigator.clipboard.writeText(u); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch {} } else setLink(""); } catch (e: any) { setErr(e.message); }
  };
  const grouped = Array.from(new Set(meta.factors.map((f) => f.group)));

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm text-slate-500"><MapPin className="h-4 w-4" /> {city.province} · {city.lat.toFixed(2)}, {city.lon.toFixed(2)}</p>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-3xl font-extrabold tracking-tight text-slate-900">{city.name}{res && <LevelChip level={res.level} color={res.color} />}</h1>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <button onClick={() => watch.toggle(city.id)} className="btn-ghost"><Star className={`h-4 w-4 ${watch.has(city.id) ? "fill-amber-400 text-amber-400" : ""}`} /> {watch.has(city.id) ? "Watching" : "Watch"}</button>
          <Link href="/alerts" className="btn-ghost"><Bell className="h-4 w-4" /> {t("Set alert")}</Link>
          <Link href={`/predict?city=${city.id}`} className="btn-primary"><SlidersHorizontal className="h-4 w-4" /> {t("Predict")}</Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="card card-pad">
            {res ? <Gauge probability={res.probability} color={res.color} level={res.level} /> : <Spinner label={t("Scoring")} />}
            <div className="no-print mt-4 flex flex-wrap gap-2">
              <button onClick={share} className="btn-ghost"><Share2 className="h-4 w-4" /> {t("Share link")}</button>
              {payload && <a href={whatsappUrl(payload, link || undefined)} target="_blank" rel="noreferrer" className="btn-ghost"><MessageCircle className="h-4 w-4" /> {t("WhatsApp")}</a>}
              {payload && <button onClick={() => openPrintReport(payload)} className="btn-ghost"><Printer className="h-4 w-4" /> {t("Print report")}</button>}
            </div>
            {link !== null && <p className="mt-3 break-all rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">{link ? <>{copied && <Check className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />}{link}</> : "Sign in to create a public share link. WhatsApp and Print work without an account."}</p>}
          </div>
          <Link href={`/prepare?level=${res?.level ?? "Moderate"}`} className="card card-pad flex items-center gap-3 transition hover:shadow-glow"><span className="grid h-11 w-11 place-items-center rounded-xl bg-rose-100 text-rose-600"><HeartPulse className="h-5 w-5" /></span><span><b className="block text-slate-900">{t("What should people do?")}</b><span className="text-sm text-slate-500">Preparedness steps for {res?.level ?? "this"} risk</span></span></Link>
          <LiveCard lat={city.lat} lon={city.lon} cityName={city.name} />
          <Forecast7 cityId={city.id} />
        </div>
        <div className="space-y-6 lg:col-span-7">
          <div className="card card-pad">
            <h2 className="h-section">{t("Risk history")}</h2>
            {hist.length > 1 ? (
              <div className="mt-2 h-48"><ResponsiveContainer width="100%" height="100%"><LineChart data={hist} margin={{ left: -15, right: 10 }}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="t" tick={{ fontSize: 10 }} /><YAxis domain={[25, 75]} tick={{ fontSize: 10 }} unit="%" /><Tooltip formatter={(v: any) => `${v}%`} /><Line dataKey="p" stroke="#0ea5e9" strokeWidth={3} dot /></LineChart></ResponsiveContainer></div>
            ) : <p className="muted mt-1">{t("History appears here once this area has more than one saved snapshot (needs the Supabase database).")}</p>}
          </div>
          {res && <div className="card card-pad"><h2 className="h-section">{t("Main drivers")}</h2><p className="muted mb-3">{t("Effect versus the training average (percentage points).")}</p><DriverBars drivers={res.drivers} /></div>}
          <div className="card card-pad">
            <h2 className="h-section mb-3">{t("Factor scores")}</h2>
            <div className="grid gap-5 md:grid-cols-2">
              {grouped.map((g) => (
                <div key={g}><p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{g}</p>
                  <ul className="space-y-2">{meta.factors.filter((f) => f.group === g).map((f) => (
                    <li key={f.key}><div className="mb-1 flex justify-between text-xs"><span className="text-slate-600">{f.label}</span><b className="tabular-nums" style={{ color: scoreColor(city.factors[f.key]) }}>{city.factors[f.key]}</b></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${city.factors[f.key] * 10}%`, background: scoreColor(city.factors[f.key]) }} /></div></li>
                  ))}</ul></div>
              ))}
            </div>
            <Link href={`/scenario`} className="no-print mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700 hover:underline"><Wand2 className="h-4 w-4" /> {t("Test what-if fixes for this area")}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
