"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, MapPin, Search } from "lucide-react";

export type PaletteItem = { label: string; href: string; group: string; icon?: any; hint?: string };

export default function CommandPalette({ open, onClose, items }: { open: boolean; onClose: () => void; items: PaletteItem[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setQ(""); setI(0); setTimeout(() => ref.current?.focus(), 30); } }, [open]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const r = s ? items.filter((x) => `${x.label} ${x.group} ${x.hint ?? ""}`.toLowerCase().includes(s)) : items;
    return r.slice(0, 40);
  }, [q, items]);
  useEffect(() => setI(0), [q]);

  if (!open) return null;
  const go = (it?: PaletteItem) => { if (!it) return; onClose(); router.push(it.href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setI((v) => Math.min(list.length - 1, v + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI((v) => Math.max(0, v - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); go(list[i]); }
    else if (e.key === "Escape") onClose();
  };
  return (
    <div className="no-print fixed inset-0 z-[60] grid place-items-start justify-items-center bg-slate-950/50 px-4 pt-[12vh] backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()} onKeyDown={onKey}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-4"><Search className="h-5 w-5 text-slate-400" /><input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pages and cities..." className="h-14 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400" /><kbd className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">ESC</kbd></div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-400">No results</li>}
          {list.map((it, idx) => { const Icon = it.icon ?? MapPin; return (
            <li key={it.group + it.href}><button onMouseEnter={() => setI(idx)} onClick={() => go(it)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${idx === i ? "bg-sky-50 text-sky-900" : "text-slate-700"}`}>
              <Icon className={`h-4 w-4 ${idx === i ? "text-sky-600" : "text-slate-400"}`} /><span className="flex-1 font-medium">{it.label}</span><span className="text-xs text-slate-400">{it.group}</span>{idx === i && <CornerDownLeft className="h-3.5 w-3.5 text-sky-500" />}</button></li>); })}
        </ul>
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-400"><span>Up/Down to move, Enter to open</span><span>Ctrl/Cmd + K</span></div>
      </div>
    </div>
  );
}
