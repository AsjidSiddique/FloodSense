"use client";
import { useEffect, useMemo, useRef } from "react";
import { usePathname } from "next/navigation";
import { Particles, Theme, themeFor } from "@/lib/settings/themes";
import { useMode } from "@/lib/settings/mode";

const lighten = (hex: string, k: number) => { const n = parseInt(hex.slice(1), 16); const m = (v: number) => Math.round(v + (255 - v) * k); return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`; };
const DARK_BASE: Record<string, string> = { home: "#0a1428", analyse: "#0c1230", twin: "#071a1f", evacuate: "#1a0d14", shelters: "#071a14", watch: "#120d26", reports: "#1a1208", ops: "#0a1424", inbox: "#150b24", calm: "#08162a" };

type P = { x: number; y: number; r: number; vx: number; vy: number; a: number; ph: number; life: number };

/* ---------------------------------------------------------------- canvas particles */
function useParticles(canvas: React.RefObject<HTMLCanvasElement>, kind: Particles, rgb: string) {
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { cv.getContext("2d")?.clearRect(0, 0, cv.width, cv.height); return; }
    const ctx = cv.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0, h = 0, raf = 0, last = 0, spawn = 0;
    let ps: P[] = [];
    const mobile = window.innerWidth < 700;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);

    const make = (initial: boolean): P => {
      switch (kind) {
        case "rain": return { x: rnd(-50, w + 50), y: initial ? rnd(0, h) : rnd(-120, -10), r: rnd(9, 22), vx: -2.2, vy: rnd(9, 15), a: rnd(0.12, 0.3), ph: 0, life: 1 };
        case "bubbles": return { x: rnd(0, w), y: initial ? rnd(0, h) : h + rnd(10, 80), r: rnd(2, 9), vx: 0, vy: -rnd(0.25, 0.8), a: rnd(0.2, 0.5), ph: rnd(0, 6.28), life: 1 };
        case "fireflies": return { x: rnd(0, w), y: rnd(0, h), r: rnd(1.5, 3.6), vx: rnd(-0.25, 0.25), vy: rnd(-0.25, 0.25), a: rnd(0.3, 0.8), ph: rnd(0, 6.28), life: 1 };
        case "dust": return { x: rnd(0, w), y: rnd(0, h), r: rnd(1, 2.6), vx: rnd(0.15, 0.55), vy: rnd(-0.12, 0.12), a: rnd(0.15, 0.4), ph: rnd(0, 6.28), life: 1 };
        default: return { x: 0, y: 0, r: 0, vx: 0, vy: 0, a: 0, ph: 0, life: 0 };
      }
    };
    const count = () => {
      const area = (w * h) / 1e6;
      const k = mobile ? 0.45 : 1;
      return Math.round({ rain: 70, bubbles: 22, fireflies: 26, dust: 38, ripples: 0, blips: 0 }[kind] * Math.max(0.6, area) * k * (kind === "rain" ? 0.9 : 0.7));
    };
    const resize = () => {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ps = Array.from({ length: Math.min(count(), 140) }, () => make(true));
    };
    resize();
    window.addEventListener("resize", resize);

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden || t - last < 33) return;      // ~30 fps, paused in background tabs
      const dt = Math.min(2, (t - last) / 16.7); last = t;
      ctx.clearRect(0, 0, w, h);

      if (kind === "rain") {
        ctx.lineWidth = 1.1; ctx.lineCap = "round";
        for (const p of ps) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          ctx.strokeStyle = `rgba(${rgb},${p.a})`;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * 1.4, p.y - p.r); ctx.stroke();
          if (p.y > h + 20) { Object.assign(p, make(false)); }
        }
      } else if (kind === "bubbles") {
        for (const p of ps) {
          p.y += p.vy * dt; p.ph += 0.02 * dt; p.x += Math.sin(p.ph) * 0.35;
          const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.1, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(255,255,255,${p.a + 0.2})`); g.addColorStop(1, `rgba(${rgb},${p.a * 0.5})`);
          ctx.fillStyle = g; ctx.strokeStyle = `rgba(${rgb},${p.a * 0.8})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); ctx.stroke();
          if (p.y < -20) Object.assign(p, make(false));
        }
      } else if (kind === "fireflies") {
        for (const p of ps) {
          p.ph += 0.03 * dt; p.x += p.vx + Math.sin(p.ph * 0.7) * 0.25; p.y += p.vy + Math.cos(p.ph * 0.5) * 0.25;
          if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10; if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
          const a = p.a * (0.45 + 0.55 * Math.sin(p.ph * 2));
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
          g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 6, 0, 6.283); ctx.fill();
        }
      } else if (kind === "dust") {
        for (const p of ps) {
          p.ph += 0.01 * dt; p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(p.ph) * 0.15;
          if (p.x > w + 10) { p.x = -10; p.y = rnd(0, h); }
          ctx.fillStyle = `rgba(${rgb},${p.a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        }
      } else if (kind === "ripples" || kind === "blips") {
        spawn -= dt * 16.7;
        if (spawn <= 0) { ps.push({ x: rnd(w * 0.1, w * 0.95), y: rnd(h * 0.12, h * 0.95), r: 2, vx: 0, vy: 0, a: 0.5, ph: 0, life: 1 }); spawn = kind === "ripples" ? rnd(500, 1100) : rnd(700, 1600); }
        ps = ps.filter((p) => p.life > 0);
        for (const p of ps) {
          if (kind === "ripples") {
            p.r += 0.9 * dt; p.life -= 0.0065 * dt;
            ctx.lineWidth = 1.4;
            for (let k = 0; k < 3; k++) { const rr = p.r - k * 14; if (rr > 0) { ctx.strokeStyle = `rgba(${rgb},${Math.max(0, p.life * 0.4 * (1 - k * 0.3))})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, rr, rr * 0.38, 0, 0, 6.283); ctx.stroke(); } }
          } else {
            p.life -= 0.006 * dt; p.r += 0.25 * dt;
            ctx.fillStyle = `rgba(${rgb},${p.life * 0.55})`; ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
            ctx.strokeStyle = `rgba(${rgb},${p.life * 0.35})`; ctx.lineWidth = 1; ctx.strokeRect(p.x - 3 - p.r, p.y - 3 - p.r, 6 + p.r * 2, 6 + p.r * 2);
          }
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); ctx.clearRect(0, 0, w, h); };
  }, [canvas, kind, rgb]);
}

/* ---------------------------------------------------------------- SVG scenes (bottom / side decoration) */
function Waves({ tall = false }: { tall?: boolean }) {
  const d = "M0 60c150 40 300 40 450 0s300-40 450 0 300 40 450 0 300-40 450 0 300 40 450 0 300-40 450 0v140H0z";
  return (
    <div className="bg-scene bottom-0 start-0 w-full" style={{ height: tall ? 260 : 190 }}>
      {[["--c2", 0.42, "animate-wave-slow", 0], ["--c1", 0.5, "animate-wave", 24], ["--acc1", 0.22, "animate-wave-slow", 48]].map(([c, o, anim, off], i) => (
        <svg key={i} className={`absolute bottom-0 w-[200%] ${anim}`} style={{ height: 150 - i * 16, opacity: o as number, bottom: -(off as number) / 2, animationDirection: i === 1 ? "reverse" : "normal", animationDuration: `${16 + i * 7}s` }} viewBox="0 0 2400 200" preserveAspectRatio="none" aria-hidden>
          <path d={d} fill={`var(${c})`} />
        </svg>
      ))}
    </div>
  );
}

function Contour() {
  const rings = useMemo(() => Array.from({ length: 11 }, (_, i) => {
    const r = 40 + i * 34;
    const pts = Array.from({ length: 73 }, (_, k) => {
      const a = (k / 72) * Math.PI * 2;
      const rr = r + Math.sin(a * 3 + i * 0.7) * (6 + i * 1.8) + Math.cos(a * 5 - i) * (3 + i);
      return `${(Math.cos(a) * rr * 1.25).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`;
    });
    return `M${pts.join("L")}Z`;
  }), []);
  return (
    <>
      <svg className="bg-scene absolute -end-40 top-10 h-[820px] w-[1000px] animate-spin-slow opacity-70" viewBox="-520 -420 1040 840" aria-hidden>
        {rings.map((d, i) => <path key={i} d={d} fill="none" stroke="var(--acc1)" strokeOpacity={0.1 + (i % 3) * 0.06} strokeWidth={1.4} strokeDasharray={i % 2 ? "6 10" : "none"} />)}
      </svg>
      <Waves />
    </>
  );
}

function Radar() {
  return (
    <>
      <div className="bg-scene absolute inset-0 opacity-60" style={{ backgroundImage: "linear-gradient(rgba(var(--rgb),.07) 1px,transparent 1px),linear-gradient(90deg,rgba(var(--rgb),.07) 1px,transparent 1px)", backgroundSize: "56px 56px", maskImage: "radial-gradient(ellipse at 75% 20%,#000 0,transparent 70%)", WebkitMaskImage: "radial-gradient(ellipse at 75% 20%,#000 0,transparent 70%)" }} />
      <div className="bg-scene absolute -end-48 -top-48 h-[760px] w-[760px] rounded-full opacity-80" style={{ border: "1px solid rgba(var(--rgb),.18)" }}>
        {[0.78, 0.56, 0.34].map((s) => <span key={s} className="absolute rounded-full" style={{ inset: `${(1 - s) * 50}%`, border: "1px solid rgba(var(--rgb),.16)" }} />)}
        <span className="absolute inset-0 animate-spin-slow rounded-full" style={{ background: "conic-gradient(from 0deg, rgba(var(--rgb),0) 0deg, rgba(var(--rgb),.22) 60deg, rgba(var(--rgb),0) 62deg)", animationDuration: "7s" }} />
        <span className="absolute left-1/2 top-0 h-full w-px bg-[rgba(var(--rgb),.12)]" /><span className="absolute left-0 top-1/2 h-px w-full bg-[rgba(var(--rgb),.12)]" />
      </div>
      <Waves />
    </>
  );
}

function Skyline() {
  const bld = useMemo(() => {
    let x = 0; const out: { x: number; w: number; h: number; k: number }[] = [];
    let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    while (x < 2400) { const w = 50 + rnd() * 70; out.push({ x, w, h: 40 + rnd() * 110, k: Math.floor(rnd() * 3) }); x += w + 6 + rnd() * 18; }
    return out;
  }, []);
  return (
    <>
      <svg className="bg-scene absolute bottom-0 start-0 h-[260px] w-full" viewBox="0 0 2400 260" preserveAspectRatio="xMidYMax slice" aria-hidden>
        {bld.map((b, i) => {
          const y = 260 - b.h;
          return (
            <g key={i} fill="var(--acc1)" fillOpacity={0.1}>
              {b.k === 0 && <rect x={b.x} y={y} width={b.w} height={b.h} rx={3} />}
              {b.k === 1 && <><rect x={b.x} y={y + 20} width={b.w} height={b.h - 20} rx={3} /><path d={`M${b.x - 4} ${y + 22}L${b.x + b.w / 2} ${y - 4}L${b.x + b.w + 4} ${y + 22}Z`} /></>}
              {b.k === 2 && <><rect x={b.x + b.w * 0.15} y={y + 30} width={b.w * 0.7} height={b.h - 30} /><rect x={b.x + b.w * 0.42} y={y - 8} width={b.w * 0.16} height={40} /><circle cx={b.x + b.w / 2} cy={y - 12} r={7} /></>}
              {i % 3 === 0 && <rect className="animate-twinkle" style={{ animationDelay: `${(i % 7) * 0.6}s` }} x={b.x + b.w * 0.3} y={y + 28} width={7} height={9} fill="var(--acc2)" fillOpacity={0.55} />}
              {i % 4 === 1 && <rect className="animate-twinkle" style={{ animationDelay: `${(i % 5) * 0.9}s` }} x={b.x + b.w * 0.6} y={y + 46} width={7} height={9} fill="var(--acc2)" fillOpacity={0.5} />}
            </g>
          );
        })}
      </svg>
      <Waves />
    </>
  );
}

function Road() {
  const path = "M-40 620 C 260 540, 380 700, 640 560 S 1020 420, 1240 470 S 1560 330, 1700 180";
  return (
    <>
      <svg className="bg-scene absolute bottom-0 start-0 h-full w-full" viewBox="0 0 1600 800" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <path d={path} fill="none" stroke="var(--acc1)" strokeOpacity={0.1} strokeWidth={46} strokeLinecap="round" />
        <path d={path} fill="none" stroke="var(--acc1)" strokeOpacity={0.4} strokeWidth={3} strokeDasharray="4 22" strokeLinecap="round" className="animate-dash" />
        <circle r={9} fill="var(--acc1)" fillOpacity={0.9}><animateMotion dur="9s" repeatCount="indefinite" path={path} /></circle>
        <circle r={20} fill="var(--acc1)" fillOpacity={0.18}><animateMotion dur="9s" repeatCount="indefinite" path={path} /></circle>
        <g transform="translate(1690 160)" fill="var(--acc2)" fillOpacity={0.55}><path d="M0-30c-16 0-28 12-28 28 0 22 28 46 28 46s28-24 28-46c0-16-12-28-28-28zm0 38a10 10 0 110-20 10 10 0 010 20z" className="animate-floaty" /></g>
      </svg>
      <Waves />
    </>
  );
}

function RainStorm() {
  return (
    <>
      <div className="bg-scene absolute inset-x-0 top-0 h-72" style={{ background: "radial-gradient(ellipse at 50% -20%, rgba(var(--rgb),.22), transparent 70%)" }} />
      <Waves tall />
    </>
  );
}

function SceneFor({ t }: { t: Theme }) {
  switch (t.scene) {
    case "contour": return <Contour />;
    case "radar": return <Radar />;
    case "skyline": return <Skyline />;
    case "road": return <Road />;
    case "rainstorm": return <RainStorm />;
    default: return <Waves />;
  }
}

/* ---------------------------------------------------------------- root */
export default function AnimatedBackground({ alert }: { alert?: string | null }) {
  const path = usePathname() ?? "/";
  const t = useMemo(() => themeFor(path), [path]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const { resolved } = useMode();
  const dark = resolved === "dark";
  const prgb = dark ? t.rgb.split(",").map((v) => Math.min(255, Math.round(+v + (255 - +v) * 0.45))).join(",") : t.rgb;
  useParticles(canvas, t.particles, prgb);

  // publish the accent colours to the whole page (titles, buttons, bars read these variables)
  useEffect(() => {
    const s = document.documentElement.style;
    s.setProperty("--acc1", t.acc1); s.setProperty("--acc2", t.acc2); s.setProperty("--rgb", dark ? prgb : t.rgb);
    s.setProperty("--tx1", lighten(t.acc1, 0.5)); s.setProperty("--tx2", lighten(t.acc2, 0.55));
    document.documentElement.dataset.theme = t.id;
  }, [t, dark, prgb]);

  // gentle pointer parallax on the colour blobs (desktop only)
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, nx = 0, ny = 0;
    const move = (e: PointerEvent) => {
      nx = e.clientX / window.innerWidth - 0.5; ny = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; root.current?.style.setProperty("--px", String(nx)); root.current?.style.setProperty("--py", String(ny)); });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);

  const style = { "--base": dark ? DARK_BASE[t.id] ?? "#0b1220" : t.base, "--c1": t.c1, "--c2": t.c2, "--c3": t.c3, "--acc1": t.acc1, "--acc2": t.acc2, "--rgb": dark ? prgb : t.rgb } as React.CSSProperties;
  return (
    <div ref={root} className="bg-root" style={style} data-alert={alert ?? ""} aria-hidden>
      <div className="bg-blob b1" /><div className="bg-blob b2" /><div className="bg-blob b3" />
      <SceneFor t={t} key={t.id} />
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      <div className="bg-grain" />
      {alert && <div className={`bg-alert ${alert === "Severe" ? "sev" : "hi"}`} />}
    </div>
  );
}
