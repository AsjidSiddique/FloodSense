"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BellRing, CheckCircle2, Loader2, Mail, Megaphone, Send, Smartphone, Stethoscope, Users, Volume2, XCircle } from "lucide-react";
import { api, City, onFresh } from "@/lib/api";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";
import { playTone, Tone, TONES, unlockAudio } from "@/lib/alerts/sound";

type Stats = { devices: number; active_7d: number; installed: number; push_on: number; guests: number; signed_in: number; accounts: number; emailable: number;
  by_city: { city: string; name?: string | null; devices: number; installed: number; push: number; signed_in: number }[]; channels: { onesignal: boolean; email: string | null } };
type Hist = { id: string; city_name: string; severity: string; title: string; body: string; created_at: string; push_sent: number; email_sent: number; inapp: number; seen: number; cleared: number; detail: string | null };
const SEV = ["info", "warning", "danger"] as const;
const TEMPLATES = [
  { sev: "warning", title: "Flood warning", body: "Heavy rain and rising water expected. Stay alert, avoid low-lying areas and keep your phone charged." },
  { sev: "danger", title: "EVACUATE NOW", body: "Severe flooding in your area. Move to higher ground or the nearest shelter immediately. Follow official instructions." },
  { sev: "info", title: "Water level update", body: "River levels are being monitored. No action needed yet. Check FloodSense for updates." },
];

