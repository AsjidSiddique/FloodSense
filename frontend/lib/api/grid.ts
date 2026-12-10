export type Bounds = { south: number; north: number; west: number; east: number };
export type SimGrid = {
  n: number; cell_m: number; bounds: Bounds; dem_source: string; rise_m: number; rate_m_per_h: number; water_level_m: number;
  depth: number[]; arrival_h: number[]; flooded_cells: number; flooded_km2: number; max_depth_m: number; seconds?: number;
  shelter_impact?: { id: string; floods: boolean; arrival_h: number | null }[];
};
export const leafletBounds = (b: Bounds): [[number, number], [number, number]] => [[b.south, b.west], [b.north, b.east]];

export function cellOf(b: Bounds, n: number, lat: number, lon: number): [number, number] | null {
  if (lat < b.south || lat > b.north || lon < b.west || lon > b.east) return null;
  const r = Math.min(n - 1, Math.floor(((b.north - lat) / (b.north - b.south)) * n));
  const c = Math.min(n - 1, Math.floor(((lon - b.west) / (b.east - b.west)) * n));
  return [r, c];
}

/** Colour the grid: water shows once it has arrived (arrival <= hour). Darker = deeper. Returns a PNG data URL. */
export function renderWater(g: SimGrid, hour: number, river?: number[]): string {
  const cv = document.createElement("canvas");
  cv.width = cv.height = g.n;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(g.n, g.n);
  const maxD = Math.max(1, g.max_depth_m);
  for (let i = 0; i < g.n * g.n; i++) {
    const a = g.arrival_h[i], d = g.depth[i];
    const wet = a >= 0 && a <= hour && d > 0.02;
    const o = i * 4;
    if (!wet) { img.data[o + 3] = 0; continue; }
    const k = Math.min(1, d / maxD);
    img.data[o] = Math.round(125 - 95 * k); img.data[o + 1] = Math.round(211 - 130 * k); img.data[o + 2] = Math.round(252 - 60 * k);
    img.data[o + 3] = Math.round(120 + 110 * k);
  }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL("image/png");
}
