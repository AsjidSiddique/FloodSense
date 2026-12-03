"use client";
import { useState } from "react";
import { disableFcm, enableFcm, fcmConfigured, fcmRegistered } from "@/lib/pwa/fcm";
import { opsApi } from "@/lib/auth/ops";
import { BellRing, Check, Download, Languages, Monitor, Moon, RotateCcw, Sparkles, Sun, WifiOff } from "lucide-react";
import { BgLevel, Mode, useMode } from "@/lib/settings/mode";
import { useT } from "@/lib/i18n";
import { usePwa } from "@/lib/pwa/pwa";
import { useOps } from "@/lib/auth/ops";
import { PageHead } from "@/components/ui";
import AlertSetup from "@/components/features/AlertSetup";

/** Tiny mock of the app in either palette, used as the preview on each appearance card. */
function Preview({ dark, auto }: { dark?: boolean; auto?: boolean }) {
  const pane = (d: boolean, half?: boolean) => (
    <div className="relative h-full" style={{ width: half ? "50%" : "100%", background: d ? "linear-gradient(160deg,#0b1220,#0f1c36)" : "linear-gradient(160deg,#f3f8ff,#e0f2fe)" }}>
      <div className="absolute inset-y-0 start-0 w-[22%]" style={{ background: "#0a1530" }} />
      <div className="absolute start-[27%] top-2 h-2 w-[30%] rounded-full" style={{ background: d ? "#7dd3fc" : "#0284c7" }} />
      <div className="absolute end-2 start-[27%] top-6 h-[34%] rounded-lg" style={{ background: d ? "rgba(15,24,44,.85)" : "#fff", border: `1px solid ${d ? "rgba(148,163,184,.25)" : "#e2e8f0"}` }}>
        <div className="m-1.5 h-1.5 w-[60%] rounded-full" style={{ background: d ? "#cbd5e8" : "#0f172a" }} /><div className="mx-1.5 h-1 w-[40%] rounded-full" style={{ background: d ? "#64748b" : "#94a3b8" }} />
      </div>
      <div className="absolute bottom-2 end-2 start-[27%] flex gap-1.5">{[0, 1].map((i) => <div key={i} className="h-5 flex-1 rounded-md" style={{ background: d ? "rgba(15,24,44,.85)" : "#fff", border: `1px solid ${d ? "rgba(148,163,184,.25)" : "#e2e8f0"}` }}><div className="m-1 h-1.5 w-1/2 rounded-full" style={{ background: i ? "#10b981" : "#f59e0b" }} /></div>)}</div>
    </div>
  );
  return <div className="flex h-24 overflow-hidden rounded-xl ring-1 ring-black/10" dir="ltr">{auto ? <>{pane(false, true)}{pane(true, true)}</> : pane(!!dark)}</div>;
}

