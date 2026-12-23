/** Alarm tones made with the browser's own audio engine (no sound files to download). */
export type Tone = "siren" | "bell" | "beep" | "none";
export const TONES: { id: Tone; label: string }[] = [{ id: "siren", label: "Siren (loud, for danger)" }, { id: "bell", label: "Bell" }, { id: "beep", label: "Beeps" }, { id: "none", label: "Silent" }];
const KEY = "fs-alert-tone";

let ctx: AudioContext | null = null;
const ac = () => {
  try { ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)(); return ctx; } catch { return null; }
};
/** Browsers only allow sound after a tap/click on the page. Call once from any user gesture. */
export function unlockAudio() { const c = ac(); if (c && c.state === "suspended") c.resume().catch(() => {}); }
export function armAudioUnlock() {
  if (typeof window === "undefined") return;
  const f = () => { unlockAudio(); window.removeEventListener("pointerdown", f); window.removeEventListener("keydown", f); };
  window.addEventListener("pointerdown", f, { once: false }); window.addEventListener("keydown", f);
}

export const getTone = (): Tone => { try { return (localStorage.getItem(KEY) as Tone) || "siren"; } catch { return "siren"; } };
export const setTone = (t: Tone) => { try { localStorage.setItem(KEY, t); } catch {} };

/** Plays a tone for about `seconds` and returns a function that stops it early. */
export function playTone(tone: Tone, seconds = 6): () => void {
  const c = ac();
  if (!c || tone === "none") return () => {};
  c.resume().catch(() => {});
  const out = c.createGain(); out.gain.value = 0.35; out.connect(c.destination);
  const t0 = c.currentTime;
  const nodes: OscillatorNode[] = [];
  const osc = (type: OscillatorType) => { const o = c.createOscillator(); o.type = type; o.connect(out); nodes.push(o); return o; };
  if (tone === "siren") {
    const o = osc("sawtooth");
    for (let t = 0; t < seconds; t += 1.2) { o.frequency.setValueAtTime(620, t0 + t); o.frequency.linearRampToValueAtTime(1020, t0 + t + 0.6); o.frequency.linearRampToValueAtTime(620, t0 + t + 1.2); }
    o.start(t0); o.stop(t0 + seconds);
  } else if (tone === "bell") {
    for (let t = 0; t < seconds; t += 1.5) {
      const o = osc("sine"), g = c.createGain(); o.disconnect(); o.connect(g); g.connect(out);
      o.frequency.value = 880; g.gain.setValueAtTime(1, t0 + t); g.gain.exponentialRampToValueAtTime(0.001, t0 + t + 1.4);
      o.start(t0 + t); o.stop(t0 + t + 1.5);
    }
  } else {
    for (let t = 0; t < seconds; t += 0.5) {
      const o = osc("square"), g = c.createGain(); o.disconnect(); o.connect(g); g.connect(out);
      o.frequency.value = 1000; g.gain.setValueAtTime(0.0001, t0 + t); g.gain.setValueAtTime(1, t0 + t + 0.01); g.gain.setValueAtTime(0.0001, t0 + t + 0.22);
      o.start(t0 + t); o.stop(t0 + t + 0.25);
    }
  }
  try { navigator.vibrate?.([400, 200, 400, 200, 800]); } catch {}
  return () => { nodes.forEach((n) => { try { n.stop(); } catch {} }); try { out.disconnect(); } catch {} try { navigator.vibrate?.(0); } catch {} };
}
