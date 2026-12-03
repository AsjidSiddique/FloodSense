"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BellRing, Check, MapPin, X } from "lucide-react";
import { City } from "@/lib/api";
import { useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { getAlertCity } from "@/lib/alerts/device";
import { enablePush, pushAvailable } from "@/components/providers/PushInit";
import { CityChoice } from "@/components/features/GuestCity";

const KEY = "fs-welcome";

/** First visit, no account needed: choose your city (and optionally switch on notifications). Saved on this device. */
export default function GuestWelcome() {
  const { t } = useT();
  const { actor, ready } = useOps();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [city, setCity] = useState<City | null>(null);
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || path.startsWith("/login") || path.startsWith("/auth") || path.startsWith("/admin") || path.startsWith("/offline")) return;
    try { if (localStorage.getItem(KEY) || getAlertCity() || actor?.city_id) return; } catch { return; }
    const id = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(id);
  }, [ready, actor?.city_id, path]);

  const close = (why: string) => { try { localStorage.setItem(KEY, why); } catch {} setOpen(false); };
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-end bg-slate-900/50 p-0 backdrop-blur-sm sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label={t("Choose your city")}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-600"><MapPin className="h-4 w-4" /> FloodSense</p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">{city ? t("You are set") : t("Which city do you want to watch?")}</h2>
          </div>
          <button onClick={() => close("skip")} aria-label={t("Skip for now")} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        {!city ? (
          <>
            <p className="mb-4 mt-2 text-sm text-slate-600">{t("Pick your city to see its flood risk and get its alerts. No account needed: it is saved on this device.")}</p>
            <CityChoice onChosen={setCity} />
            <button onClick={() => close("skip")} className="mt-4 text-sm font-semibold text-slate-500 hover:text-slate-800">{t("Skip for now")}</button>
          </>
        ) : (
          <>
            <p className="mt-2 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800"><Check className="h-4 w-4" /> {city.name} {t("saved on this device.")}</p>
            {pushAvailable && <div className="mt-4 rounded-2xl border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-800">{t("Get flood alerts as notifications?")}</p>
              <p className="mt-1 text-xs text-slate-500">{t("Works even when the app is closed. You can change this any time in Settings.")}</p>
              <button className="btn-primary mt-3" onClick={async () => { const ok = await enablePush(); setPushMsg(ok ? t("Notifications are ON for this device.") : t("Permission was not given. You can allow it later in Settings.")); }}><BellRing className="h-4 w-4" /> {t("Turn on notifications")}</button>
              {pushMsg && <p role="status" className="mt-2 text-sm text-slate-700">{pushMsg}</p>}
            </div>}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button className="btn-primary" onClick={() => { close("done"); window.location.reload(); }}>{t("Continue")}</button>
              <Link href="/login?mode=register" onClick={() => close("done")} className="text-sm font-semibold text-sky-600 hover:underline">{t("Sign in for e-mail alerts")}</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
