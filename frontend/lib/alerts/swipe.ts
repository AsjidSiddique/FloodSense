import { useRef, useState } from "react";

/** Swipe a card left or right to dismiss it. Returns style + handlers to spread on the element, and `moved()` to ignore the click that ends a drag. */
export function useSwipeDismiss(onDismiss: () => void, threshold = 70) {
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const dragged = useRef(false);
  const finish = (dir: number) => { setLeaving(true); setDx(dir * 600); setTimeout(() => { onDismiss(); setLeaving(false); setDx(0); }, 180); };
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => { start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragged.current = false; },
    onPointerMove: (e: React.PointerEvent) => {
      const s = start.current; if (!s || leaving) return;
      const mx = e.clientX - s.x, my = e.clientY - s.y;
      if (!dragged.current && Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) { dragged.current = true; try { (e.currentTarget as HTMLElement).setPointerCapture(s.id); } catch {} }
      if (dragged.current) setDx(mx);
    },
    onPointerUp: () => { const s = start.current; start.current = null; if (!s || !dragged.current) return; if (Math.abs(dx) > threshold) finish(dx > 0 ? 1 : -1); else setDx(0); },
    onPointerCancel: () => { start.current = null; setDx(0); },
  };
  const style: React.CSSProperties = { transform: `translateX(${dx}px)`, opacity: Math.max(0, 1 - Math.abs(dx) / 380), transition: dragged.current && !leaving && start.current ? "none" : "transform .18s ease, opacity .18s ease", touchAction: "pan-y" };
  return { handlers, style, moved: () => dragged.current };
}
