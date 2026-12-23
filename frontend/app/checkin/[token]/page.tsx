"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Loader2, LogOut, QrCode } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { ErrorBox, Spinner } from "@/components/ui";

export default function CheckinPage() {
  const { token } = useParams<{ token: string }>();
  const { t } = useT();
  const { actor, ready } = useOps();
  const [s, setS] = useState<any>(null);
  const [people, setPeople] = useState(1);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [mine, setMine] = useState<any[]>([]);
  useEffect(() => { opsApi<any>(`/api/shelters/by-token/${token}`).then(setS).catch((e) => setErr(e.message)); }, [token, res]);
  useEffect(() => { if (actor) opsApi<any[]>("/api/my/checkins").then(setMine).catch(() => {}); }, [actor, res]);
  const open = mine.find((c) => c.token === token && !c.checked_out_at);

  const go = async (out = false) => {
    setBusy(true); setErr(null);
    try { setRes(await opsApi(`/api/${out ? "checkout" : "checkin"}/${token}`, { method: "POST", json: out ? undefined : { people } })); if (out) setRes({ out: true }); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  if (!ready || (!s && !err)) return <Spinner />;
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="card card-pad text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sky-100 text-sky-600"><QrCode className="h-7 w-7" /></span>
        {s && <><h1 className="mt-3 text-xl font-bold text-slate-900">{s.name}</h1><p className="muted">{s.occupancy}/{s.capacity} · {s.capacity - s.occupancy} {t("places free")}</p></>}
        {err && <div className="mt-4 text-start"><ErrorBox message={err} /></div>}
        {!actor && <p className="mt-4 text-sm text-slate-600">{t("Sign in (or pick a role in the top bar) to check in.")}</p>}
        {actor && s && !res && !open && (
          <div className="mt-5 space-y-3">
            <label className="block text-sm font-semibold text-slate-700">{t("How many people are with you?")}
              <div className="mt-2 flex items-center justify-center gap-4"><button className="h-10 w-10 rounded-xl bg-slate-100 text-lg font-bold" onClick={() => setPeople(Math.max(1, people - 1))}>−</button><b className="w-8 text-2xl">{people}</b><button className="h-10 w-10 rounded-xl bg-slate-100 text-lg font-bold" onClick={() => setPeople(Math.min(40, people + 1))}>+</button></div></label>
            <button onClick={() => go()} disabled={busy} className="btn-primary w-full">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} {t("Check in")}</button>
          </div>
        )}
        {open && !res && <button onClick={() => go(true)} disabled={busy} className="btn-ghost mt-5 w-full"><LogOut className="h-4 w-4" /> {t("Check out")} ({open.people})</button>}
        {res?.shelter && <p className="mt-5 rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">{t("You are checked in")}. {res.occupancy}/{res.capacity}.</p>}
        {res?.out && <p className="mt-5 rounded-xl bg-slate-100 p-3 font-semibold text-slate-700">{t("You are checked out")}.</p>}
      </div>
    </div>
  );
}
