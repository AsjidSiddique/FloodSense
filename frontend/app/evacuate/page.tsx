"use client";
import { useConsent } from "@/lib/auth/consent";
import { useEffect, useMemo, useState } from "react";
import { Accessibility, Baby, Car, Clock, Crosshair, Loader2, MapPin, Printer, Route, ShieldCheck, Siren, Users } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { SimGrid, leafletBounds, renderWater } from "@/lib/api/grid";
import MapView from "@/components/map/MapView";
import { ErrorBox, PageHead } from "@/components/ui";

type Plan = any;
const HOMES: [string, number, number][] = [["Shikarpur Road (near river)", 27.7061, 68.8602], ["Barrage Colony", 27.6911, 68.8805], ["Old Sukkur bazaar", 27.7052, 68.8574]];
function Num({ label, icon, v, set, max = 20 }: { label: string; icon: React.ReactNode; v: number; set: (n: number) => void; max?: number }) {
  const { t } = useT();
  return (
  <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
    <span className="flex items-center gap-2 text-sm font-medium text-slate-700">{icon}{label}</span>
    <span className="flex items-center gap-2"><button type="button" onClick={() => set(Math.max(0, v - 1))} className="h-7 w-7 rounded-lg bg-slate-100 font-bold" aria-label={t("less")}>−</button><b className="w-6 text-center">{v}</b><button type="button" onClick={() => set(Math.min(max, v + 1))} className="h-7 w-7 rounded-lg bg-slate-100 font-bold" aria-label={t("more")}>+</button></span>
  </div>
  );
}
const mkFmt = (ur: boolean) => (h: number) => { const m = Math.round(h * 60); const H = ur ? "گھنٹے" : "h", M = ur ? "منٹ" : "min"; return m >= 60 ? `${Math.floor(m / 60)} ${H} ${m % 60} ${M}` : `${m} ${M}`; };
const FAC: Record<string, string> = { food_ok: "Food", water_ok: "Water", medical: "Medical help", women_children: "Women and children", accessible: "Accessible", livestock: "Livestock pen" };

