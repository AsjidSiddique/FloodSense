"use client";
import { useEffect, useState } from "react";
import { BellRing, Download, MapPin, Volume2 } from "lucide-react";
import { City } from "@/lib/api";
import { getCities } from "@/lib/api/cities";
import { useT } from "@/lib/i18n";
import { usePwa } from "@/lib/pwa/pwa";
import { enablePush, pushAvailable } from "@/components/providers/PushInit";
import { getAlertCity, setAlertCity } from "@/lib/alerts/device";
import { getTone, playTone, setTone, TONES, Tone, unlockAudio } from "@/lib/alerts/sound";

/** For everyone, guests too: pick the city you want alerts for, switch on push, choose and test the alarm sound. */
export default function AlertSetup() {
  const { t } = useT();
  const pwa = usePwa();
  const [cities, setCities] = useState<City[]>([]);
  const [city, setCity] = useState<string>("");
  const [tone, setT] = useState<Tone>("siren");
  const [push, setPush] = useState<string | null>(null);
  const [stopper, setStopper] = useState<() => void>(() => () => {});

  useEffect(() => { getCities().then(setCities).catch(() => {}); setCity(getAlertCity() ?? ""); setT(getTone()); }, []);
  const pick = (id: string) => { setCity(id); setAlertCity(id || null); };
  const test = () => { unlockAudio(); stopper(); setStopper(() => playTone(tone, 5)); };
  const on = async () => { const ok = await enablePush(); setPush(ok ? t("Push alerts are ON for this device.") : t("Permission was not given. Allow notifications in the browser's site settings, then try again.")); };

  return (
    <section className="card card-pad">
      <h2 className="h-section flex items-center gap-2"><BellRing className="h-5 w-5" style={{ color: "var(--acc1)" }} /> {t("Flood alerts for my city")}</h2>
      <p className="muted mt-1">{t("No account needed. Pick a city and this device gets that city's alerts as a popup with an alarm sound, and as a phone notification when you switch it on.")}</p>

      <label className="mt-4 block text-sm font-semibold text-slate-700"><MapPin className="me-1 inline h-4 w-4" />{t("Alert city")}</label>
      <select value={city} onChange={(e) => pick(e.target.value)} className="input mt-1 w-full">
        <option value="">{t("Choose a city...")}</option>
        {cities.map((c) => <option key={c.id} value={c.id}>{c.name}{c.province ? `, ${c.province}` : ""}</option>)}
      </select>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-semibold text-slate-800">{t("Phone / browser notification")}</p>
          {pushAvailable
            ? <><button className="btn-primary mt-2" onClick={on} disabled={!city}><BellRing className="h-4 w-4" /> {t("Turn on push alerts")}</button>{!city && <p className="mt-1 text-xs text-amber-700">{t("Choose a city first.")}</p>}</>
            : <p className="mt-1 text-xs text-slate-500">{t("Push is not set up on this site yet. The popup alerts below still work while FloodSense is open.")}</p>}
          {push && <p className="mt-2 text-xs text-slate-600">{push}</p>}
          {!pwa.installed && <button className="btn-ghost mt-2" onClick={() => pwa.install()}><Download className="h-4 w-4" /> {t("Install app")}</button>}
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <p className="flex items-center gap-1 text-sm font-semibold text-slate-800"><Volume2 className="h-4 w-4" /> {t("Alarm sound")}</p>
          <div className="mt-2 flex flex-wrap gap-2">{TONES.map((x) => <button key={x.id} onClick={() => { setT(x.id); setTone(x.id); }} className={`chip border ${tone === x.id ? "border-sky-500 bg-sky-50 text-sky-800" : "border-slate-200 text-slate-600"}`}>{t(x.label)}</button>)}</div>
          <button className="btn-ghost mt-2" onClick={test}><Volume2 className="h-4 w-4" /> {t("Test sound")}</button>
          <p className="mt-2 text-[11px] leading-snug text-slate-500">{t("The alarm rings while FloodSense is open. When the app is closed, a phone notification uses your phone's own notification sound (browsers do not allow a custom ringtone).")}</p>
        </div>
      </div>
    </section>
  );
}
