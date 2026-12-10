"use client";
import { useT } from "@/lib/i18n";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardList, Phone, Printer, ShieldAlert, Users } from "lucide-react";
import { PageHead } from "@/components/ui";
import { getSupabaseData } from "@/lib/supabase/client";

const LEVELS = {
  Low: { color: "#10b981", title: "Stay informed", steps: ["Follow forecasts from PMD, NDMA and your provincial PDMA.", "Learn your nearest safe high ground and two exit routes.", "Save the emergency numbers below in your phone.", "Know where your gas and electricity shut-offs are."] },
  Moderate: { color: "#f59e0b", title: "Get prepared", steps: ["Prepare the emergency kit (checklist below) and keep it by the door.", "Clear drains and gutters around your home.", "Move valuables, documents and electronics above floor level.", "Check on elderly neighbours and people with disabilities.", "Keep vehicles fuelled and phones charged."] },
  High: { color: "#f97316", title: "Be ready to leave", steps: ["Pack documents, medicines and cash in a waterproof bag.", "Charge phones and power banks; save offline maps.", "Agree a meeting point and who calls whom if you are separated.", "Avoid river banks, nullahs and underpasses.", "Follow instructions from district authorities and Rescue 1122."] },
  Severe: { color: "#ef4444", title: "Act now", steps: ["Evacuate immediately if told to, or if water is rising near you.", "Move to higher ground. Do not wait for the water to reach your door.", "Never walk or drive through floodwater: 15 cm of fast water can knock you down, 30 cm can float a car.", "Switch off electricity and gas at the mains only if it is safe to reach them.", "Call 1122 for rescue. Help others only if you can do so safely."] },
} as const;
type Lvl = keyof typeof LEVELS;

const KIT = ["Drinking water (3 litres per person per day, 3 days)", "Ready-to-eat food and a manual can opener", "First-aid kit and regular medicines", "Torch, spare batteries, power bank", "Radio (battery or hand-crank)", "Copies of CNIC, deeds and insurance in a waterproof bag", "Cash in small notes", "Warm clothes, blanket and spare shoes", "Whistle and a rope", "Baby supplies / pet supplies if needed", "Phone numbers written on paper", "Plastic sheet and matches/lighter"];
const DEFAULT_CONTACTS = [
  { name: "Rescue 1122", number: "1122", note: "Emergency rescue and ambulance" }, { name: "Police", number: "15", note: "Police emergency" },
  { name: "Ambulance", number: "115", note: "Ambulance helpline" }, { name: "PDMA Punjab", number: "1129", note: "Provincial disaster helpline (Punjab)" }, { name: "PDMA Sindh", number: "1736", note: "Provincial disaster helpline (Sindh)" },
];