export default function EvacuatePage() {
  const { ask } = useConsent();
  const { t, locale } = useT();
  const fmt = mkFmt(locale === "ur");
  const { actor } = useOps();
  const [pt, setPt] = useState<[number, number]>([HOMES[0][1], HOMES[0][2]]);
  const [size, setSize] = useState(5); const [children, setChildren] = useState(2); const [elderly, setElderly] = useState(1); const [disabled, setDisabled] = useState(0);
  const [livestock, setLivestock] = useState(0); const [vehicle, setVehicle] = useState(false);
  const [rise, setRise] = useState(6); const [rate, setRate] = useState(0.4);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [sim, setSim] = useState<SimGrid | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<any[]>([]);

  useEffect(() => { if (actor) opsApi<any[]>("/api/plans").then(setSaved).catch(() => {}); else setSaved([]); }, [actor, plan?.id]);

  const make = async () => {
    setBusy(true); setErr(null);
    try {
      const [p, s] = await Promise.all([
        opsApi<Plan>("/api/plan", { method: "POST", json: { lat: pt[0], lon: pt[1], household: { size, elderly, disabled, children, vehicle, livestock }, rise, rate, save: true } }),
        opsApi<SimGrid>(`/api/twin/simulate?rise=${rise}&rate=${rate}`),
      ]);
      setPlan(p); setSim(s);
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const gps = async () => { if (!(await ask("location"))) return; navigator.geolocation?.getCurrentPosition((p) => setPt([p.coords.latitude, p.coords.longitude]), () => setErr(t("Could not read your location. Click the map instead."))); };

  const overlay = useMemo(() => (sim && plan?.ok ? [{ url: renderWater(sim, plan.timeline.impact_h ?? 48), bounds: leafletBounds(sim.bounds), opacity: 0.55 }] : []), [sim, plan]);
  const markers = [
    ...(plan?.ok ? [{ lat: plan.shelter.lat, lon: plan.shelter.lon, color: "#16a34a", radius: 18, ring: true, label: plan.shelter.name }] : []),
    ...(plan?.ok ? (plan.alternatives ?? []).map(() => null).filter(Boolean) : []),
  ] as any[];
  const tl = plan?.ok && plan.timeline.impact_h != null ? plan.timeline : null;
  const total = tl ? Math.max(tl.impact_h, (Math.max(0, tl.leave_by_h) + (tl.prep_min + tl.travel_min + tl.buffer_min) / 60)) * 1.05 : 1;
  const seg = (h: number) => `${Math.max(0.5, (h / total) * 100)}%`;
  const STATUS = { leave_now: ["bg-rose-600", t("Leave now")], leave_later: ["bg-amber-500", t("Leave by the time shown")], dry: ["bg-emerald-600", t("Your home stays dry")] } as Record<string, [string, string]>;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Personal evacuation planner")} subtitle={t("Tell us about your household. The planner uses the flood twin to say when to leave, which route stays dry and which shelter fits your needs.")} right={plan?.ok && <button onClick={() => window.print()} className="btn-ghost no-print"><Printer className="h-4 w-4" /> {t("Print plan")}</button>} />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2 no-print">
          <div className="card card-pad space-y-3">
            <h2 className="h-section">{t("Your household")}</h2>
            <Num label={t("People in the family")} icon={<Users className="h-4 w-4 text-sky-600" />} v={size} set={setSize} max={30} />
            <Num label={t("Children")} icon={<Baby className="h-4 w-4 text-sky-600" />} v={children} set={setChildren} />
            <Num label={t("Elderly members")} icon={<Users className="h-4 w-4 text-sky-600" />} v={elderly} set={setElderly} />
            <Num label={t("Members with a disability")} icon={<Accessibility className="h-4 w-4 text-sky-600" />} v={disabled} set={setDisabled} />
            <Num label={t("Livestock")} icon={<span className="text-sm">🐄</span>} v={livestock} set={setLivestock} max={200} />
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700"><span className="flex items-center gap-2"><Car className="h-4 w-4 text-sky-600" /> {t("We have a vehicle")}</span><input type="checkbox" checked={vehicle} onChange={(e) => setVehicle(e.target.checked)} className="h-5 w-5 accent-sky-600" /></label>
          </div>
          <div className="card card-pad space-y-3">
            <h2 className="h-section">{t("Where is your home?")}</h2>
            <div className="flex flex-wrap gap-2">{HOMES.map(([n, a, b]) => <button key={n} onClick={() => setPt([a, b])} className={`chip border ${pt[0] === a ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600"}`}>{n}</button>)}
              <button onClick={gps} className="chip border border-slate-200 bg-white text-slate-600"><Crosshair className="h-3.5 w-3.5" /> {t("Use my location")}</button></div>
            <p className="muted">{t("Or click the map")}: {pt[0].toFixed(4)}, {pt[1].toFixed(4)}</p>
            <h2 className="h-section pt-2">{t("Flood scenario")}</h2>
            <label className="block text-sm font-semibold text-slate-700">{t("River rise above normal")}: <span className="text-sky-700">{rise} m</span><input type="range" min={1} max={12} step={0.5} value={rise} onChange={(e) => setRise(+e.target.value)} className="rng mt-2" style={{ background: "linear-gradient(90deg,#bae6fd,#0ea5e9)" }} /></label>
            <label className="block text-sm font-semibold text-slate-700">{t("How fast the river climbs")}: <span className="text-sky-700">{rate} m/h</span><input type="range" min={0.1} max={1.5} step={0.05} value={rate} onChange={(e) => setRate(+e.target.value)} className="rng mt-2" style={{ background: "linear-gradient(90deg,#bae6fd,#0ea5e9)" }} /></label>
            <button onClick={make} disabled={busy} className="btn-primary w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Route className="h-4 w-4" />} {t("Make my plan")}</button>
            {!actor && <p className="muted">{t("Sign in (or pick a role) to save your plan.")}</p>}
          </div>
          {saved.length > 0 && <div className="card card-pad"><h2 className="h-section">{t("Saved plans")}</h2><ul className="mt-2 space-y-1.5 text-sm text-slate-600">{saved.slice(0, 4).map((s) => <li key={s.id} className="flex justify-between"><span>{s.plan.shelter?.name}</span><span className="text-slate-400">{new Date(s.created_at).toLocaleString()}</span></li>)}</ul></div>}
        </div>

        <div className="space-y-4 lg:col-span-3">
          {err && <ErrorBox message={err} />}
          <MapView center={pt} zoom={12} height={380} overlays={overlay} markers={markers} pin={pt} onClick={(a, b) => setPt([a, b])}
            lines={plan?.ok ? [{ points: plan.route.map((p: any) => [p.lat, p.lon] as [number, number]), color: "#2563eb" }] : []} fit={!!plan?.ok} />
          {plan && !plan.ok && <div className="card card-pad border-amber-200 bg-amber-50 text-sm text-amber-900">{plan.message}</div>}
          {plan?.ok && (
            <>
              <div className={`rounded-2xl p-5 text-white ${STATUS[plan.status][0]}`}>
                <p className="flex items-center gap-2 text-lg font-bold"><Siren className="h-5 w-5" /> {STATUS[plan.status][1]}</p>
                <p className="mt-1 text-sm leading-relaxed opacity-95">{locale === "ur" ? plan.summary_ur : plan.summary_en}</p>
              </div>
              {tl && (
                <div className="card card-pad">
                  <p className="text-sm font-semibold text-slate-800"><Clock className="me-1.5 inline h-4 w-4 text-sky-600" />{t("Your time budget")} ({fmt(tl.impact_h)} {t("until water reaches home")})</p>
                  <div className="mt-3 flex h-9 overflow-hidden rounded-xl text-[11px] font-semibold text-white" dir="ltr">
                    <span style={{ width: seg(Math.max(0, tl.leave_by_h)) }} className="grid place-items-center bg-slate-300 text-slate-700">{tl.leave_by_h > 0.2 ? t("wait") : ""}</span>
                    <span style={{ width: seg(tl.prep_min / 60) }} className="grid place-items-center bg-amber-500">{t("pack")}</span>
                    <span style={{ width: seg(tl.travel_min / 60) }} className="grid place-items-center bg-sky-600">{t("travel")}</span>
                    <span style={{ width: seg(tl.buffer_min / 60) }} className="grid place-items-center bg-emerald-600">{t("spare")}</span>
                    <span className="grid flex-1 place-items-center bg-rose-100 text-rose-700">{t("water")}</span>
                  </div>
                  <p className="muted mt-2">{t("Pack")} {fmt(tl.prep_min / 60)} · {t("travel")} {fmt(tl.travel_min / 60)} · {t("safety buffer")} {fmt(tl.buffer_min / 60)}</p>
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="card card-pad">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400"><MapPin className="h-4 w-4" /> {t("Your shelter")}</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{plan.shelter.name} {plan.shelter.verified ? <ShieldCheck className="inline h-4 w-4 text-emerald-500" /> : null}</p>
                  <p className="muted">{plan.distance_km} km · {plan.shelter.capacity - plan.shelter.occupancy} {t("places free")}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">{(["food_ok", "water_ok", "medical", "women_children", "accessible", "livestock"] as const).map((k) => <span key={k} className={`chip ${plan.shelter[k] ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-400 line-through"}`}>{t({ food_ok: "Food", water_ok: "Water", medical: "Medical help", women_children: "Women and children", accessible: "Accessible", livestock: "Livestock pen" }[k])}</span>)}</div>
                  {plan.missing_facilities.length > 0 && <p className="mt-2 text-xs text-amber-700">{t("Missing for your household")}: {plan.missing_facilities.map((k: string) => t(FAC[k] ?? k)).join(", ")}</p>}
                  {plan.alternatives.length > 0 && <p className="muted mt-2">{t("Other options")}: {plan.alternatives.map((a: any) => `${a.name} (${fmt(a.eta_min / 60)})`).join(", ")}</p>}
                </div>
                <div className="card card-pad">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("Checklist")}</p>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700" dir={locale === "ur" ? "rtl" : "ltr"}>{(locale === "ur" ? plan.checklist_ur : plan.checklist_en).map((c: string) => <li key={c} className="flex gap-2"><input type="checkbox" className="mt-1 accent-sky-600" /> <span>{c}</span></li>)}</ul>
                </div>
              </div>
              <p className="muted">{t("This plan comes from a simplified model and does not replace official NDMA/PMD or Rescue 1122 instructions.")}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
