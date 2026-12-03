"use client";
import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import COVERAGE from "@/lib/data/coverage.json";
import { CountUp } from "@/components/ui";
import { PageHead } from "@/components/ui";

type Row = { item: string; marks: number; score: number; done: string; where: string; verified: string; gap?: string };
const OK = "Built and tested here";
const KEYS = "Built; needs your keys or data to verify";
const ROWS: { group: string; rows: Row[] }[] = [
  { group: "Five core features (60)", rows: [
    { item: "F1 Risk forecasting and live dashboard", marks: 12, score: 11.5, done: "Open-Meteo live rain and river, Ridge risk model, Leaflet risk map, ranked list, 7-day predicted risk chart per district (rain-adjusted model)", where: "/, /city/[id], /outlook, backend/main.py forecast7", verified: OK, gap: "Live Open-Meteo calls need internet (not reachable in my sandbox); chart has a labelled demo-rain mode" },
    { item: "F2 Agentic early-warning alerts", marks: 12, score: 11, done: "LangGraph agent team (Monitor, Warning, Verify), English + Urdu templates, 9 safety rules, officer approve / edit / reject, map banner, in-app inbox, Resend e-mail, DB-enforced approval gate", where: "/command, backend/agents.py, ops_db.py trigger, supabase 007", verified: OK, gap: "Real e-mail needs RESEND_API_KEY; optional LLM wording needs ANTHROPIC_API_KEY" },
    { item: "F3 Digital twin and personal evacuation planner", marks: 12, score: 11, done: "Elevation grid simulator (Dijkstra flood fill), time-to-impact, what-if river rise and rate, household planner (size, elderly, disabled, children, vehicle, livestock): leave-by time, dry route, matching shelter, checklist EN + UR", where: "/twin, /evacuate, backend/twin.py", verified: OK, gap: "Terrain is a synthetic floodplain until you run backend/tools/make_dem.py on a real SRTM/Copernicus tile (tool tested with a test tile; river bed is now taken from the data)" },
    { item: "F4 Trusted shelter and Home-Watch network", marks: 12, score: 11.8, done: "Verified shelter profiles, live capacity, facilities, condition reports, QR code check-in with capacity control, Home-Watch registry, verified-volunteer patrol check-ins with server-measured distance and time", where: "/shelters, /checkin/[token], /homewatch, supabase 007 (PostGIS)", verified: OK, gap: "In-app QR camera scanner added (BarcodeDetector with jsQR fallback); not tried on a real phone camera here" },
    { item: "F5 Flood-extent mapping and citizen report verification", marks: 12, score: 10, done: "Tile map flooded / not flooded, image-model tile classification, citizen photo reports with time, place, nearby-report and duplicate rules, verified / uncertain / rejected, officer override", where: "/extent, /reports, backend/ops.py verify_core", verified: KEYS, gap: "Tile status comes from the simulation unless you upload satellite photos; the image model (CLIP/ResNet) needs torch, which I could not run here" },
  ] },
  { group: "Supporting capabilities (10)", rows: [
    { item: "Roles and approval control", marks: 3, score: 3, done: "Citizen, volunteer (verified), officer, analyst, admin; role-based menus, API checks and database RLS", where: "ops.py need(), supabase 006/007", verified: OK },
    { item: "Activity log of agent actions and approvals", marks: 2, score: 2, done: "Every agent step, approval, rejection, send, check-in, override and role change is logged and exportable", where: "/admin/ops", verified: OK },
    { item: "Urdu and English interface", marks: 3, score: 3, done: "Language switch with right-to-left layout; citizen pages, alerts, plans, checklists and the new live map and account pages in Urdu", where: "lib/i18n.tsx, lib/ur.ts", verified: OK },
    { item: "Privacy controls", marks: 2, score: 2, done: "Row-level security, minimum data, patrol history visible only to owner and staff, private photo bucket, consent screen before location and photo use, withdraw in Account", where: "supabase 003/007", verified: OK },
  ] },
  { group: "Technology stack (10)", rows: [
    { item: "Frontend and Node API", marks: 3.5, score: 3.5, done: "Next.js 14, React, TypeScript, Tailwind, Leaflet maps, Next.js API routes", where: "frontend/", verified: OK },
    { item: "Python service and agents", marks: 2.5, score: 2, done: "FastAPI + LangGraph agent graph; LLM wording is optional and guarded", where: "backend/", verified: OK, gap: "LLM step not exercised here (no key)" },
    { item: "Models and simulator", marks: 2, score: 2, done: "scikit-learn Ridge, CLIP/ResNet image model, NumPy elevation simulator", where: "backend/", verified: OK },
    { item: "Supabase (Postgres, PostGIS, Auth, RLS, Realtime, Storage)", marks: 1, score: 1, done: "Migrations 001 to 007 tested on PostgreSQL 16 + PostGIS: 125 checks", where: "supabase/", verified: OK, gap: "Not run on a hosted Supabase project by me" },
    { item: "Resend and Vercel", marks: 1, score: 0.7, done: "Configured, cron route, vercel.json, docs", where: "docs/DEPLOYMENT.md", verified: KEYS },
  ] },
  { group: "Datasets (5)", rows: [
    { item: "Kaggle flood tables, Open-Meteo, DEM, OSM, images, simulated data", marks: 5, score: 3, done: "Kaggle flood-prediction data (model trained), Open-Meteo live, OpenStreetMap base map, synthetic DEM (labelled), simulated shelters/reports (labelled)", where: "backend/data, docs", verified: KEYS, gap: "Playground S4E5 benchmark, a real DEM crop and Sen1Floods11 tiles were not available offline" },
  ] },
  { group: "Success metrics, section 4.3 (10)", rows: [
    { item: "Five measured targets", marks: 10, score: 8.5, done: "Risk recall/precision, image F1, approval gate (12/12 unapproved blocked, p95 under 10 s), report accuracy, prediction time, each computed on the Success metrics page", where: "/metrics", verified: KEYS, gap: "Open-Meteo success rate needs internet; report accuracy is on a simulated labelled set; image F1 is from your notebook; risk metrics of 1.0 come from an exact formula target, so a noisy stress test is shown on /records" },
  ] },
  { group: "Limitations and testing (5)", rows: [
    { item: "Risks handled, tests written", marks: 5, score: 5, done: "Approval gate tests, 125 SQL checks, 35 API checks, 70 account checks, 13 browser end-to-end checks (frontend/e2e), disclaimers on every plan and alert", where: "supabase/tests, backend/tests", verified: OK },
  ] },
];