export default function SettingsPage() {
  const { t, locale, setLocale } = useT();
  const { mode, setMode, resolved, bg, setBg, reset } = useMode();
  const pwa = usePwa();
  const { actor, demo } = useOps();
  const [fcmMsg, setFcmMsg] = useState<string | null>(null);
  const [fcmOn, setFcmOn] = useState(fcmRegistered());

  const modes: { m: Mode; label: string; desc: string; Icon: typeof Sun; prev: React.ReactNode }[] = [
    { m: "light", label: "Light", desc: "Bright and clear, best in daylight", Icon: Sun, prev: <Preview /> },
    { m: "dark", label: "Dark", desc: "Easier on the eyes at night, saves battery on OLED", Icon: Moon, prev: <Preview dark /> },
    { m: "system", label: "System", desc: "Follows your device setting automatically", Icon: Monitor, prev: <Preview auto /> },
  ];
  const bgs: { b: BgLevel; label: string; desc: string }[] = [
    { b: "full", label: "Full", desc: "Waves, rain, ripples and particles" },
    { b: "lite", label: "Lite", desc: "Colour and scenes, no moving particles" },
    { b: "off", label: "Off", desc: "Plain background (fastest, calmest)" },
  ];
  const Sel = ({ on }: { on: boolean }) => <span className={`grid h-5 w-5 place-items-center rounded-full border-2 transition ${on ? "border-transparent text-white" : "border-slate-300"}`} style={on ? { background: "linear-gradient(135deg,var(--acc1),var(--acc2))" } : undefined}>{on && <Check className="h-3 w-3" />}</span>;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("Settings")} subtitle={t("Choose how FloodSense looks and behaves on this device. Saved automatically.")} />

      <AlertSetup />

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><Sun className="h-5 w-5" style={{ color: "var(--acc1)" }} /> {t("Appearance")}</h2>
        <p className="muted mt-1">{t("Now showing")}: <b>{resolved === "dark" ? t("Dark") : t("Light")}</b></p>
        <div role="radiogroup" aria-label={t("Appearance")} className="mt-4 grid gap-4 sm:grid-cols-3">
          {modes.map(({ m, label, desc, Icon, prev }) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={`lift rounded-2xl border-2 p-3 text-start transition ${mode === m ? "border-[color:var(--acc1)] shadow-lg" : "border-slate-200 hover:border-slate-300"}`}>
              {prev}
              <div className="mt-3 flex items-center justify-between gap-2"><span className="flex items-center gap-2 font-bold text-slate-900"><Icon className="h-4 w-4" /> {t(label)}</span><Sel on={mode === m} /></div>
              <p className="mt-1 text-xs text-slate-500">{t(desc)}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><Sparkles className="h-5 w-5" style={{ color: "var(--acc1)" }} /> {t("Animated background")}</h2>
        <p className="muted mt-1">{t("Each screen has its own animated scene. Reduce it on slow phones or to save battery. Your device's reduce-motion setting is always respected.")}</p>
        <div role="radiogroup" className="mt-4 grid gap-3 sm:grid-cols-3">
          {bgs.map(({ b, label, desc }) => (
            <button key={b} role="radio" aria-checked={bg === b} onClick={() => setBg(b)} className={`rounded-2xl border-2 p-4 text-start transition ${bg === b ? "border-[color:var(--acc1)] shadow-md" : "border-slate-200 hover:border-slate-300"}`}>
              <div className="flex items-center justify-between"><span className="font-bold text-slate-900">{t(label)}</span><Sel on={bg === b} /></div>
              <p className="mt-1 text-xs text-slate-500">{t(desc)}</p>
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card card-pad">
          <h2 className="h-section flex items-center gap-2"><Languages className="h-5 w-5" style={{ color: "var(--acc1)" }} /> {t("Language")}</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {([["en", "English"], ["ur", "اردو"]] as const).map(([l, n]) => (
              <button key={l} onClick={() => setLocale(l)} className={`flex items-center justify-between rounded-2xl border-2 p-4 font-bold text-slate-900 transition ${locale === l ? "border-[color:var(--acc1)] shadow-md" : "border-slate-200 hover:border-slate-300"}`}>{n}<Sel on={locale === l} /></button>
            ))}
          </div>
          <p className="muted mt-3">{t("Urdu switches the whole layout to right-to-left.")}</p>
        </section>

        <section className="card card-pad">
          <h2 className="h-section flex items-center gap-2"><BellRing className="h-5 w-5" style={{ color: "var(--acc1)" }} /> {t("App and notifications")}</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center justify-between gap-3">
              <span className="text-slate-700">{t("Installed as an app")}</span>
              {pwa.installed ? <span className="chip bg-emerald-100 text-emerald-800"><Check className="h-3.5 w-3.5" /> {t("Installed")}</span> : <button onClick={() => (pwa.canInstall ? pwa.install() : pwa.openPrompt())} className="btn-primary px-3 py-1.5"><Download className="h-4 w-4" /> {t("Install app")}</button>}
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="text-slate-700">{t("Alert notifications")}</span>
              {pwa.notif === "granted" ? <span className="chip bg-emerald-100 text-emerald-800"><Check className="h-3.5 w-3.5" /> {t("On")}</span>
                : pwa.notif === "denied" ? <span className="chip bg-amber-100 text-amber-800">{t("Blocked in browser settings")}</span>
                : pwa.notif === "unsupported" ? <span className="chip bg-slate-100 text-slate-500">{t("Not supported here")}</span>
                : <button onClick={pwa.enableNotifications} className="btn-primary px-3 py-1.5">{t("Turn on notifications")}</button>}
            </li>
            <li className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-slate-700">{t("Firebase push (this device)")}</span>
              {!fcmConfigured ? <span className="chip bg-slate-100 text-slate-500">{t("Not configured")}</span>
                : !actor ? <span className="chip bg-slate-100 text-slate-500">{t("Sign in first")}</span>
                : fcmOn ? <span className="flex gap-2"><span className="chip bg-emerald-100 text-emerald-800"><Check className="h-3.5 w-3.5" /> {t("On")}</span>
                    <button className="btn-ghost px-3 py-1.5" onClick={async () => { try { await opsApi("/api/push/test", { method: "POST" }); setFcmMsg(t("Test sent. It should appear in a few seconds.")); } catch (e: any) { setFcmMsg(e.message); } }}>{t("Send test push")}</button>
                    <button className="btn-ghost px-3 py-1.5" onClick={async () => { await disableFcm(); setFcmOn(false); }}>{t("Turn off")}</button></span>
                : <button className="btn-primary px-3 py-1.5" onClick={async () => { const r = await enableFcm(); setFcmMsg(r.message); setFcmOn(r.ok); }}>{t("Turn on notifications")}</button>}
            </li>
            {fcmMsg && <li className="rounded-lg bg-sky-50 p-2.5 text-xs text-sky-900">{fcmMsg}</li>}
            <li className="flex items-center justify-between gap-3"><span className="text-slate-700">{t("Connection")}</span>{pwa.online ? <span className="chip bg-emerald-100 text-emerald-800">{t("Online")}</span> : <span className="chip bg-amber-100 text-amber-800"><WifiOff className="h-3.5 w-3.5" /> {t("Offline")}</span>}</li>
            <li className="flex items-center justify-between gap-3"><span className="text-slate-700">{t("Signed in as")}</span><span className="font-semibold text-slate-900">{actor ? `${actor.name.split(" (")[0]} · ${actor.role}` : t("Guest (not signed in)")}{demo ? "" : ""}</span></li>
          </ul>
        </section>
      </div>

      <div className="flex justify-end"><button onClick={reset} className="btn-ghost"><RotateCcw className="h-4 w-4" /> {t("Reset appearance")}</button></div>
    </div>
  );
}
