/** One visual theme per screen: colours, a canvas particle effect and an SVG scene. Colours are r,g,b strings. */
export type Particles = "rain" | "bubbles" | "ripples" | "fireflies" | "blips" | "dust";
export type Scene = "waves" | "contour" | "radar" | "skyline" | "road" | "rainstorm";
export type Theme = {
  id: string; label: string; scene: Scene; particles: Particles;
  base: string; c1: string; c2: string; c3: string;   // soft background colours (hex)
  acc1: string; acc2: string;                          // accent gradient used by titles, buttons, bars (dark enough for white text)
  rgb: string;                                         // particle colour "r,g,b"
};

export const THEMES: Record<string, Theme> = {
  home:     { id: "home", label: "Overview", scene: "rainstorm", particles: "rain", base: "#f3f8ff", c1: "#bae6fd", c2: "#c7d2fe", c3: "#a5f3fc", acc1: "#0284c7", acc2: "#4f46e5", rgb: "56,140,220" },
  analyse:  { id: "analyse", label: "Analyse", scene: "waves", particles: "bubbles", base: "#f4f7ff", c1: "#c7d2fe", c2: "#bae6fd", c3: "#ddd6fe", acc1: "#4f46e5", acc2: "#0284c7", rgb: "99,102,241" },
  twin:     { id: "twin", label: "Flood twin", scene: "contour", particles: "ripples", base: "#f0fdfa", c1: "#99f6e4", c2: "#a5f3fc", c3: "#bae6fd", acc1: "#0d9488", acc2: "#0369a1", rgb: "13,148,136" },
  evacuate: { id: "evacuate", label: "Evacuation", scene: "road", particles: "dust", base: "#fff7f5", c1: "#fecdd3", c2: "#fed7aa", c3: "#fde68a", acc1: "#e11d48", acc2: "#c2410c", rgb: "225,29,72" },
  shelters: { id: "shelters", label: "Shelters", scene: "skyline", particles: "bubbles", base: "#f1fdf6", c1: "#a7f3d0", c2: "#99f6e4", c3: "#bbf7d0", acc1: "#059669", acc2: "#0f766e", rgb: "5,150,105" },
  watch:    { id: "watch", label: "Home-Watch", scene: "skyline", particles: "fireflies", base: "#f6f3ff", c1: "#ddd6fe", c2: "#c7d2fe", c3: "#e9d5ff", acc1: "#6d28d9", acc2: "#4338ca", rgb: "124,58,237" },
  reports:  { id: "reports", label: "Reports", scene: "waves", particles: "bubbles", base: "#fffaf0", c1: "#fde68a", c2: "#fed7aa", c3: "#fecdd3", acc1: "#b45309", acc2: "#c2410c", rgb: "217,119,6" },
  ops:      { id: "ops", label: "Operations", scene: "radar", particles: "blips", base: "#eff4fb", c1: "#bfdbfe", c2: "#cbd5e1", c3: "#a5f3fc", acc1: "#1d4ed8", acc2: "#0f766e", rgb: "29,78,216" },
  inbox:    { id: "inbox", label: "Alerts", scene: "waves", particles: "fireflies", base: "#faf5ff", c1: "#e9d5ff", c2: "#fbcfe8", c3: "#c7d2fe", acc1: "#7e22ce", acc2: "#be185d", rgb: "168,85,247" },
  calm:     { id: "calm", label: "Guide", scene: "waves", particles: "bubbles", base: "#f2f9ff", c1: "#bae6fd", c2: "#bbf7d0", c3: "#c7d2fe", acc1: "#0369a1", acc2: "#0d9488", rgb: "14,116,200" },
};

export function themeFor(path: string): Theme {
  if (path === "/") return THEMES.home;
  const p = (s: string) => path === s || path.startsWith(s + "/");
  if (p("/twin") || p("/extent")) return THEMES.twin;
  if (p("/evacuate")) return THEMES.evacuate;
  if (p("/shelters") || p("/checkin")) return THEMES.shelters;
  if (p("/homewatch")) return THEMES.watch;
  if (p("/reports") || p("/report")) return THEMES.reports;
  if (p("/command") || p("/metrics") || p("/admin")) return THEMES.ops;
  if (p("/inbox") || p("/alerts")) return THEMES.inbox;
  if (p("/prepare") || p("/about") || p("/marks") || p("/outlook")) return THEMES.calm;
  if (p("/predict") || p("/scenario") || p("/compare") || p("/batch") || p("/records") || p("/history") || p("/image") || p("/city") || p("/share")) return THEMES.analyse;
  return THEMES.home;
}
