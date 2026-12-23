"use client";
import { useT } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { dropCache } from "@/lib/api/cache";
import { ChevronDown, MapPin, Plus, Trash2 } from "lucide-react";
import { City, Place } from "@/lib/api";
import { opsApi, useOps } from "@/lib/auth/ops";
import MapView from "@/components/map/MapView";
import PlaceSearch from "@/components/map/PlaceSearch";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";

type Row = City & { owner_name?: string | null; owner_id?: string | null };
type Data = { presets: Row[]; custom: Row[]; factors: { key: string; label: string; group: string }[] };

export default function CitiesAdmin() {
  const { t } = useT();
  const { is } = useOps();
  const canEdit = is("admin", "analyst"), canDelete = is("admin");
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pick, setPick] = useState<Place | null>(null);
  const [prov, setProv] = useState("");
  const [lvl, setLvl] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(() => { dropCache("/api/cities"); dropCache("rank:"); opsApi<Data>("/api/admin/cities").then(setD).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);

  const add = async () => {
    if (!pick) return;
    try {
      const c = await opsApi<City>("/api/admin/cities", { method: "POST", json: { name: pick.name, province: prov || pick.province, lat: pick.lat, lon: pick.lon, monsoon_level: lvl || undefined } });
      setMsg(`${c.name} added. Its factor scores were copied from ${c.estimated_from ?? "the nearest preset"}: edit them below if you have better data.`);
      setPick(null); setProv(""); setLvl(""); setOpen(c.id); load();
    } catch (e: any) { setMsg(e.message); }
  };
  const patch = async (id: string, body: object, ok = "Saved.") => { try { await opsApi(`/api/admin/cities/${id}`, { method: "PATCH", json: body }); setMsg(ok); load(); } catch (e: any) { setMsg(e.message); } };
  const del = async (c: Row) => { if (!confirm(`Remove ${c.name} from the list?`)) return; try { await opsApi(`/api/admin/cities/${c.id}`, { method: "DELETE" }); setMsg(`${c.name} removed.`); load(); } catch (e: any) { setMsg(e.message); } };
  const markers = useMemo(() => d ? [...d.presets.map((c) => ({ lat: c.lat, lon: c.lon, color: "#64748b", radius: 11, label: `${c.name} (preset)` })), ...d.custom.map((c) => ({ lat: c.lat, lon: c.lon, color: c.owner_id ? "#a855f7" : "#0ea5e9", radius: 15, label: `${c.name}${c.owner_id ? " (private)" : ""}` })),
    ...(pick ? [{ lat: pick.lat, lon: pick.lon, color: "#e11d48", radius: 18, pulse: true, label: pick.name }] : [])] : [], [d, pick]);

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!d) return <Spinner />;
  const groups = Array.from(new Set(d.factors.map((f) => f.group)));
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("Cities")} subtitle={t("Search any place in Pakistan and add it to the risk list. New places start with the factor scores of the nearest preset city; edit them when you have better data.")} />
      {msg && <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900">{msg}</div>}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-2">
          {canEdit && (
            <div className="card card-pad">
              <h2 className="h-section flex items-center gap-2"><Plus className="h-5 w-5 text-sky-600" /> {t("Add a city")}</h2>
              <div className="mt-3"><PlaceSearch onPick={(p) => { setPick(p); setProv(p.province); }} /></div>
              {pick && (
                <div className="mt-4 space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4">
                  <p className="flex items-center gap-2 font-bold text-slate-900"><MapPin className="h-4 w-4 text-rose-500" /> {pick.name}<span className="text-xs font-normal text-slate-500">{pick.lat.toFixed(3)}, {pick.lon.toFixed(3)}</span></p>
                  <input className="field" value={prov} onChange={(e) => setProv(e.target.value)} placeholder={t("Province")} />
                  <select className="field" value={lvl} onChange={(e) => setLvl(e.target.value)}><option value="">{t("Monsoon level: same as nearest preset")}</option>{["Low", "Medium", "High"].map((l) => <option key={l}>{l}</option>)}</select>
                  <div className="flex gap-2"><button onClick={add} className="btn-primary flex-1">{t("Add to risk list")}</button><button onClick={() => setPick(null)} className="btn-ghost">{t("Cancel")}</button></div>
                </div>
              )}
              <p className="muted mt-3">{t("Search uses a built-in list of Pakistani towns and, when online, Open-Meteo place search.")}</p>
            </div>
          )}
          <div className="card card-pad">
            <h2 className="h-section">Added cities ({d.custom.length})</h2>
            {d.custom.length === 0 && <p className="muted mt-2">{t("None yet. Cities added by admins appear for everyone; places saved by users appear only to them.")}</p>}
            <ul className="mt-3 space-y-2">
              {d.custom.map((c) => (
                <li key={c.id} className="rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.owner_id ? "#a855f7" : "#0ea5e9" }} />
                    <button onClick={() => setOpen(open === c.id ? null : c.id)} className="min-w-0 flex-1 text-start"><span className="block truncate text-sm font-semibold text-slate-800">{c.name}</span>
                      <span className="block truncate text-xs text-slate-500">{c.province} · {c.owner_id ? `private (${c.owner_name ?? "user"})` : "visible to everyone"}{c.estimated_from ? ` · estimated from ${c.estimated_from}` : " · edited"}</span></button>
                    <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open === c.id ? "rotate-180" : ""}`} />
                    {canDelete && <button onClick={() => del(c)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove ${c.name}`}><Trash2 className="h-4 w-4" /></button>}
                  </div>
                  {open === c.id && <FactorEditor c={c} groups={groups} factors={d.factors} canEdit={canEdit} save={(body) => patch(c.id, body)} />}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="lg:col-span-3">
          <MapView center={[30.2, 69.3]} zoom={5} height={620} fit markers={markers} />
          <p className="muted mt-2"><span className="inline-block h-2 w-2 rounded-full bg-slate-500" /> {t("preset ·")} <span className="inline-block h-2 w-2 rounded-full bg-sky-500" /> {t("added by admin ·")} <span className="inline-block h-2 w-2 rounded-full bg-purple-500" /> {t("private place saved by a user")}</p>
        </div>
      </div>
      <div className="card card-pad">
        <h2 className="h-section">Built-in presets ({d.presets.length})</h2>
        <p className="muted mb-3">{t("These come with the project and are illustrative values, not official measurements.")}</p>
        <div className="flex flex-wrap gap-2">{d.presets.map((c) => <span key={c.id} className="chip bg-slate-100 text-slate-700">{c.name} · {c.province}</span>)}</div>
      </div>
    </div>
  );
}

