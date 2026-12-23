"use client";
import Link from "next/link";
import { ShelterHomeCard } from "@/components/features/ShelterRequests";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowRight, Bell, Brain, Building2, Camera, CloudRain, Gauge, Home, LifeBuoy, Siren, Waves, FileSpreadsheet, GitCompareArrows, ImageUp, MapPin, Search, SlidersHorizontal, Star, TrendingUp, Wand2,
} from "lucide-react";
import { api, HistoryItem, Meta, onFresh, RankRow, Records, pct } from "@/lib/api";
import { getRank } from "@/lib/api/cities";
import { dropCache } from "@/lib/api/cache";
import { getSupabaseData } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import { CountUp, ErrorBox, LevelChip, Spinner, Stat } from "@/components/ui";
import { useOps } from "@/lib/auth/ops";
import MapView from "@/components/map/MapView";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n";
import { useWatchlist } from "@/lib/auth/useWatchlist";
import MyCity from "@/components/features/MyCity";
import { useAlertCity } from "@/lib/alerts/device";
import ConditionsCard from "@/components/features/ConditionsCard";
import WeekForecast from "@/components/features/WeekForecast";
import YearOverview from "@/components/features/YearOverview";

const LEVEL_COLORS: Record<string, string> = { Low: "#10b981", Moderate: "#f59e0b", High: "#f97316", Severe: "#ef4444" };

