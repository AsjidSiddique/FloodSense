"use client";
import { Droplets } from "lucide-react";
import Gauge from "@/components/ui/Gauge";
import DriverBars from "@/components/ui/DriverBars";
import { scoreColor } from "@/components/ui/Slider";
import { ReportPayload } from "@/lib/api/report";
import { pct } from "@/lib/api";

export default function ReportView({ p, sharedBy, createdAt }: { p: ReportPayload; sharedBy?: string | null; createdAt?: string }) {
  const when = new Date(createdAt ?? p.generated_at);
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6">
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between bg-gradient-to-r from-ink-950 to-sky-800 px-6 py-4 text-white">
          <span className="flex items-center gap-2 font-bold"><Droplets className="h-5 w-5" /> FloodSense report</span>
          <span className="text-xs text-sky-100">{when.toLocaleString([], { dateStyle: "long", timeStyle: "short" })}</span>
        </div>
        <div className="card-pad">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Area</p>
          <h1 className="text-2xl font-extrabold text-slate-900">{p.city}</h1>
          <p className="text-sm text-slate-500">{p.province ? `${p.province} · ` : ""}Monsoon level: {p.monsoon_level}{sharedBy ? ` · shared by ${sharedBy}` : ""}</p>
          <div className="mt-2"><Gauge probability={p.probability} color={p.color} level={p.level} /></div>
          <p className={`mt-2 rounded-xl px-4 py-3 text-sm ${p.high_risk ? "bg-orange-50 text-orange-800" : "bg-emerald-50 text-emerald-800"}`}>
            {p.high_risk ? `Above the ${pct(p.threshold, 0)} high-risk threshold.` : `Below the ${pct(p.threshold, 0)} high-risk threshold.`}
          </p>
        </div>
      </div>
      <div className="card card-pad">
        <h2 className="h-section">Main drivers</h2><p className="muted mb-3">Effect versus the training average, in percentage points.</p>
        <DriverBars drivers={p.drivers} count={8} />
      </div>
      {p.advice.length > 0 && (
        <div className="card card-pad"><h2 className="h-section">Fix these first</h2>
          <ul className="mt-3 space-y-2.5">{p.advice.map((a) => <li key={a.factor} className="rounded-xl border border-amber-100 bg-amber-50/50 px-3.5 py-2.5"><p className="text-sm font-semibold text-slate-800">{a.factor}</p><p className="text-[13px] text-slate-600">{a.tip}</p></li>)}</ul></div>
      )}
      <div className="card card-pad">
        <h2 className="h-section mb-3">Inputs (0 to 10)</h2>
        <div className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
          {Object.entries(p.factors).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between border-b border-slate-100 py-1.5 text-sm"><span className="text-slate-600">{p.labels[k] ?? k}</span><span className="rounded-md px-2 py-0.5 text-xs font-bold text-white" style={{ background: scoreColor(v) }}>{v}</span></div>
          ))}
        </div>
      </div>
      <p className="px-1 text-[11px] leading-relaxed text-slate-400">Model: {p.model}. This is a model output on a teaching dataset, not an official warning. Follow instructions from NDMA, PDMA and local authorities.</p>
    </div>
  );
}