function Stat({ icon: Icon, label, value, hint, href }: { icon: any; label: string; value: number | string; hint?: string; href?: string }) {
  const box = (c: React.ReactNode) => href ? <Link href={href} className="block rounded-2xl transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500" title="Open the list">{c}</Link> : <>{c}</>;
  return box(<div className="card card-pad"><div className="flex items-center justify-between text-slate-500"><span className="text-[11px] font-bold uppercase tracking-wider">{label}</span><Icon className="h-4 w-4" /></div><p className="mt-2 text-3xl font-extrabold text-slate-900">{value}</p>{hint && <p className="text-xs text-slate-500">{hint}</p>}{href && <p className="mt-1 text-[11px] font-semibold text-sky-600">Tap to see who ›</p>}</div>);
}
const Dot = ({ on, label }: { on: boolean; label: string }) => <span className={`chip ${on ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>{on ? "●" : "○"} {label}</span>;

export default function BroadcastPage() {
  const { t } = useT();
  const { is } = useOps();
  const [stats, setStats] = useState<Stats | null>(null);
  const [hist, setHist] = useState<Hist[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [diag, setDiag] = useState<{ push: { ok: boolean; message: string }; email: { ok: boolean; provider: string | null; message: string } } | null>(null);
  const [testing, setTesting] = useState(false);
  const runTest = async () => { setTesting(true); setDiag(null); try { setDiag(await opsApi("/api/broadcast/test", { method: "POST" })); } catch (e: any) { setMsg(e.message); } setTesting(false); };
  const [sev, setSev] = useState<(typeof SEV)[number]>("warning");
  const [title, setTitle] = useState(TEMPLATES[0].title);
  const [body, setBody] = useState(TEMPLATES[0].body);
  const [sound, setSound] = useState<Tone>("siren");
  const [push, setPush] = useState(true);
  const [mail, setMail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    opsApi<Stats>("/api/devices/stats").then(setStats).catch((e) => setErr(e.message));
    opsApi<Hist[]>("/api/broadcast/history").then(setHist).catch(() => {});
  }, []);
  useEffect(() => { load(); api<City[]>("/api/cities").then(setCities).catch(() => {}); const id = setInterval(load, 15_000); return () => clearInterval(id); }, [load]);
  useEffect(() => onFresh(load), [load]);

  if (!is("officer", "admin", "analyst")) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={t("Only staff can open this page.")} /></div>;
  const canSend = is("officer", "admin");
  const cityName = city ? cities.find((c) => c.id === city)?.name ?? stats?.by_city.find((c) => c.city === city)?.name ?? city : t("ALL cities");
  const inCity = city ? stats?.by_city.find((c) => c.city === city)?.devices ?? 0 : stats?.devices ?? 0;

  const send = async () => {
    if (!confirm(`${t("Send this alert to")} ${cityName}? (${inCity} ${t("devices")})`)) return;
    setBusy(true); setMsg(null);
    try {
      const r = await opsApi<{ note: string; devices_in_city: number }>("/api/broadcast", { method: "POST", json: { city_id: city || null, severity: sev, title, body, sound, push, email: mail } });
      setMsg(`${t("Sent.")} ${r.note}`); setTimeout(load, 4000); load();
    } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("Send alert and subscribers")} subtitle={t("Count everyone who uses FloodSense (guests and installed apps too) and send one alert to a whole city.")} />
      {err && <ErrorBox message={err} />}
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={runTest} disabled={testing} className="btn-ghost"><Stethoscope className="h-4 w-4" /> {testing ? t("Testing...") : t("Test push and e-mail")}</button>
        {diag && <div className="grid flex-1 gap-2 sm:grid-cols-2">{([["Push (OneSignal)", diag.push], [`E-mail (${diag.email.provider ?? "none"})`, diag.email]] as const).map(([name, r]) => (
          <div key={name} className={`rounded-xl border p-3 text-xs ${r.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}><p className="flex items-center gap-1.5 font-bold">{r.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}{name}</p><p className="mt-1 break-words">{r.message}</p></div>))}</div>}
      </div>
      {!stats ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat href="/admin/guests?kind=all" icon={Users} label={t("Devices (all)")} value={stats.devices} hint={`${stats.active_7d} ${t("active in 7 days")}`} />
            <Stat href="/admin/guests?kind=installed" icon={Smartphone} label={t("Installed as app")} value={stats.installed} />
            <Stat href="/admin/guests?kind=push" icon={BellRing} label={t("Push on")} value={stats.push_on} hint={t("guests included")} />
            <Stat href="/admin/guests?kind=signed_in" icon={Mail} label={t("E-mail reachable")} value={stats.emailable} hint={`${stats.accounts} ${t("accounts")} · ${stats.guests} ${t("guest devices")}`} />
          </div>
          <div className="flex flex-wrap gap-2 text-xs"><Dot on={stats.channels.onesignal} label="OneSignal push" /><Dot on={!!stats.channels.email} label={stats.channels.email ? `E-mail (${stats.channels.email})` : "E-mail"} /><Dot on label="In-app popup + alarm" /></div>

          <div className="grid gap-6 lg:grid-cols-5">
            <section className="card card-pad lg:col-span-3">
              <h2 className="h-section flex items-center gap-2"><Megaphone className="h-5 w-5" /> {t("New alert")}</h2>
              <div className="mt-3 flex flex-wrap gap-2">{TEMPLATES.map((x) => <button key={x.title} onClick={() => { setSev(x.sev as any); setTitle(x.title); setBody(x.body); setSound(x.sev === "danger" ? "siren" : x.sev === "warning" ? "bell" : "beep"); }} className="chip border border-slate-200 text-slate-600 hover:bg-slate-50">{x.title}</button>)}</div>
              <label className="mt-3 block text-sm font-semibold text-slate-700">{t("Send to")}</label>
              <select value={city} onChange={(e) => setCity(e.target.value)} className="input mt-1 w-full">
                <option value="">{t("ALL cities")} ({stats.devices} {t("devices")})</option>
                {cities.map((c) => <option key={c.id} value={c.id}>{c.name} ({stats.by_city.find((x) => x.city === c.id)?.devices ?? 0} {t("devices")})</option>)}
                {stats.by_city.filter((x) => x.city !== "(no city chosen)" && !cities.some((c) => c.id === x.city)).map((x) => <option key={x.city} value={x.city}>{x.name ?? x.city} ({t("guest place")}, {x.devices} {t("devices")})</option>)}
              </select>
              <div className="mt-3 flex flex-wrap gap-2">{SEV.map((s) => <button key={s} onClick={() => setSev(s)} className={`chip border capitalize ${sev === s ? (s === "danger" ? "border-rose-500 bg-rose-50 text-rose-700" : s === "warning" ? "border-amber-500 bg-amber-50 text-amber-800" : "border-sky-500 bg-sky-50 text-sky-800") : "border-slate-200 text-slate-600"}`}>{s}</button>)}</div>
              <label className="mt-3 block text-sm font-semibold text-slate-700">{t("Title")}</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} className="input mt-1 w-full" />
              <label className="mt-3 block text-sm font-semibold text-slate-700">{t("Message")}</label>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={400} rows={3} className="input mt-1 w-full" />
              <p className="text-right text-[11px] text-slate-400">{body.length}/400</p>
              <div className="mt-2 flex flex-wrap items-center gap-2"><Volume2 className="h-4 w-4 text-slate-500" />{TONES.map((x) => <button key={x.id} onClick={() => setSound(x.id)} className={`chip border ${sound === x.id ? "border-sky-500 bg-sky-50 text-sky-800" : "border-slate-200 text-slate-600"}`}>{x.id}</button>)}
                <button className="btn-ghost" onClick={() => { unlockAudio(); playTone(sound, 3); }}>{t("Preview")}</button></div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-700">
                <label className="flex items-center gap-2"><input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} /> {t("Push (guests + users)")}</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={mail} onChange={(e) => setMail(e.target.checked)} /> {t("E-mail (accounts only)")}</label>
                <label className="flex items-center gap-2 opacity-70"><input type="checkbox" checked readOnly /> {t("Popup + alarm (always)")}</label>
              </div>
              <button className="btn-primary mt-4 w-full" disabled={!canSend || busy || title.length < 3 || body.length < 3} onClick={send}><Send className="h-4 w-4" /> {busy ? t("Sending...") : `${t("Send to")} ${cityName}`}</button>
              {!canSend && <p className="mt-2 text-xs text-amber-700">{t("Analysts can view counts but only officers and admins can send.")}</p>}
              {msg && <p className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">{msg}</p>}
            </section>

            <section className="card card-pad lg:col-span-2">
              <h2 className="h-section">{t("Devices by city")}</h2><p className="text-xs text-slate-500">{t("Tap a city to see its devices.")}</p>
              <div className="mt-3 max-h-96 overflow-auto"><table className="w-full text-sm"><thead className="text-left text-[11px] uppercase text-slate-400"><tr><th className="py-1">{t("City")}</th><th>{t("Devices")}</th><th>{t("App")}</th><th>{t("Push")}</th></tr></thead>
                <tbody>{stats.by_city.map((r) => <tr key={r.city} className="border-t border-slate-100 hover:bg-sky-50"><td className="py-1.5 font-medium"><Link className="text-sky-700 hover:underline" href={`/admin/guests?city=${encodeURIComponent(r.city === "(no city chosen)" ? "__none__" : r.city)}`}>{cities.find((c) => c.id === r.city)?.name ?? r.name ?? r.city}</Link></td><td>{r.devices}</td><td>{r.installed}</td><td>{r.push}</td></tr>)}
                  {stats.by_city.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-400">{t("No devices yet. They appear as people open the site.")}</td></tr>}</tbody></table></div>
            </section>
          </div>

          <section className="card card-pad">
            <h2 className="h-section">{t("Sent alerts")}</h2>
            <div className="mt-3 space-y-2">{hist.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-100 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2"><b>{h.title}</b><span className="text-xs text-slate-400">{new Date(h.created_at).toLocaleString()}</span></div>
                <p className="text-xs text-slate-500">{h.city_name} · {h.severity} · {h.inapp} {t("devices in city")} · {t("popup seen on")} {h.seen ?? 0} · push {h.push_sent} · e-mail {h.email_sent}</p>
                <Detail raw={h.detail} seen={h.seen ?? 0} />
              </div>))}
              {hist.length === 0 && <p className="py-4 text-center text-sm text-slate-400">{t("Nothing sent yet.")}</p>}</div>
          </section>
        </>
      )}
    </div>
  );
}

