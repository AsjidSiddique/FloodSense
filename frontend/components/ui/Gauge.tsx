"use client";

const MIN = 0.25, MAX = 0.75;
const ZONES = [
  { from: 0.25, to: 0.45, color: "#10b981" },
  { from: 0.45, to: 0.55, color: "#f59e0b" },
  { from: 0.55, to: 0.65, color: "#f97316" },
  { from: 0.65, to: 0.75, color: "#ef4444" },
];
const CX = 130, CY = 125, R = 95;

const clamp = (p: number) => Math.min(MAX, Math.max(MIN, p));
const pt = (p: number, r = R) => {
  const t = Math.PI * (1 - (clamp(p) - MIN) / (MAX - MIN));
  return [CX + r * Math.cos(t), CY - r * Math.sin(t)] as const;
};
const arc = (a: number, b: number) => {
  const [x1, y1] = pt(a), [x2, y2] = pt(b);
  return `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`;
};

export default function Gauge({ probability, color, level }: { probability: number; color: string; level: string }) {
  const deg = ((clamp(probability) - MIN) / (MAX - MIN)) * 180;
  return (
    <div className="relative mx-auto w-full max-w-[320px]">
      <svg viewBox="0 0 260 160" className="w-full">
        <path d={arc(MIN, MAX)} stroke="#e2e8f0" strokeWidth="22" fill="none" strokeLinecap="round" />
        {ZONES.map((z) => (
          <path key={z.from} d={arc(z.from + 0.004, z.to - 0.004)} stroke={z.color} strokeWidth="18" fill="none" opacity={0.95} />
        ))}
        {[0.45, 0.55, 0.65].map((t) => {
          const [x1, y1] = pt(t, R - 16), [x2, y2] = pt(t, R + 16);
          return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth="3" />;
        })}
        <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: "transform .8s cubic-bezier(.2,.8,.2,1)" }}>
          <path d={`M ${CX - R + 10} ${CY} L ${CX} ${CY - 5} L ${CX} ${CY + 5} Z`} fill="#0f172a" />
        </g>
        <circle cx={CX} cy={CY} r="11" fill="#0f172a" />
        <circle cx={CX} cy={CY} r="4.5" fill={color} />
        <text x={CX - R} y={CY + 22} textAnchor="middle" className="fill-slate-400" fontSize="10">25%</text>
        <text x={CX + R} y={CY + 22} textAnchor="middle" className="fill-slate-400" fontSize="10">75%</text>
      </svg>
      <div className="-mt-1 text-center">
        <p className="text-5xl font-extrabold tracking-tight tabular-nums" style={{ color }}>
          {(probability * 100).toFixed(1)}<span className="text-2xl">%</span>
        </p>
        <p className="mt-1 text-sm font-semibold uppercase tracking-widest text-slate-400">{level} risk</p>
      </div>
    </div>
  );
}