function FactorEditor({ c, groups, factors, canEdit, save }: { c: Row; groups: string[]; factors: { key: string; label: string; group: string }[]; canEdit: boolean; save: (b: object) => void }) {
  const { t } = useT();
  const [name, setName] = useState(c.name);
  const [prov, setProv] = useState(c.province);
  const [lvl, setLvl] = useState(c.monsoon_level);
  const [v, setV] = useState<Record<string, number>>(c.factors);
  const dirty = name !== c.name || prov !== c.province || lvl !== c.monsoon_level || JSON.stringify(v) !== JSON.stringify(c.factors);
  return (
    <div className="space-y-4 border-t border-slate-100 p-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} aria-label={t("Name")} />
        <input className="field" value={prov} onChange={(e) => setProv(e.target.value)} disabled={!canEdit} aria-label={t("Province")} />
        <select className="field" value={lvl} onChange={(e) => setLvl(e.target.value)} disabled={!canEdit} aria-label={t("Monsoon level")}>{["Low", "Medium", "High"].map((l) => <option key={l}>{l}</option>)}</select>
      </div>
      {groups.map((g) => (
        <div key={g}>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">{g}</p>
          <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {factors.filter((f) => f.group === g).map((f) => (
              <label key={f.key} className="flex items-center gap-2 text-xs text-slate-600"><span className="w-36 shrink-0 truncate" title={f.label}>{f.label}</span>
                <input type="range" min={0} max={10} step={1} value={v[f.key] ?? 0} disabled={!canEdit} onChange={(e) => setV({ ...v, [f.key]: Number(e.target.value) })} className="h-1.5 min-w-0 flex-1 accent-sky-600" />
                <span className="w-5 text-end font-bold tabular-nums text-slate-800">{v[f.key] ?? 0}</span></label>
            ))}
          </div>
        </div>
      ))}
      {canEdit && <button disabled={!dirty} onClick={() => save({ name, province: prov, monsoon_level: lvl, factors: v })} className="btn-primary">{t("Save changes")}</button>}
    </div>
  );
}