/** The server stores a small JSON note per send. Show it as plain sentences: green = worked, amber = still counting, red = what to fix. */
function Detail({ raw, seen }: { raw: string | null; seen: number }) {
  let d: any = null; try { d = raw ? JSON.parse(raw) : null; } catch {}
  const lines: { tone: "ok" | "wait" | "bad"; text: string }[] = [];
  if (seen > 0) lines.push({ tone: "ok", text: `Popup and alarm reached ${seen} device(s) with FloodSense open` });
  if (!d) return raw ? <p className="mt-1 break-words text-[11px] text-slate-400">{raw}</p> : lines.length ? <Lines lines={lines} /> : null;
  const os = d.onesignal;
  if (typeof os === "string") lines.push({ tone: "bad", text: `Push: ${os}` });
  else if (os) {
    const n = Number(os.delivered || 0);
    if (!os.ok) lines.push({ tone: "bad", text: `Push not accepted: ${os.errors || "nobody subscribed for this city yet"}` });
    else if (n > 0) lines.push({ tone: "ok", text: `Push delivered to ${n} device(s)${os.failed ? `, ${os.failed} failed` : ""}${os.clicked ? `, ${os.clicked} opened it` : ""}` });
    else if (os.state === "done") lines.push({ tone: "bad", text: "Push accepted by OneSignal but 0 devices received it: nobody is subscribed for this city, or the phones are offline." });
    else lines.push({ tone: "wait", text: "Push accepted by OneSignal. Counting the devices it reached..." });
  }
  if (d.email) lines.push({ tone: /^[1-9]/.test(d.email) && !d.email_error ? "ok" : "bad", text: `E-mail: ${d.email}${d.email_to ? ` (${d.email_to.join(", ")})` : ""}${d.email_error ? ` (${d.email_error})` : ""}` });
  if (d.error) lines.push({ tone: "bad", text: d.error });
  return <Lines lines={lines} />;
}
function Lines({ lines }: { lines: { tone: "ok" | "wait" | "bad"; text: string }[] }) {
  const col = { ok: "text-emerald-700", wait: "text-amber-700", bad: "text-rose-700" } as const;
  return <ul className="mt-1.5 space-y-0.5">{lines.map((l, i) => <li key={i} className={`flex items-start gap-1.5 text-[11px] leading-snug ${col[l.tone]}`}>{l.tone === "ok" ? <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0" /> : l.tone === "wait" ? <Loader2 className="mt-px h-3.5 w-3.5 shrink-0 animate-spin" /> : <XCircle className="mt-px h-3.5 w-3.5 shrink-0" />}<span className="break-words">{l.text}</span></li>)}</ul>;
}
