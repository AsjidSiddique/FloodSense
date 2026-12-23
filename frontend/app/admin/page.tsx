"use client";
import { useT } from "@/lib/i18n";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Building2, Camera, MapPin, Radio, Repeat, ShieldCheck, Siren, Smartphone, UserPlus, Users } from "lucide-react";
import { opsApi } from "@/lib/auth/ops";
import { ErrorBox, PageHead, Spinner, Stat } from "@/components/ui";

type Summary = { users: number; by_role: { role: string; n: number }[]; pending_drafts: number; pending_shelter_requests?: number; sent_alerts: number; rejected_drafts: number; shelters: number; verified_shelters: number; reports: { verdict: string; n: number }[]; homes_evacuated: number; patrols: number; gate_blocked: number; people_sheltered: number };
type Act = { id: number; actor: string; role: string; action: string; entity: string; created_at: string };

export default function AdminOverview() {
  const { t } = useT();
  const [s, setS] = useState<Summary | null>(null);
  const [acts, setActs] = useState<Act[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [dev, setDev] = useState<{ devices: number; guests: number; signed_in: number; installed: number; push_on: number; new_today: number; returning: number; online_now: number } | null>(null);
  useEffect(() => {
    opsApi<any>("/api/devices/stats").then(setDev).catch(() => {});
    opsApi<Summary>("/api/admin/summary").then(setS).catch((e) => setErr(e.message));
    opsApi<Act[]>("/api/admin/activity?limit=8").then(setActs).catch(() => {});
  }, []);
  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!s) return <Spinner label={t("Loading admin overview")} />;
  const cards: [string, string, string, any][] = [
    ["/admin/shelters", "Add or edit shelters", "Capacity, condition, verification, QR codes", Building2],
    ["/admin/cities", "Add a city from search", "Search a place and add it to the risk list", MapPin],
    ["/admin/users", "Users and roles", "Create staff, change roles, reset passwords", Users],
    ["/admin/alerts", "Alert approvals", "Review drafts written by the agents", Siren],
  ];
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("Admin control")} subtitle={t("Manage shelters, cities, accounts and alerts from one place.")} />
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat href="/admin/users" label={t("Users")} value={s.users} sub={s.by_role.map((r) => `${r.n} ${r.role}`).join(" · ")} icon={<Users className="h-5 w-5 text-sky-500" />} />
        <Stat href="/admin/shelters" label={t("Shelters")} value={s.shelters} sub={`${s.verified_shelters} verified`} icon={<Building2 className="h-5 w-5 text-emerald-500" />} tint={2} />
        <Stat href="/shelters" label={t("People sheltered")} value={s.people_sheltered} sub="across all shelters" icon={<ShieldCheck className="h-5 w-5 text-indigo-500" />} tint={1} />
        <Stat href="/admin/alerts?status=pending" label={t("Alerts pending")} value={s.pending_drafts} sub={`${s.sent_alerts} sent · ${s.rejected_drafts} rejected`} icon={<Siren className="h-5 w-5 text-rose-500" />} tint={4} />
        <Stat href="/shelters#requests" label={t("Shelter requests waiting")} value={s.pending_shelter_requests ?? 0} sub={t("families asking for a place")} icon={<Siren className="h-5 w-5 text-amber-500" />} tint={2} />
      </section>
      {dev && (
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Link href="/admin/guests?kind=all" className="block"><Stat label={t("Devices using FloodSense")} value={dev.devices} sub={`${dev.guests} ${t("guests")} · ${dev.signed_in} ${t("signed in")}`} icon={<Smartphone className="h-5 w-5 text-sky-500" />} /></Link>
          <Link href="/admin/guests?kind=all" className="block"><Stat label={t("Online now (15 min)")} value={dev.online_now} sub={`${dev.new_today} ${t("new today")}`} icon={<Radio className="h-5 w-5 text-emerald-500" />} tint={2} /></Link>
          <Link href="/admin/guests?kind=all" className="block"><Stat label={t("Repeat visitors")} value={dev.returning} sub={`${dev.installed} ${t("installed as app")}`} icon={<Repeat className="h-5 w-5 text-indigo-500" />} tint={1} /></Link>
          <Link href="/admin/guests?kind=push" className="block"><Stat label={t("Notifications on")} value={dev.push_on} sub={t("Open guests and devices")} icon={<UserPlus className="h-5 w-5 text-rose-500" />} tint={4} /></Link>
        </section>
      )}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([href, t, d, Icon]) => (
          <Link key={href} href={href} className="card card-pad lift group">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white"><Icon className="h-5 w-5" /></span>
            <h3 className="mt-3 font-semibold text-slate-900">{t}</h3><p className="mt-1 text-sm text-slate-500">{d}</p>
          </Link>
        ))}
      </section>
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="h-section flex items-center gap-2"><Camera className="h-4 w-4 text-sky-500" /> {t("Citizen reports by verdict")}</h2>
          <div className="mt-3 h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={s.reports}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} /><XAxis dataKey="verdict" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="n" fill="#0ea5e9" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </div>
        <div className="card card-pad">
          <div className="flex items-center justify-between"><h2 className="h-section">{t("Latest activity")}</h2><Link href="/admin/audit" className="text-xs font-semibold text-sky-700 hover:underline">{t("Full log")}</Link></div>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {acts.map((a) => <li key={a.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0 truncate"><b className="text-slate-800">{a.action.replace(/_/g, " ")}</b> <span className="text-slate-500">· {a.actor}</span></span><span className="shrink-0 text-xs text-slate-400">{new Date(a.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span></li>)}
            {acts.length === 0 && <li className="py-4 text-slate-400">{t("No activity yet.")}</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
