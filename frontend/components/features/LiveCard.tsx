"use client";
import { useEffect, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CloudRain, WifiOff } from "lucide-react";
import { api, Live } from "@/lib/api";

export default function LiveCard({ lat, lon, cityName }: { lat: number; lon: number; cityName: string }) {
  const [live, setLive] = useState<Live | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let off = false;
    setLoading(true); setLive(null);
    api<Live>(`/api/live-coords?lat=${lat}&lon=${lon}&name=${encodeURIComponent(cityName)}`)
      .then((d) => !off && setLive(d))
      .catch(() => !off && setLive({ city: cityName, available: false }))
      .finally(() => !off && setLoading(false));
    return () => { off = true; };
  }, [lat, lon, cityName]);

  const data = (live?.weather ?? []).map((w) => ({ day: w.date.slice(5), rain: w.rain_mm ?? 0, river: live?.river?.find((r) => r.date === w.date)?.discharge ?? null }));
  const rain7 = (live?.weather ?? []).slice(3).reduce((s, w) => s + (w.rain_mm ?? 0), 0);

  return (
    <div className="card card-pad">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-slate-900"><CloudRain className="h-4 w-4 text-sky-500" /> Live rain and river · {cityName}</h3>
        <span className="chip bg-slate-100 text-slate-500">Open-Meteo</span>
      </div>
      {loading && <p className="py-6 text-center text-sm text-slate-400">Fetching live data...</p>}
      {!loading && live && !live.available && (
        <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-4 text-sm text-slate-500"><WifiOff className="h-4 w-4" /> Live data unavailable (no internet from the backend). The prediction does not depend on it.</div>
      )}
      {!loading && live?.available && (
        <>
          <p className="mb-2 text-xs text-slate-500">Next 7 days rain total: <b className="text-slate-800">{rain7.toFixed(1)} mm</b></p>
          <div className="h-44"><ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} /><XAxis dataKey="day" tick={{ fontSize: 10 }} />
              <YAxis yAxisId="l" tick={{ fontSize: 10 }} /><YAxis yAxisId="r" orientation="right" tick={{ fontSize: 10 }} hide={!live.river} /><Tooltip />
              <Bar yAxisId="l" dataKey="rain" name="Rain (mm)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              {live.river && <Line yAxisId="r" dataKey="river" name="River discharge (m³/s)" stroke="#6366f1" strokeWidth={2} dot={false} />}
            </ComposedChart>
          </ResponsiveContainer></div>
        </>
      )}
    </div>
  );
}