export default function Dashboard() {
  const { t } = useT();
  const ops = useOps();
  const alertCity = useAlertCity();
  const router = useRouter();
  const [rows, setRows] = useState<RankRow[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [rec, setRec] = useState<Records | null>(null);
  const [hist, setHist] = useState<HistoryItem[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [prov, setProv] = useState("All");
  const watch = useWatchlist();
  const mine0 = ops.actor?.city_id || alertCity;
  const { user } = useAuth();

  const loadDash = useCallback(() => {
    const sb = getSupabaseData();
    const histP: Promise<HistoryItem[]> = sb && user
      ? Promise.resolve(sb.from("predictions").select("id,created_at,city_id,city_label,monsoon_level,probability,risk_level,factors").order("created_at", { ascending: false }).limit(50))
          .then(({ data }) => (data ?? []).map((h: any) => ({ id: h.id, time: h.created_at, city_id: h.city_id, city: h.city_label, monsoon_level: h.monsoon_level, probability: Number(h.probability), level: h.risk_level, color: ({ Low: "#10b981", Moderate: "#f59e0b", High: "#f97316", Severe: "#ef4444" } as Record<string, string>)[h.risk_level], factors: h.factors })))
      : api<HistoryItem[]>("/api/history");
    Promise.all([getRank(), api<Meta>("/api/meta"), api<Records>("/api/records"), histP])
      .then(([r, m, c, h]) => { setRows(r); setMeta(m); setRec(c); setHist(h); })
      .catch((e) => setErr(e.message));
  }, [user]);
  useEffect(() => { loadDash(); return onFresh(loadDash); }, [loadDash]);
  // a newly chosen place that is not ranked yet: fetch the list again, without reloading the page
  useEffect(() => { if (mine0 && rows && !rows.some((r) => r.id === mine0)) { dropCache("rank:"); dropCache("/api/cities"); loadDash(); } }, [mine0]);   // eslint-disable-line react-hooks/exhaustive-deps

  const dist = useMemo(() => {
    const c: Record<string, number> = { Low: 0, Moderate: 0, High: 0, Severe: 0 };
    rows?.forEach((r) => (c[r.level] += 1));
    return Object.entries(c).map(([name, value]) => ({ name, value }));
  }, [rows]);

  const byProv = useMemo(() => {
    const m: Record<string, number[]> = {};
    rows?.forEach((r) => (m[r.province] = [...(m[r.province] ?? []), r.probability]));
    return Object.entries(m).map(([province, v]) => ({ province, avg: +(v.reduce((a, b) => a + b, 0) / v.length * 100).toFixed(1) })).sort((a, b) => b.avg - a.avg);
  }, [rows]);

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} hint="Start the backend:  cd backend  then  python -m uvicorn main:app --reload --port 8000" /></div>;
  if (!rows || !meta || !rec) return <Spinner label={t("Loading dashboard")} />;

  const provinces = ["All", ...Array.from(new Set(rows.map((r) => r.province)))];
  const shown = rows.filter((r) => (prov === "All" || r.province === prov) && r.name.toLowerCase().includes(q.toLowerCase()));
  const top = rows[0];
  const avg = rows.reduce((a, r) => a + r.probability, 0) / rows.length;
  const watched = rows.filter((r) => watch.has(r.id));
  const s = rec.image_summary;
  const clip = s.kind === "clip_residual_probe";

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* hero */}
      <section className="hero rounded-3xl p-6 text-white shadow-card sm:p-9">
        {[8, 22, 38, 55, 71, 88].map((l, i) => <span key={l} className="bubble" style={{ left: `${l}%`, width: 8 + (i % 3) * 6, height: 8 + (i % 3) * 6, animationDelay: `${i * 1.1}s`, animationDuration: `${6 + (i % 3) * 2}s` }} />)}
        <div className="pointer-events-none absolute -end-16 -top-16 h-72 w-72 rounded-full bg-sky-400/25 blur-3xl" />
        <div className="relative grid items-center gap-7 pb-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <span className="chip bg-white/10 text-sky-100 ring-1 ring-white/20 backdrop-blur"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> {new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{t("See flood risk")} <span className="bg-gradient-to-r from-sky-200 via-cyan-200 to-emerald-200 bg-clip-text text-transparent">{t("before")}</span> {t("the water arrives")}</h2>
            <p className="mt-3 max-w-xl text-sm text-sky-50/90 sm:text-base">{t("Live risk for every area, officer-approved warnings in Urdu and English, a personal evacuation plan and trusted shelters.")}</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link href="/predict" className="btn-primary"><SlidersHorizontal className="h-4 w-4" /> {t("Predict risk")}</Link>
              <Link href="/evacuate" className="btn border border-white/25 bg-white/10 text-white backdrop-blur hover:bg-white/20"><Wand2 className="h-4 w-4" /> {t("Evacuation planner")}</Link>
              <Link href="/shelters" className="btn border border-white/25 bg-white/10 text-white backdrop-blur hover:bg-white/20"><MapPin className="h-4 w-4" /> {t("Shelters")}</Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:col-span-2">
            {([
              ["Highest risk", top.name, <CountUp key="a" value={top.probability * 100} decimals={1} suffix="%" />, top.color],
              ["High-risk areas", `${rows.length}`, <span key="b"><CountUp value={rows.filter((r) => r.high_risk).length} /> / {rows.length}</span>, "#fdba74"],
            ] as [string, string, React.ReactNode, string][]).map(([l, v, sub, c], i) => (
              <div key={l} className="animate-pop rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md" style={{ animationDelay: `${0.25 + i * 0.12}s` }}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-100/80">{t(l)}</p>
                <p className="mt-1 text-2xl font-extrabold" style={{ color: c }}>{sub}</p>
                <p className="truncate text-sm font-semibold text-white/90">{i === 0 ? v : `${t("threshold")} ${pct(meta.threshold, 0)}`}</p>
              </div>
            ))}
          </div>
        </div>
        <svg className="wave-layer animate-wave opacity-30" viewBox="0 0 2400 80" preserveAspectRatio="none" aria-hidden><path fill="#f8fafc" d="M0 40c150 40 300 40 450 0s300-40 450 0 300 40 450 0 300-40 450 0 300 40 450 0 300-40 450 0v40H0z" /></svg>
        <svg className="wave-layer animate-wave-slow" style={{ height: 56 }} viewBox="0 0 2400 80" preserveAspectRatio="none" aria-hidden><path fill="#f8fafc" d="M0 50c200-30 400-30 600 0s400 30 600 0 400-30 600 0 400 30 600 0v30H0z" /></svg>
      </section>
      <div className="mt-6 space-y-4 empty:hidden"><ShelterHomeCard /></div>

      {/* my city: saved to the account, restored on every visit */}
      {(() => {
        const mine = (ops.actor?.city_id || alertCity) ? rows.find((r) => r.id === (ops.actor?.city_id || alertCity)) : null;
        return (
          <section className="card card-pad">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="h-section flex items-center gap-2"><MapPin className="h-5 w-5 text-sky-600" /> {t("My city")}</h2>
                {mine ? (
                  <Link href={`/city/${mine.id}`} className="mt-3 flex items-center gap-4 rounded-2xl border border-slate-100 p-4 hover:border-sky-200 hover:bg-sky-50/50">
                    <span className="text-3xl font-extrabold tabular-nums" style={{ color: mine.color }}>{pct(mine.probability)}</span>
                    <span className="min-w-0"><span className="block truncate font-bold text-slate-900">{mine.name}</span><span className="block text-xs text-slate-500">{mine.province}</span></span>
                    <LevelChip level={mine.level} color={mine.color} />
                  </Link>
                ) : <p className="muted mt-1">{ops.actor ? t("Search your city once. It is saved and opens here every time.") : t("Choose your city once. It is saved on this device and opens here every time. No account needed.")}</p>}
              </div>
              <div className="w-full sm:w-80"><MyCity compact onChange={loadDash} /></div>
            </div>
          </section>
        );
      })()}

      {/* weather, air quality and weekly prediction for my city */}
      {(() => {
        const mine = mine0 ? rows.find((r) => r.id === mine0) : null;
        if (!mine) return null;
        return (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="h-section">{t("Today in")} {mine.name}</h2>
              <Link href={`/predict?city=${mine.id}`} className="btn-primary">{t("Open full prediction")} <ArrowRight className="h-4 w-4" /></Link>
            </div>
            <ConditionsCard lat={mine.lat} lon={mine.lon} name={mine.name} />
            <WeekForecast place={{ city_id: mine.id }} />
            <YearOverview place={{ city_id: mine.id }} />
            <Link href={`/predict?city=${mine.id}`} className="btn-ghost w-full justify-center">{t("Open prediction for")} {mine.name} <ArrowRight className="h-4 w-4" /></Link>
          </section>
        );
      })()}

      {/* quick actions */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {([
          [mine0 ? `/predict?city=${mine0}` : "/predict", "Predict risk", TrendingUp, "from-sky-500 to-blue-600"],
          [ops.role && ["officer", "admin", "analyst"].includes(ops.role) ? "/command" : "/prepare", ops.role && ["officer", "admin", "analyst"].includes(ops.role) ? "Command centre" : "Preparedness", ops.role && ["officer", "admin", "analyst"].includes(ops.role) ? Gauge : LifeBuoy, "from-slate-600 to-slate-800"],
          ["/alerts", "Alerts", Bell, "from-red-500 to-orange-500"],
          ["/evacuate", "Evacuation planner", Siren, "from-rose-500 to-pink-600"], ["/shelters", "Shelters", Building2, "from-emerald-500 to-teal-600"],
          ["/reports", "Citizen reports", Camera, "from-amber-400 to-orange-500"],
        ] as [string, string, any, string][]).map(([href, label, Icon, grad], i) => (
          <Link key={href} href={href} className="lift group relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card animate-fadeUp" style={{ animationDelay: `${i * 70}ms` }}>
            <span className={`mb-3 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br ${grad} text-white shadow-lg transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110`}><Icon className="h-5 w-5" /></span>
            <p className="text-sm font-bold text-slate-800">{t(label)}</p>
            <span className={`absolute -end-6 -bottom-6 h-20 w-20 rounded-full bg-gradient-to-br ${grad} opacity-10 transition-all duration-500 group-hover:scale-150`} />
          </Link>
        ))}
      </section>

      {/* kpis */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat href="/compare" label={t("Average risk")} value={pct(avg)} sub={`across ${rows.length} areas`} icon={<TrendingUp className="h-5 w-5 text-sky-500" />} />
        <Stat href="/records" label={t("Risk model")} value={meta.model.name} sub={`R² ${meta.model.test_r2.toFixed(4)}`} icon={<Brain className="h-5 w-5 text-emerald-500" />} />
        <Stat href="/image" label={t("Image model")} value={clip ? pct(s.test_accuracy, 1) : pct(s.test_accuracy, 0)} sub={clip ? "CLIP · held-out styles" : `CNN · ${s.test_images} test images`} icon={<ImageUp className="h-5 w-5 text-indigo-500" />} />
        <Stat href="/history" label={t("Saved predictions")} value={hist.length} sub="in History" icon={<CloudRain className="h-5 w-5 text-orange-500" />} />
      </section>

      {/* map + distribution */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="card card-pad lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div><h2 className="h-section">{t("Risk map")}</h2><p className="muted">Click a dot to open the city. Pulsing dots are above the {pct(meta.threshold, 0)} threshold.</p></div>
            <MapPin className="h-5 w-5 text-slate-300" />
          </div>
          <MapView center={[30.2, 69.3]} zoom={5} height={400} fit markers={rows.map((r) => ({ lat: r.lat, lon: r.lon, color: r.color, radius: r.high_risk ? 18 : 13, pulse: r.high_risk, ring: hover === r.id, label: `${r.name} · ${pct(r.probability, 0)} · ${t(r.level)}`, onClick: () => router.push(`/city/${r.id}`) }))} />
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
            {meta.levels.map((l) => <span key={l.level} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />{l.level} {l.range}</span>)}
          </div>
        </div>
        <div className="space-y-6 lg:col-span-5">
          <div className="card card-pad">
            <h2 className="h-section">{t("Risk distribution")}</h2>
            <p className="muted mb-2">{t("How many areas fall in each level.")}</p>
            <div className="flex items-center gap-4">
              <div className="h-40 w-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={dist} dataKey="value" innerRadius={42} outerRadius={70} paddingAngle={3} stroke="none">{dist.map((d) => <Cell key={d.name} fill={LEVEL_COLORS[d.name]} />)}</Pie><Tooltip /></PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex-1 space-y-2 text-sm">
                {dist.map((d) => <li key={d.name} className="flex items-center justify-between"><span className="flex items-center gap-2 font-medium text-slate-700"><span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLORS[d.name] }} />{d.name}</span><span className="font-bold tabular-nums">{d.value}</span></li>)}
              </ul>
            </div>
          </div>
          <div className="card card-pad">
            <h2 className="h-section">{t("Average risk by province")}</h2>
            <div className="mt-2 h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byProv} layout="vertical" margin={{ left: 30, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" domain={[30, 70]} tick={{ fontSize: 11 }} unit="%" />
                  <YAxis type="category" dataKey="province" tick={{ fontSize: 11 }} width={110} />
                  <Tooltip formatter={(v: any) => `${v}%`} />
                  <Bar dataKey="avg" radius={[0, 8, 8, 0]} fill="#0ea5e9" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* ranking + side */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="card card-pad lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="h-section">{t("Ranked areas")}</h2><p className="muted">{t("Highest predicted probability first. Star an area to watch it.")}</p></div>
            <div className="flex gap-2">
              <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search")} className="field w-36 pl-9" /></div>
              <select value={prov} onChange={(e) => setProv(e.target.value)} className="field w-40">{provinces.map((p) => <option key={p}>{p}</option>)}</select>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {shown.map((r, i) => (
              <li key={r.id} onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)} className={`flex items-center gap-3 rounded-xl px-2 py-3 transition ${hover === r.id ? "bg-sky-50" : ""}`}>
                <button onClick={() => watch.toggle(r.id)} aria-label={t("Watch")} className="shrink-0"><Star className={`h-4 w-4 ${watch.has(r.id) ? "fill-amber-400 text-amber-400" : "text-slate-300 hover:text-amber-400"}`} /></button>
                <span className="w-5 text-center text-xs font-bold text-slate-400">{i + 1}</span>
                <Link href={`/city/${r.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold text-slate-800">{r.name}</p><span className="text-sm font-bold tabular-nums" style={{ color: r.color }}>{pct(r.probability)}</span></div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, r.probability * 100)}%`, background: r.color }} /></div>
                  <p className="mt-1 text-[11px] text-slate-400">{r.province}</p>
                </Link>
                <LevelChip level={r.level} color={r.color} />
              </li>
            ))}
            {shown.length === 0 && <li className="py-8 text-center text-sm text-slate-400">{t("No area matches.")}</li>}
          </ul>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="card card-pad">
            <h2 className="h-section flex items-center gap-2"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {t("Watchlist")}</h2>
            {watched.length === 0 ? <p className="muted mt-2">{t("Star areas in the ranking to track them here.")}</p> : (
              <ul className="mt-3 space-y-2">
                {watched.map((r) => (
                  <li key={r.id}><Link href={`/city/${r.id}`} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5 hover:border-sky-200 hover:bg-sky-50/50">
                    <span className="text-sm font-semibold text-slate-800">{r.name}</span><span className="flex items-center gap-2"><span className="text-sm font-bold tabular-nums" style={{ color: r.color }}>{pct(r.probability)}</span><LevelChip level={r.level} color={r.color} /></span>
                  </Link></li>
                ))}
              </ul>
            )}
          </div>
          <div className="card card-pad">
            <div className="flex items-center justify-between"><h2 className="h-section">{t("Recent predictions")}</h2><Link href="/history" className="text-xs font-semibold text-sky-700 hover:underline">{t("View all")}</Link></div>
            {hist.length === 0 ? <p className="muted mt-2">{t("Saved predictions appear here.")}</p> : (
              <ul className="mt-3 divide-y divide-slate-100">
                {hist.slice(0, 5).map((h) => (
                  <li key={h.id} className="flex items-center justify-between py-2.5 text-sm"><span><b className="text-slate-800">{h.city}</b><span className="ml-2 text-xs text-slate-400">{new Date(h.time).toLocaleDateString()}</span></span><span className="font-bold tabular-nums" style={{ color: h.color }}>{pct(h.probability)}</span></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* quick actions */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/predict", t: "Predict risk", d: "20 factor sliders, live gauge and drivers.", i: SlidersHorizontal },
          { href: "/scenario", t: "What-if scenario", d: "See how fixes change the risk.", i: Wand2 },
          { href: "/compare", t: "Compare cities", d: "Side-by-side factors and risk.", i: GitCompareArrows },
          { href: "/batch", t: "Batch (CSV)", d: "Score many areas from one file.", i: FileSpreadsheet },
        ].map(({ href, t, d, i: Icon }) => (
          <Link key={href} href={href} className="card card-pad group transition hover:-translate-y-0.5 hover:shadow-glow">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white"><Icon className="h-5 w-5" /></span>
            <h3 className="mt-3 flex items-center gap-1 font-semibold text-slate-900">{t}<ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-sky-500" /></h3>
            <p className="mt-1 text-sm text-slate-500">{d}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
