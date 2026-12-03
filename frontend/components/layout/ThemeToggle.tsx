"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Monitor, Moon, SlidersHorizontal, Sun } from "lucide-react";
import { Mode, useMode } from "@/lib/settings/mode";
import { useT } from "@/lib/i18n";

const OPTS: { m: Mode; label: string; Icon: typeof Sun }[] = [
  { m: "light", label: "Light", Icon: Sun }, { m: "dark", label: "Dark", Icon: Moon }, { m: "system", label: "System", Icon: Monitor },
];

/** Top-bar control: quick switch between Light, Dark and System, plus a link to full Settings. */
export default function ThemeToggle() {
  const { mode, resolved, setMode } = useMode();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, []);
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label={t("Appearance")} title={t("Appearance")}
        className="relative grid h-10 w-10 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-sky-300 hover:text-sky-700">
        <Sun className={`absolute h-5 w-5 transition-all duration-500 ${resolved === "dark" ? "-rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"}`} />
        <Moon className={`absolute h-5 w-5 transition-all duration-500 ${resolved === "dark" ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-0 opacity-0"}`} />
      </button>
      {open && (
        <div role="menu" className="absolute end-0 z-50 mt-2 w-56 animate-pop rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl">
          <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">{t("Appearance")}</p>
          {OPTS.map(({ m, label, Icon }) => (
            <button key={m} role="menuitemradio" aria-checked={mode === m} onClick={() => { setMode(m); setOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${mode === m ? "bg-sky-50 text-sky-800" : "text-slate-700 hover:bg-slate-50"}`}>
              <Icon className="h-4 w-4" /> {t(label)} {mode === m && <Check className="ms-auto h-4 w-4" />}
            </button>
          ))}
          <div className="my-1 border-t border-slate-100" />
          <Link href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"><SlidersHorizontal className="h-4 w-4" /> {t("More settings")}</Link>
        </div>
      )}
    </div>
  );
}
