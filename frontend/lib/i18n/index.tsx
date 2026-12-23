"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { UR } from "@/lib/i18n/translations/ur-part1";
import { UR2 } from "@/lib/i18n/translations/ur-part2";
import { UR3 } from "@/lib/i18n/translations/ur-part3";

export type Locale = "en" | "ur";
type Ctx = { locale: Locale; setLocale: (l: Locale) => void; t: (en: string) => string; rtl: boolean };
const C = createContext<Ctx>({ locale: "en", setLocale: () => {}, t: (s) => s, rtl: false });
export const useT = () => useContext(C);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setL] = useState<Locale>("en");
  useEffect(() => { const s = localStorage.getItem("fs-lang"); if (s === "ur" || s === "en") setL(s); }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ur" ? "rtl" : "ltr";
  }, [locale]);
  const setLocale = useCallback((l: Locale) => { localStorage.setItem("fs-lang", l); setL(l); }, []);
  const t = useCallback((en: string) => (locale === "ur" ? UR3[en] ?? UR2[en] ?? UR[en] ?? en : en), [locale]);
  return <C.Provider value={{ locale, setLocale, t, rtl: locale === "ur" }}>{children}</C.Provider>;
}
