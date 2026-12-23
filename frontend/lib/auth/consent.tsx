"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { MapPin, Camera, X } from "lucide-react";
import { useT } from "@/lib/i18n";

export type Kind = "location" | "photo";
type Rec = Partial<Record<Kind, string>>;     // kind -> ISO time the person agreed
const KEY = "fs-consent";
const read = (): Rec => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
type Ctx = { ask: (k: Kind) => Promise<boolean>; given: Rec; withdraw: (k: Kind) => void };
const C = createContext<Ctx>({ ask: async () => true, given: {}, withdraw: () => {} });
export const useConsent = () => useContext(C);

/** Asks once, in plain words, before location or photos are used. Minimum data: nothing is read until the person agrees. */
export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const [given, setGiven] = useState<Rec>({});
  const [open, setOpen] = useState<Kind | null>(null);
  const res = useRef<((v: boolean) => void) | null>(null);
  useEffect(() => setGiven(read()), []);
  const ask = useCallback((k: Kind) => new Promise<boolean>((ok) => {
    if (read()[k]) return ok(true);
    res.current = ok; setOpen(k);
  }), []);
  const close = (v: boolean) => {
    if (v && open) { const n = { ...read(), [open]: new Date().toISOString() }; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch {} setGiven(n); }
    setOpen(null); res.current?.(v); res.current = null;
  };
  const withdraw = (k: Kind) => { const n = { ...read() }; delete n[k]; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch {} setGiven(n); };
  const copy = open === "location"
    ? { icon: <MapPin className="h-6 w-6" />, h: t("Use your location?"), p: t("FloodSense uses your location only to show the nearest shelters, your flood risk and to place a report or patrol. It is not shared with other users. You can withdraw this any time in Account.") }
    : { icon: <Camera className="h-6 w-6" />, h: t("Send a photo?"), p: t("Your photo is used only to check for flooding and to support the report you send. Officers can see it; other citizens cannot. You can withdraw this any time in Account.") };
  return (
    <C.Provider value={{ ask, given, withdraw }}>
      {children}
      {open && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[3000] grid place-items-end bg-slate-900/50 p-3 sm:place-items-center" onClick={() => close(false)}>
          <div className="w-full max-w-md rounded-2xl !bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between"><span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-100 text-sky-700">{copy.icon}</span><button aria-label="Close" onClick={() => close(false)}><X className="h-5 w-5 text-slate-400" /></button></div>
            <h3 className="mt-3 text-lg font-bold text-slate-900">{copy.h}</h3>
            <p className="mt-1 text-sm text-slate-600">{copy.p}</p>
            <div className="mt-4 flex gap-2"><button className="btn-primary flex-1" onClick={() => close(true)}>{t("I agree")}</button><button className="btn-ghost flex-1" onClick={() => close(false)}>{t("Not now")}</button></div>
          </div>
        </div>)}
    </C.Provider>
  );
}
