"use client";
import { useConsent } from "@/lib/auth/consent";
import { useEffect, useRef, useState } from "react";
import { Layers, Loader2, UploadCloud } from "lucide-react";
import { API } from "@/lib/api";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { leafletBounds } from "@/lib/api/grid";
import MapView from "@/components/map/MapView";
import { ErrorBox, PageHead, Stat } from "@/components/ui";

type Tile = { id: string; row: number; col: number; flooded_fraction: number; flooded: boolean; max_depth_m: number; source: string; cnn_p_flood?: number };
export default function ExtentPage() {
  const { ask } = useConsent();
  const { t } = useT();
  const { role } = useOps();
  const [rise, setRise] = useState(6);
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState<Tile | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const inp = useRef<HTMLInputElement>(null);
  const can = role === "officer" || role === "analyst" || role === "admin";
  const load = () => opsApi<any>(`/api/extent?rise=${rise}&rate=0.4`).then(setD).catch((e) => setErr(e.message));
  useEffect(() => { const h = setTimeout(load, 150); return () => clearTimeout(h); }, [rise]); // eslint-disable-line

  const rects = (d?.tiles ?? []).map((tl: Tile) => {
    const b = d.bounds, n = d.n / d.tile_cells, h = (b.north - b.south) / n, w = (b.east - b.west) / n;
    const north = b.north - tl.row * h, west = b.west + tl.col * w;
    return { bounds: [[north - h, west], [north, west + w]] as [[number, number], [number, number]], color: tl.source === "cnn-tile" ? "#7c3aed" : tl.flooded ? "#1d4ed8" : "#16a34a", fill: tl.flooded ? 0.5 : 0.08, label: `${tl.id}: ${tl.flooded ? t("flooded") : t("not flooded")} (${Math.round(tl.flooded_fraction * 100)}%)` };
  });
  const classify = async (f?: File) => {
    if (f && !(await ask("photo"))) return;
    if (!f || !sel) return; setBusy(true); setMsg(null);
    const fd = new FormData(); fd.append("tile_id", sel.id); fd.append("file", f);
    try {
      const { getSupabase } = await import("@/lib/supabase/client");
      const sb = getSupabase(); const token = sb ? (await sb.auth.getSession()).data.session?.access_token : null;
      const h: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : { "X-User-Id": localStorage.getItem("fs-persona") ?? "" };
      const r = await fetch(`${API}/api/extent/classify-tile`, { method: "POST", body: fd, headers: h }); const j = await r.json();
      if (!r.ok) throw new Error(typeof j.detail === "string" ? j.detail : "Failed");
      setMsg(`${sel.id}: ${j.verdict === "flood" ? t("flooded") : t("not flooded")} (${Math.round(j.p_flood * 100)}%)${j.uncertain ? " · " + t("uncertain") : ""}`); load();
    } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };
  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Flood extent map")} subtitle={t("The district is split into image tiles. Each tile is marked flooded or not flooded. Staff can replace a tile's status with the image model's reading of a satellite photo.")} />
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="card card-pad"><label className="block text-sm font-semibold text-slate-700">{t("River rise above normal")}: <span className="text-sky-700">{rise} m</span>
            <input type="range" min={0} max={12} step={0.5} value={rise} onChange={(e) => setRise(+e.target.value)} className="rng mt-2" style={{ background: "linear-gradient(90deg,#bae6fd,#0ea5e9)" }} /></label></div>
          {d && <><Stat label={t("Flooded tiles")} value={`${d.flooded_tiles}/${d.total_tiles}`} icon={<Layers className="h-5 w-5 text-sky-500" />} /><Stat label={t("Verified citizen photos")} value={d.verified_reports.length} sub={t("shown as green dots")} /></>}
          <div className="card card-pad text-sm">
            <p className="font-semibold text-slate-800">{t("Selected tile")}</p>
            {!sel ? <p className="muted mt-1">{t("Click a tile.")}</p> : (
              <div className="mt-1 space-y-2"><p>{sel.id} · {Math.round(sel.flooded_fraction * 100)}% {t("wet")} · {t("max depth")} {sel.max_depth_m} m · <span className="text-slate-500">{sel.source === "cnn-tile" ? t("image model") : t("elevation simulation")}</span></p>
                {can ? <><input ref={inp} type="file" accept="image/*" hidden onChange={(e) => classify(e.target.files?.[0])} /><button className="btn-ghost w-full" disabled={busy} onClick={() => inp.current?.click()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {t("Classify a satellite photo of this tile")}</button></> : <p className="muted">{t("Staff can classify tile photos.")}</p>}
                {msg && <p className="rounded-lg bg-sky-50 p-2 text-xs text-sky-900">{msg}</p>}</div>)}
          </div>
        </div>
        <div className="lg:col-span-3">
          <MapView center={[27.7052, 68.8574]} zoom={11} height={600} fit rects={rects}
            markers={(d?.verified_reports ?? []).map((r: any) => ({ lat: r.lat, lon: r.lon, color: "#16a34a", radius: 12, label: t("Verified citizen photo") }))}
            onClick={(la, lo) => { if (!d) return; const b = d.bounds; const n = d.n / d.tile_cells; const row = Math.floor(((b.north - la) / (b.north - b.south)) * n), col = Math.floor(((lo - b.west) / (b.east - b.west)) * n); setSel(d.tiles.find((x: Tile) => x.row === row && x.col === col) ?? null); }} />
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500"><span><i className="me-1.5 inline-block h-3 w-3 bg-blue-700/60" />{t("flooded tile")}</span><span><i className="me-1.5 inline-block h-3 w-3 bg-green-600/20" />{t("not flooded")}</span><span><i className="me-1.5 inline-block h-3 w-3 bg-violet-600/50" />{t("set by image model")}</span></div>
          <p className="muted mt-2">{t("Tile status comes from the elevation simulation. Satellite imagery is not bundled; add photos per tile or connect Sentinel/Sen1Floods11 tiles (see docs).")}</p>
        </div>
      </div>
    </div>
  );
}
