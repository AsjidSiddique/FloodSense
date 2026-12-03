"use client";
import { useT } from "@/lib/i18n";
import { useCallback, useEffect, useState } from "react";
import { Copy, KeyRound, Play, Plus, Radio, Trash2, X } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { dropCache } from "@/lib/api/cache";
import { City, Place } from "@/lib/api";
import { getCities } from "@/lib/api/cities";
import PlaceSearch from "@/components/map/PlaceSearch";
import { ErrorBox, PageHead, Spinner } from "@/components/ui";
import { STATUS_COLOR, Dev } from "@/lib/api/iot";

const KINDS: Record<string, string> = { river_level: "River level (m)", rain_gauge: "Rain gauge (mm/h)", soil_moisture: "Soil moisture (%)", shelter_counter: "Shelter head-count" };
type Row = Dev & { created_at: string; shelter_id: string | null; city_id: string | null; active: number };
type Sh = { id: string; name: string };

export default function IotAdmin() {
  const { t } = useT();
  const { is } = useOps();
  const canEdit = is("officer", "admin"), canDelete = is("admin");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [key, setKey] = useState<{ id: string; key: string } | null>(null);
  const [form, setForm] = useState<{ name: string; kind: string; place: Place | null; city_id: string; shelter_id: string; warn: string; danger: string } | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [shels, setShels] = useState<Sh[]>([]);
  const api = typeof window !== "undefined" ? (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000") : "";

  const load = useCallback(() => { opsApi<Row[]>("/api/admin/iot/devices").then(setRows).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);
  useEffect(() => { getCities().then(setCities).catch(() => {}); opsApi<Sh[]>("/api/shelters").then(setShels).catch(() => {}); }, []);
  const done = (m: string) => { setMsg(m); dropCache("/api/iot"); load(); };
  const wrap = async (f: () => Promise<void>) => { try { await f(); } catch (e: any) { setMsg(e.message); } };

  const create = () => wrap(async () => {
    if (!form?.place) throw new Error("Pick the place where the sensor stands.");
    const r = await opsApi<{ id: string; key: string }>("/api/admin/iot/devices", { method: "POST", json: {
      name: form.name, kind: form.kind, lat: form.place.lat, lon: form.place.lon, city_id: form.city_id || null, shelter_id: form.kind === "shelter_counter" ? form.shelter_id || null : null,
      warn: form.warn === "" ? null : Number(form.warn), danger: form.danger === "" ? null : Number(form.danger) } });
    setKey(r); setForm(null); done("Sensor added.");
  });
  const rotate = (d: Row) => wrap(async () => { if (!confirm(`Make a new key for ${d.name}? The old key stops working.`)) return; const r = await opsApi<{ key: string }>(`/api/admin/iot/devices/${d.id}/rotate-key`, { method: "POST" }); setKey({ id: d.id, key: r.key }); });
  const del = (d: Row) => wrap(async () => { if (!confirm(`Delete ${d.name} and its readings?`)) return; await opsApi(`/api/admin/iot/devices/${d.id}`, { method: "DELETE" }); done(`${d.name} deleted.`); });
  const sim = () => wrap(async () => { const r = await opsApi<{ devices: number }>("/api/admin/iot/simulate", { method: "POST" }); done(`${r.devices} sensors sent a new reading.`); });
  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => setMsg("Copied."));

  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  if (!rows) return <Spinner />;
  const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm";
  const curl = (k: string) => `curl -X POST ${api}/api/iot/ingest \\\n  -H "X-Device-Key: ${k}" -H "Content-Type: application/json" \\\n  -d '{"value": 5.2}'`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("IoT sensors")} subtitle={t("River level, rain, soil and shelter head-count devices post readings with their own key. They show on the Live map and raise alerts above the warning level.")}
        right={canEdit && <div className="flex gap-2"><button className="btn-ghost" onClick={sim}><Play size={14} /> {t("Simulate readings")}</button><button className="btn-primary" onClick={() => setForm({ name: "", kind: "river_level", place: null, city_id: "", shelter_id: "", warn: "", danger: "" })}><Plus size={14} /> {t("Add sensor")}</button></div>} />
      <div className="mb-4 space-y-1 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
        <p><b>{t("What is a sensor?")}</b> {t("A real device (for example an ESP32 or Raspberry Pi with a river-level, rain or soil probe) that sends its reading to FloodSense. The key is a private password that FloodSense makes for that one device, so only it can post readings. It is not a paid or third-party API key and costs nothing.")}</p>
        <p>{t("No hardware needed: the Live map already shows free automatic rain and river-flow data for every city (Open-Meteo, no key). Use Simulate readings to try demo sensors.")}</p>
      </div>
      {msg && <div className="mb-3 rounded-xl bg-sky-50 px-4 py-2 text-sm text-sky-800">{msg}</div>}
      {key && <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4">
        <div className="mb-1 flex items-center justify-between"><b className="text-sm text-amber-900">Device key for {key.id} (shown once, copy it now)</b><button onClick={() => setKey(null)}><X size={16} /></button></div>
        <div className="flex items-center gap-2"><code className="flex-1 break-all rounded-lg bg-white px-3 py-2 text-xs">{key.key}</code><button className="btn-ghost !px-3" onClick={() => copy(key.key)}><Copy size={14} /></button></div>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-[11px] text-slate-100">{curl(key.key)}</pre>
        <p className="mt-1 text-xs text-slate-600">A batch works too: {`{"batch":[{"value":5.1},{"value":5.2}]}`}. Arduino/ESP32 and Python examples are in backend/tools.</p>
      </div>}
      {form && <div className="mb-4 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">{t("Name")}<input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Indus at Sukkur gauge" /></label>
          <label className="text-xs font-semibold text-slate-600">{t("Type")}<select className={input} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="text-xs font-semibold text-slate-600">{t("City (optional)")}<select className={input} value={form.city_id} onChange={(e) => setForm({ ...form, city_id: e.target.value })}><option value="">{t("None")}</option>{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          {form.kind === "shelter_counter" && <label className="text-xs font-semibold text-slate-600">{t("Shelter")}<select className={input} value={form.shelter_id} onChange={(e) => setForm({ ...form, shelter_id: e.target.value })}><option value="">{t("Choose")}</option>{shels.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
          {form.kind !== "shelter_counter" && <>
            <label className="text-xs font-semibold text-slate-600">{t("Warning level (blank = default)")}<input className={input} inputMode="decimal" value={form.warn} onChange={(e) => setForm({ ...form, warn: e.target.value })} /></label>
            <label className="text-xs font-semibold text-slate-600">{t("Danger level (blank = default)")}<input className={input} inputMode="decimal" value={form.danger} onChange={(e) => setForm({ ...form, danger: e.target.value })} /></label></>}
        </div>
        <div><div className="mb-1 text-xs font-semibold text-slate-600">Where it stands {form.place && <span className="font-normal text-emerald-700">- {form.place.name}</span>}</div><PlaceSearch onPick={(p) => setForm({ ...form, place: p, name: form.name || p.name })} /></div>
        <div className="flex gap-2"><button className="btn-primary" onClick={create}>{t("Save sensor")}</button><button className="btn-ghost" onClick={() => setForm(null)}>{t("Cancel")}</button></div>
      </div>}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">{t("Sensor")}</th><th>{t("Type")}</th><th>{t("Latest")}</th><th>{t("Status")}</th><th>{t("Last seen")}</th><th className="pr-4 text-right">{t("Actions")}</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500"><Radio className="mx-auto mb-2" />{t("No sensors yet.")}</td></tr>}
            {rows.map((d) => (
              <tr key={d.id} className="border-t border-slate-100">
                <td className="px-4 py-3"><div className="font-semibold">{d.name}</div><div className="text-xs text-slate-400">{d.id}{d.city ? ` · ${d.city}` : ""}</div></td>
                <td>{t(d.kind_label)}</td>
                <td className="font-semibold">{d.value ?? "-"} {d.unit}</td>
                <td><span className="rounded-full px-2 py-0.5 text-xs font-semibold capitalize text-white" style={{ background: STATUS_COLOR[d.status] ?? "#94a3b8" }}>{d.status}</span></td>
                <td className="text-xs text-slate-500">{d.last_seen ? new Date(d.last_seen).toLocaleString() : "never"}</td>
                <td className="pr-4 text-right">
                  {canEdit && <button className="btn-ghost !px-2.5 !py-1.5 text-xs" onClick={() => rotate(d)}><KeyRound size={12} /> {t("New key")}</button>}{" "}
                  {canDelete && <button className="btn-ghost !px-2.5 !py-1.5 text-xs text-rose-600" onClick={() => del(d)}><Trash2 size={12} /></button>}
                </td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
