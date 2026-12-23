"use client";
import { useEffect, useState } from "react";
import { Camera, Waves } from "lucide-react";
import { opsApi } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import MapView from "@/components/map/MapView";
import { ErrorBox, PageHead, Stat } from "@/components/ui";

type Pt = { id: string; lat: number; lon: number; verdict: string; cnn_p_flood: number | null; cnn_verdict: string | null; created_at: string; description: string | null };

export default function ExtentPage() {
  const { t } = useT();
  const [d, setD] = useState<{ points: Pt[]; count: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { opsApi<{ points: Pt[]; count: number }>("/api/extent").then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={err} /></div>;
  const pts = d?.points ?? [];
  const checked = pts.filter((p) => p.cnn_p_flood != null && p.cnn_p_flood >= 0.5).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <PageHead title={t("Flood extent map")} subtitle={t("Where flooding has been seen, anywhere in Pakistan. Each dot is a citizen photo that was verified, or that an officer checked with the image model and found flooded.")} />
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="space-y-4">
          <Stat label={t("Flooded places on the map")} value={d ? d.count : "…"} icon={<Waves className="h-5 w-5 text-sky-500" />} />
          <Stat label={t("Confirmed by image model")} value={d ? checked : "…"} icon={<Camera className="h-5 w-5 text-indigo-500" />} />
          <p className="muted">{t("Photos come from Citizen reports. Officers can run the image model on them in Image check, Citizen photos.")}</p>
        </div>
        <div className="lg:col-span-3">
          <MapView center={[30.3753, 69.3451]} zoom={5} height={600} fit={pts.length > 0}
            markers={pts.map((p) => ({ lat: p.lat, lon: p.lon, color: p.cnn_p_flood != null && p.cnn_p_flood >= 0.5 ? "#1d4ed8" : "#16a34a", radius: 14,
              label: `${p.cnn_p_flood != null ? `${t("Flood level")} ${Math.round(p.cnn_p_flood * 100)}%` : t("Verified citizen photo")}${p.description ? ` · ${p.description}` : ""}` }))} />
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500"><span><i className="me-1.5 inline-block h-3 w-3 rounded-full bg-blue-700" />{t("flooded (image model)")}</span><span><i className="me-1.5 inline-block h-3 w-3 rounded-full bg-green-600" />{t("verified citizen photo")}</span></div>
        </div>
      </div>
    </div>
  );
}
