"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export type MapMarker = { lat: number; lon: number; color?: string; label?: string; popup?: string; radius?: number; pulse?: boolean; ring?: boolean; id?: string; onClick?: () => void };
export type MapLine = { points: [number, number][]; color?: string; dashed?: boolean; weight?: number };
export type MapOverlay = { url: string; bounds: [[number, number], [number, number]]; opacity?: number };
export type MapRect = { bounds: [[number, number], [number, number]]; color: string; fill?: number; label?: string };
type Props = {
  markers?: MapMarker[]; lines?: MapLine[]; overlays?: MapOverlay[]; rects?: MapRect[]; center?: [number, number]; zoom?: number;
  fit?: boolean; height?: number | string; onClick?: (lat: number, lon: number) => void; className?: string; pin?: [number, number] | null;
};

/** Leaflet map (OpenStreetMap tiles). Layers are redrawn whenever props change. */
export default function MapView({ markers = [], lines = [], overlays = [], rects = [], center = [30.2, 69.3], zoom = 5, fit = false, height = 420, onClick, className = "", pin }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const state = useRef<{ L: any; map: any; layer: any } | null>(null);
  const fitPts = useRef<[number, number][]>([]);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (dead || !el.current || state.current) return;
      const touch = L.Browser.mobile || (typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches);
      // Mouse: wheel zooms the MAP while the pointer is over it (the page does not scroll). Touch: one finger scrolls the page,
      // pinch zooms the map, and the lock button below turns one-finger dragging of the map on or off.
      const map = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: true, wheelPxPerZoomLevel: 90, zoomSnap: 0.5, zoomDelta: 1,
        dragging: !touch, touchZoom: true, doubleClickZoom: true, boxZoom: true, keyboard: true, tap: false }).setView(center, zoom);
      L.control.zoom({ position: "topright", zoomInTitle: "Zoom in", zoomOutTitle: "Zoom out" }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
      map.on("click", (e: any) => clickRef.current?.(e.latlng.lat, e.latlng.lng));

      const Tool = L.Control.extend({
        options: { position: "topright" },
        onAdd() {
          const bar = L.DomUtil.create("div", "leaflet-bar fs-tools");
          const mk = (label: string, title: string, fn: () => void) => {
            const a = L.DomUtil.create("a", "", bar); a.href = "#"; a.title = title; a.setAttribute("role", "button"); a.setAttribute("aria-label", title); a.innerHTML = label;
            L.DomEvent.on(a, "click", (ev: Event) => { L.DomEvent.stop(ev); fn(); });
            return a;
          };
          mk("&#9678;", "Show all markers", () => { const p = fitPts.current; if (p.length) map.fitBounds(p as any, { padding: [30, 30], maxZoom: 14 }); else map.setView(center, zoom); });
          if (touch) {
            const lock = mk("&#9995;", "Move map with one finger", () => {
              const on = !map.dragging.enabled();
              on ? map.dragging.enable() : map.dragging.disable();
              lock.classList.toggle("fs-on", on);
              lock.title = on ? "Map moves with one finger (tap to scroll the page again)" : "Move map with one finger";
            });
          }
          L.DomEvent.disableClickPropagation(bar);
          return bar;
        },
      });
      new Tool().addTo(map);
      if (typeof ResizeObserver !== "undefined") { const ro = new ResizeObserver(() => map.invalidateSize()); ro.observe(el.current); (map as any)._fsRo = ro; }
      const hint = L.DomUtil.create("div", "fs-hint", el.current);
      hint.textContent = touch ? "Pinch to zoom · tap the hand to drag" : "Scroll to zoom · drag to move";
      const hideHint = () => { hint.style.opacity = "0"; };
      map.once("zoomstart", hideHint); map.once("dragstart", hideHint); setTimeout(hideHint, 6000);
      state.current = { L, map, layer: L.layerGroup().addTo(map) };
      draw();
    })();
    return () => { dead = true; (state.current?.map as any)?._fsRo?.disconnect(); el.current?.querySelector(".fs-hint")?.remove(); state.current?.map.remove(); state.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw() {
    const s = state.current; if (!s) return;
    const { L, map, layer } = s;
    layer.clearLayers();
    const pts: [number, number][] = [];
    overlays.forEach((o) => { L.imageOverlay(o.url, o.bounds, { opacity: o.opacity ?? 0.7, interactive: false }).addTo(layer); pts.push(o.bounds[0], o.bounds[1]); });
    rects.forEach((r) => {
      const rc = L.rectangle(r.bounds, { color: r.color, weight: 1, fillOpacity: r.fill ?? 0.35 }).addTo(layer);
      if (r.label) rc.bindTooltip(r.label, { sticky: true });
      pts.push(r.bounds[0], r.bounds[1]);
    });
    lines.forEach((l) => { L.polyline(l.points, { color: l.color ?? "#2563eb", weight: l.weight ?? 5, dashArray: l.dashed ? "8 8" : undefined, opacity: 0.9 }).addTo(layer); pts.push(...l.points); });
    markers.forEach((m) => {
      const c = m.color ?? "#0ea5e9";
      const icon = L.divIcon({
        className: "", iconSize: [26, 26], iconAnchor: [13, 13],
        html: `<span class="fs-dot" style="display:block;position:relative;width:${m.radius ?? 14}px;height:${m.radius ?? 14}px;margin:${(26 - (m.radius ?? 14)) / 2}px;border-radius:50%;background:${c};border:2.5px solid #fff;box-shadow:0 1px 6px rgba(15,23,42,.45);${m.ring ? `outline:3px solid ${c}55;` : ""}">${m.pulse ? `<span style="position:absolute;inset:-6px;border-radius:50%;border:2px solid ${c};opacity:.7;animation:ping2 2s cubic-bezier(0,0,.2,1) infinite"></span>` : ""}</span>`,
      });
      const mk = L.marker([m.lat, m.lon], { icon, riseOnHover: true, keyboard: !!m.onClick, title: "" }).addTo(layer);
      if (m.label) mk.bindTooltip(m.label, { direction: "top", offset: [0, -8], opacity: 0.97 });
      if (m.popup) mk.bindPopup(m.popup);
      if (m.onClick) mk.on("click", m.onClick);
      pts.push([m.lat, m.lon]);
    });
    if (pin) L.marker(pin, { icon: L.divIcon({ className: "", iconSize: [30, 30], iconAnchor: [15, 28], html: `<svg width="30" height="30" viewBox="0 0 24 24" fill="#e11d48" stroke="#fff" stroke-width="1.5"><path d="M12 22s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.6" fill="#fff"/></svg>` }) }).addTo(layer);
    const inPk = pts.filter(([la, lo]) => la >= 23 && la <= 37.5 && lo >= 60 && lo <= 77.5);
    const fp = inPk.length ? inPk : pts;                                   // FloodSense is about Pakistan: ignore stray points far outside it
    fitPts.current = fp;
    if (fit && fp.length) map.fitBounds(fp as any, { padding: [30, 30], maxZoom: 14 });
  }
  useEffect(draw, [markers, lines, overlays, rects, fit, pin]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className={`map-box relative overflow-hidden rounded-2xl border border-slate-200 ${className}`} style={{ height }} role="application" aria-label="Map" />;
}