export default function PreparePage() {
  const { t } = useT();
  const [level, setLevel] = useState<Lvl>("Moderate");
  const [done, setDone] = useState<number[]>([]);
  const [plan, setPlan] = useState({ meeting: "", contact: "", medical: "" });
  const [contacts, setContacts] = useState(DEFAULT_CONTACTS);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("level");
    if (q && q in LEVELS) setLevel(q as Lvl);
    try { setDone(JSON.parse(localStorage.getItem("floodsense:kit") || "[]")); setPlan(JSON.parse(localStorage.getItem("floodsense:plan") || "null") ?? plan); } catch {}
    const sb = getSupabaseData();
    if (sb) sb.from("app_settings").select("value").eq("key", "emergency_contacts").maybeSingle().then(({ data }) => { if (Array.isArray(data?.value) && data.value.length) setContacts(data.value); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (i: number) => setDone((d) => { const n = d.includes(i) ? d.filter((x) => x !== i) : [...d, i]; localStorage.setItem("floodsense:kit", JSON.stringify(n)); return n; });
  const savePlan = (p: typeof plan) => { setPlan(p); localStorage.setItem("floodsense:plan", JSON.stringify(p)); };
  const L = LEVELS[level];
  const pctDone = useMemo(() => Math.round((done.length / KIT.length) * 100), [done]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("Flood preparedness")} subtitle={t("What to do at each risk level, an emergency kit checklist and a family plan. Saved on this device.")} right={<button onClick={() => window.print()} className="btn-ghost no-print"><Printer className="h-4 w-4" /> {t("Print")}</button>} />

      <div className="no-print flex gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-card sm:w-fit">
        {(Object.keys(LEVELS) as Lvl[]).map((l) => (
          <button key={l} onClick={() => setLevel(l)} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${level === l ? "text-white shadow" : "text-slate-500 hover:bg-slate-50"}`} style={level === l ? { background: LEVELS[l].color } : {}}>
            <span className="h-2 w-2 rounded-full" style={{ background: level === l ? "#fff" : LEVELS[l].color }} />{l}
          </button>
        ))}
      </div>

      <div className="card card-pad" style={{ borderLeft: `6px solid ${L.color}` }}>
        <p className="text-xs font-bold uppercase tracking-wider" style={{ color: L.color }}>{level} risk</p>
        <h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-slate-900"><ShieldAlert className="h-6 w-6" style={{ color: L.color }} /> {L.title}</h2>
        <ol className="mt-4 space-y-2.5">{L.steps.map((s, i) => <li key={i} className="flex gap-3 text-sm text-slate-700"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: L.color }}>{i + 1}</span>{s}</li>)}</ol>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="h-section flex items-center gap-2"><ClipboardList className="h-5 w-5 text-sky-500" /> {t("Emergency kit")}</h2>
          <div className="mt-2 flex items-center gap-3"><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all" style={{ width: `${pctDone}%` }} /></div><b className="text-sm tabular-nums text-slate-700">{pctDone}%</b></div>
          <ul className="mt-4 space-y-1.5">{KIT.map((k, i) => (
            <li key={k}><button onClick={() => toggle(i)} className="flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left text-sm transition hover:bg-slate-50">
              <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${done.includes(i) ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300"}`}>{done.includes(i) && <CheckCircle2 className="h-4 w-4" />}</span>
              <span className={done.includes(i) ? "text-slate-400 line-through" : "text-slate-700"}>{k}</span></button></li>
          ))}</ul>
        </div>
        <div className="space-y-6">
          <div className="card card-pad">
            <h2 className="h-section flex items-center gap-2"><Phone className="h-5 w-5 text-rose-500" /> {t("Emergency numbers")}</h2>
            <ul className="mt-3 divide-y divide-slate-100">{contacts.map((c) => (
              <li key={c.name} className="flex items-center justify-between gap-3 py-2.5"><div><p className="text-sm font-semibold text-slate-800">{c.name}</p><p className="text-xs text-slate-500">{c.note}</p></div>
                <a href={`tel:${c.number}`} className="rounded-xl bg-rose-50 px-3.5 py-2 text-sm font-bold tabular-nums text-rose-700 hover:bg-rose-100">{c.number}</a></li>))}</ul>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-amber-700"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {t("Numbers differ by province and can change. Confirm them for your district on the official PDMA/NDMA websites.")}</p>
          </div>
          <div className="card card-pad">
            <h2 className="h-section flex items-center gap-2"><Users className="h-5 w-5 text-indigo-500" /> {t("Family plan")}</h2>
            <div className="mt-3 space-y-3">
              {([["meeting", "Meeting point on high ground"], ["contact", "Out-of-area contact (name and number)"], ["medical", "Medical needs / medicines"]] as const).map(([k, l]) => (
                <div key={k}><label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">{l}</label><input className="field" value={plan[k]} onChange={(e) => savePlan({ ...plan, [k]: e.target.value })} /></div>))}
            </div>
          </div>
        </div>
      </div>
      <p className="px-1 text-[11px] leading-relaxed text-slate-400">{t("General guidance for awareness, not an official instruction. In an emergency follow NDMA, PDMA, district administration and Rescue 1122.")}</p>
    </div>
  );
}
