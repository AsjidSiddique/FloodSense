"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, MapPin, Trash2 } from "lucide-react";
import { City, Place } from "@/lib/api";
import { opsApi, useOps } from "@/lib/auth/ops";
import { dropCache } from "@/lib/api/cache";
import { useT } from "@/lib/i18n";
import PlaceSearch from "@/components/map/PlaceSearch";
import GuestCity from "@/components/features/GuestCity";

/** "My city": search a place, save it to the account, and it is restored every time the app opens. */
export default function MyCity({ compact = false, onChange }: { compact?: boolean; onChange?: (c: City | null) => void }) {
  const { actor, refresh } = useOps();
  const { t } = useT();
  const [mine, setMine] = useState<City[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => { if (actor) opsApi<City[]>("/api/my/cities").then(setMine).catch(() => {}); }, [actor]);
  useEffect(load, [load]);

  const save = async (p: Place) => {
    setBusy(true); setMsg(null);
    try {
      const r = await opsApi<{ city: City }>("/api/my/cities", { method: "POST", json: { name: p.name, province: p.province, lat: p.lat, lon: p.lon } });
      dropCache("/api/cities"); dropCache("rank:");
      setMsg({ ok: true, text: `${p.name} ${t("saved as your city. It will open automatically next time.")}` });
      refresh(); load(); onChange?.(r.city);
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  };
  const setHome = async (id: string) => { await opsApi("/api/ops/me", { method: "PATCH", json: { city_id: id } }); refresh(); };
  const remove = async (id: string) => { await opsApi(`/api/my/cities/${id}`, { method: "DELETE" }); dropCache("/api/cities"); dropCache("rank:"); refresh(); load(); onChange?.(null); };

  if (!actor) return <GuestCity compact={compact} onChange={onChange} />;     // no account: saved on this device, moved to the account on sign-in
  return (
    <div className={compact ? "" : "space-y-4"}>
      <PlaceSearch onPick={save} placeholder={t("Search your city or town...")} />
      {busy && <p className="mt-2 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> {t("Saving")}...</p>}
      {msg && <p role="status" className={`mt-2 rounded-xl px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{msg.text}</p>}
      {mine.length > 0 && (
        <ul className="mt-3 space-y-2">
          {mine.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
              <MapPin className={`h-4 w-4 shrink-0 ${actor?.city_id === c.id ? "text-sky-600" : "text-slate-300"}`} />
              <Link href={`/city/${c.id}`} className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-800">{c.name}</span><span className="block truncate text-xs text-slate-500">{c.province}{c.estimated_from ? ` · ${t("factors estimated from")} ${c.estimated_from}` : ""}</span></Link>
              {actor?.city_id === c.id ? <span className="chip bg-sky-100 text-sky-700"><Check className="h-3 w-3" /> {t("My city")}</span> : <button onClick={() => setHome(c.id)} className="btn-ghost !px-2.5 !py-1 text-xs">{t("Make my city")}</button>}
              <button onClick={() => remove(c.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={t("Remove")}><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
