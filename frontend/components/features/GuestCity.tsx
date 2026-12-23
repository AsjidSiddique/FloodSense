"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, MapPin, Trash2 } from "lucide-react";
import { City, Place } from "@/lib/api";
import { getCities } from "@/lib/api/cities";
import { useT } from "@/lib/i18n";
import PlaceSearch from "@/components/map/PlaceSearch";
import { chooseCityById, chooseCityForGuest, guestPlaces, removeGuestPlace } from "@/lib/alerts/guest";
import { useAlertCity } from "@/lib/alerts/device";

/** Quick one-tap cities + search any town. Works with no account. */
export function CityChoice({ onChosen, quick = 8 }: { onChosen?: (c: City) => void; quick?: number }) {
  const { t } = useT();
  const [list, setList] = useState<City[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { getCities().then(setList).catch(() => {}); }, []);
  const pickPlace = async (p: Place) => { setBusy(true); setErr(null); try { onChosen?.(await chooseCityForGuest(p)); } catch (e: any) { setErr(e.message); } setBusy(false); };
  const pickCity = (c: City) => { chooseCityById(c.id); onChosen?.(c); };
  return (
    <div>
      {list.length > 0 && <div className="mb-3 flex flex-wrap gap-2">{list.filter((c) => !c.custom).slice(0, quick).map((c) => (
        <button key={c.id} onClick={() => pickCity(c)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50">{c.name}</button>
      ))}</div>}
      <PlaceSearch onPick={pickPlace} placeholder={t("Or search your town...")} />
      {busy && <p className="mt-2 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> {t("Saving")}...</p>}
      {err && <p role="alert" className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
    </div>
  );
}

/** "My city" for someone who is not signed in: saved on this device, no account needed. */
export default function GuestCity({ compact = false, onChange }: { compact?: boolean; onChange?: (c: City | null) => void }) {
  const { t } = useT();
  const current = useAlertCity();
  const [mine, setMine] = useState<City[]>([]);
  const [all, setAll] = useState<City[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(() => { guestPlaces().then(setMine).catch(() => {}); getCities().then(setAll).catch(() => {}); }, []);
  useEffect(load, [load, current]);
  const cur = all.find((c) => c.id === current);
  const chosen = (c: City) => { setMsg(`${c.name} ${t("saved on this device.")}`); load(); onChange?.(c); };
  return (
    <div className="space-y-3">
      {cur && !compact && <p className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-sky-600" /><span className="font-semibold text-slate-800">{cur.name}</span><span className="chip bg-sky-100 text-sky-700"><Check className="h-3 w-3" /> {t("My city")}</span></p>}
      <CityChoice onChosen={chosen} quick={compact ? 0 : 8} />
      {msg && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</p>}
      {mine.length > 0 && !compact && (
        <ul className="space-y-2">{mine.map((c) => (
          <li key={c.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            <MapPin className={`h-4 w-4 shrink-0 ${current === c.id ? "text-sky-600" : "text-slate-300"}`} />
            <Link href={`/city/${c.id}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{c.name}</Link>
            {current !== c.id && <button onClick={() => { chooseCityById(c.id); onChange?.(c); }} className="btn-ghost !px-2.5 !py-1 text-xs">{t("Make my city")}</button>}
            <button onClick={async () => { await removeGuestPlace(c.id); load(); onChange?.(null); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={t("Remove")}><Trash2 className="h-4 w-4" /></button>
          </li>))}</ul>
      )}
      <p className="text-xs text-slate-500">{t("No account needed: your city is saved on this device and gets flood alerts and notifications.")} <Link href="/login?mode=register" className="font-semibold text-sky-600 hover:underline">{t("Sign in")}</Link> {t("only if you want e-mail alerts or to keep it on all your devices. Your saved places move to your account.")}</p>
    </div>
  );
}
