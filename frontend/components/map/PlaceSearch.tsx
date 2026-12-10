"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { api, Place } from "@/lib/api";

/** Type a place name in Pakistan, pick a result. Built-in list answers instantly; internet results are added when available. */
export default function PlaceSearch({ onPick, placeholder = "Search a city or town in Pakistan...", autoFocus = false, className = "" }: {
  onPick: (p: Place) => void; placeholder?: string; autoFocus?: boolean; className?: string;
}) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [empty, setEmpty] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); setEmpty(false); return; }
    const id = ++seq.current;
    setBusy(true);
    const h = setTimeout(() => {
      api<Place[]>(`/api/geocode?q=${encodeURIComponent(q.trim())}`)
        .then((r) => { if (id === seq.current) { setRes(r); setEmpty(r.length === 0); setOpen(true); } })
        .catch(() => { if (id === seq.current) { setRes([]); setEmpty(true); } })
        .finally(() => { if (id === seq.current) setBusy(false); });
    }, 250);
    return () => clearTimeout(h);
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div ref={box} className={`relative ${className}`}>
      <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input className="field ps-9 pe-9" value={q} autoFocus={autoFocus} onChange={(e) => setQ(e.target.value)} onFocus={() => res.length && setOpen(true)} placeholder={placeholder} aria-label="Search a place" />
      {busy && <Loader2 className="absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />}
      {open && q.trim().length >= 2 && (
        <ul className="absolute start-0 top-full z-[60] mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-2xl backdrop-blur-none">
          {res.map((p, i) => (
            <li key={`${p.name}-${p.lat}-${i}`}>
              <button type="button" onClick={() => { onPick(p); setOpen(false); setQ(""); setRes([]); }} className="flex w-full items-center gap-3 px-3 py-2.5 text-start hover:bg-sky-50">
                <MapPin className="h-4 w-4 shrink-0 text-sky-500" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-800">{p.name}</span><span className="block truncate text-xs text-slate-500">{[p.detail, p.province].filter(Boolean).join(", ")} · {p.lat.toFixed(2)}, {p.lon.toFixed(2)}</span></span>
              </button>
            </li>
          ))}
          {empty && !busy && <li className="px-3 py-3 text-sm text-slate-500">No place found. Try another spelling.</li>}
        </ul>
      )}
    </div>
  );
}