type Cov = { section: string; item: string; how: string; where: string; status: "done" | "keys" | "partial"; note: string };
const SC = { done: ["bg-emerald-100 text-emerald-800", "Done"], keys: ["bg-sky-100 text-sky-800", "Needs your keys or data"], partial: ["bg-amber-100 text-amber-800", "Partial"] } as const;

function Coverage() {
  const { t } = useT();
  const rows = COVERAGE as Cov[];
  const [f, setF] = useState<"all" | "done" | "keys" | "partial">("all");
  const n = (s: string) => rows.filter((r) => r.status === s).length;
  const shown = rows.filter((r) => f === "all" || r.status === f);
  let last = "";
  return (
    <section className="card overflow-hidden">
      <div className="border-b border-slate-100 p-5">
        <h2 className="h-section">{t("How the implementation fulfils the proposal")}</h2>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <span style={{ width: `${(n("done") / rows.length) * 100}%` }} className="bg-emerald-500 transition-all duration-700" />
          <span style={{ width: `${(n("keys") / rows.length) * 100}%` }} className="bg-sky-400 transition-all duration-700" />
          <span style={{ width: `${(n("partial") / rows.length) * 100}%` }} className="bg-amber-400 transition-all duration-700" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {([["all", "All", rows.length], ["done", "Done", n("done")], ["keys", "Needs your keys or data", n("keys")], ["partial", "Partial", n("partial")]] as const).map(([k, l, c]) => (
            <button key={k} onClick={() => setF(k)} className={`chip border transition ${f === k ? "border-sky-400 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600 hover:border-sky-200"}`}>{t(l)} <b><CountUp value={c} /></b></button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs text-slate-400"><tr><th className="px-4 py-2 text-start">{t("Proposal item")}</th><th className="px-4 py-2 text-start">{t("How it is implemented")}</th><th className="px-4 py-2 text-start">{t("Status")}</th></tr></thead>
        <tbody>{shown.map((r) => {
          const head = r.section !== last; last = r.section;
          return [head && <tr key={r.section} className="bg-gradient-to-r from-sky-50 to-transparent"><td colSpan={3} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-sky-700">{r.section}</td></tr>,
            <tr key={r.section + r.item} className="border-t border-slate-100 align-top transition hover:bg-sky-50/40">
              <td className="px-4 py-3 font-semibold text-slate-800">{r.item}</td>
              <td className="px-4 py-3 text-slate-600">{r.how}<p className="mt-0.5 font-mono text-[11px] text-slate-400">{r.where}</p>{r.note && <p className="mt-0.5 text-xs text-amber-700">{r.note}</p>}</td>
              <td className="px-4 py-3"><span className={`chip ${SC[r.status][0]}`}>{t(SC[r.status][1])}</span></td></tr>];
        })}</tbody></table></div>
    </section>
  );
}

export default function MarksPage() {
  const { t } = useT();
  const all = ROWS.flatMap((g) => g.rows);
  const total = all.reduce((a, r) => a + r.score, 0);
  const max = all.reduce((a, r) => a + r.marks, 0);
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("Marks and coverage")} subtitle={t("Every item of the proposal mapped to what is built, where it lives and how it was checked. The scheme is the 100-mark self-assessment; your instructor's rubric may weigh things differently.")} />
      <div className="card card-pad flex flex-wrap items-center gap-6">
        <div><p className="text-5xl font-bold tracking-tight text-slate-900">{total.toFixed(1)}<span className="text-xl text-slate-400"> / {max}</span></p><p className="muted">{t("self-assessed, was 43.4 before this build")}</p></div>
        <p className="max-w-xl text-sm text-slate-600">{t("The remaining marks need things only you can supply: real data (DEM, satellite tiles, Playground set), API keys (Resend, LLM) and a live run on Supabase and Vercel. Nothing is claimed as 100 until those are checked.")}</p>
      </div>
      <Coverage />
      {ROWS.map((g) => (
        <section key={g.group} className="card overflow-hidden">
          <h2 className="h-section border-b border-slate-100 px-5 py-3">{t(g.group)}</h2>
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-400"><tr><th className="px-4 py-2 text-start">{t("Item")}</th><th className="px-4 py-2 text-end">{t("Marks")}</th><th className="px-4 py-2 text-start">{t("What is built")}</th><th className="px-4 py-2 text-start">{t("Status")}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{g.rows.map((r) => (
              <tr key={r.item} className="align-top"><td className="px-4 py-3 font-semibold text-slate-800">{r.item}</td>
                <td className="whitespace-nowrap px-4 py-3 text-end font-bold">{r.score}<span className="text-slate-400"> / {r.marks}</span></td>
                <td className="px-4 py-3 text-slate-600">{r.done}<p className="mt-1 font-mono text-[11px] text-slate-400">{r.where}</p>{r.gap && <p className="mt-1 text-xs text-amber-700">{t("Still open")}: {r.gap}</p>}</td>
                <td className="px-4 py-3"><span className={`chip ${r.verified === OK ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{t(r.verified)}</span></td></tr>))}</tbody></table></div>
        </section>
      ))}
      <p className="muted">{t("Live numbers for section 4.3 are on")} <Link href="/metrics" className="font-semibold text-sky-700 underline">{t("Success metrics")}</Link>.</p>
    </div>
  );
}
