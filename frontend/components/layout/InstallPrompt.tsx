"use client";
import { useEffect, useState } from "react";
import { BellRing, CloudOff, Download, MapPinned, Share, SquarePlus, WifiOff, X, Zap, RefreshCw } from "lucide-react";
import { usePwa } from "@/lib/pwa/pwa";
import { useT } from "@/lib/i18n";

/** First-load "Install FloodSense" card, offline banner and update toast. */
export default function InstallPrompt() {
  const p = usePwa();
  const { t } = useT();
  const [step, setStep] = useState<"install" | "notify">("install");
  const [busy, setBusy] = useState(false);

  const doInstall = async () => {
    setBusy(true);
    const r = await p.install();
    setBusy(false);
    if (r === "accepted") { if (p.notif === "default") setStep("notify"); else p.closePrompt(true); }
  };
  // installed through the browser menu while the card is open
  useEffect(() => { if (p.installed && p.promptOpen && step === "install") { if (p.notif === "default") setStep("notify"); else p.closePrompt(true); } }, [p.installed]); // eslint-disable-line react-hooks/exhaustive-deps
  const askNotif = async () => { setBusy(true); await p.enableNotifications(); setBusy(false); p.closePrompt(true); };

  return (
    <>
      {/* offline + update toasts */}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-3 print:hidden">
        {!p.online && <div role="status" className="pointer-events-auto flex animate-pop items-center gap-2 rounded-full bg-slate-900/95 px-4 py-2 text-sm font-semibold text-white shadow-xl"><WifiOff className="h-4 w-4 text-amber-300" /> {t("You are offline. Saved pages still work.")}</div>}
        {p.updateReady && <button onClick={p.applyUpdate} className="pointer-events-auto flex animate-pop items-center gap-2 rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xl"><RefreshCw className="h-4 w-4" /> {t("New version ready. Tap to update.")}</button>}
      </div>

      {p.promptOpen && (!p.installed || step === "notify") && (
        <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[45] p-3 sm:inset-x-auto sm:end-5 sm:w-[400px] lg:bottom-5 print:hidden" role="dialog" aria-label={t("Install FloodSense")}>
          <div className="animate-sheet relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-ink-900 via-ink-800 to-sky-900 p-5 text-white shadow-2xl">
            <div className="pointer-events-none absolute -end-10 -top-10 h-40 w-40 rounded-full bg-sky-400/30 blur-3xl" />
            <button onClick={() => p.closePrompt(false)} className="absolute end-3 top-3 rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white" aria-label={t("Close")}><X className="h-4 w-4" /></button>

            {step === "install" ? (
              <>
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/icons/icon-192.png" alt="" className="h-14 w-14 animate-floaty rounded-2xl shadow-lg ring-2 ring-white/30" />
                  <div><p className="text-lg font-bold leading-tight">{t("Install FloodSense")}</p><p className="text-sm text-sky-200/90">{t("Get flood warnings like a real app")}</p></div>
                </div>
                <ul className="mt-4 grid gap-2 text-sm text-sky-50/95">
                  <li className="flex items-center gap-2.5"><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/10"><Zap className="h-4 w-4 text-amber-300" /></span>{t("Opens instantly from your home screen")}</li>
                  <li className="flex items-center gap-2.5"><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/10"><CloudOff className="h-4 w-4 text-emerald-300" /></span>{t("Works offline: shelters, emergency numbers, your plan")}</li>
                  <li className="flex items-center gap-2.5"><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/10"><BellRing className="h-4 w-4 text-rose-300" /></span>{t("Flood alerts as phone notifications")}</li>
                </ul>
                {p.canInstall ? (
                  <button onClick={doInstall} disabled={busy} className="btn-shine mt-5 w-full rounded-2xl bg-gradient-to-r from-sky-400 to-blue-500 px-4 py-3 text-base font-bold text-white shadow-glow"><Download className="me-2 inline h-5 w-5" />{t("Install app")}</button>
                ) : p.ios ? (
                  <div className="mt-4 rounded-2xl bg-white/10 p-3.5 text-sm leading-relaxed">
                    <p className="font-semibold">{t("To install on iPhone or iPad:")}</p>
                    <p className="mt-1.5 flex items-center gap-2">1. {t("Tap")} <Share className="h-5 w-5 text-sky-300" /> {t("Share in Safari")}</p>
                    <p className="mt-1 flex items-center gap-2">2. {t("Choose")} <SquarePlus className="h-5 w-5 text-sky-300" /> {t("Add to Home Screen")}</p>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl bg-white/10 p-3.5 text-sm leading-relaxed"><p className="flex items-start gap-2"><MapPinned className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />{t("Open your browser menu (⋮ or the address-bar icon) and choose Install app or Add to Home screen.")}</p></div>
                )}
                <div className="mt-3 flex items-center justify-between text-xs text-sky-200/80">
                  <button onClick={() => p.closePrompt(false)} className="rounded-lg px-2 py-1 hover:bg-white/10">{t("Not now")}</button>
                  <button onClick={() => p.closePrompt(true)} className="rounded-lg px-2 py-1 hover:bg-white/10">{t("Don't ask again")}</button>
                </div>
              </>
            ) : (
              <div className="text-center">
                <span className="mx-auto grid h-14 w-14 animate-pop place-items-center rounded-2xl bg-emerald-400/20 text-emerald-300"><BellRing className="h-7 w-7" /></span>
                <p className="mt-3 text-lg font-bold">{t("Installed! Turn on alerts?")}</p>
                <p className="mt-1 text-sm text-sky-200/90">{t("Get a notification the moment an officer approves a flood warning for your area.")}</p>
                <button onClick={askNotif} disabled={busy} className="btn-shine mt-4 w-full rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 px-4 py-3 font-bold text-white">{t("Turn on notifications")}</button>
                <button onClick={() => p.closePrompt(true)} className="mt-2 text-xs text-sky-200/80 hover:underline">{t("Maybe later")}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
