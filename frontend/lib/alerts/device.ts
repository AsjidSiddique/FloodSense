import { useEffect, useState } from "react";
import { API } from "@/lib/api";

/** One anonymous id per browser/phone (guests included) so the admin can count devices and send alerts to a city. */
const ID = "fs-device", CITY = "fs-alert-city";
const safe = <T,>(f: () => T, d: T): T => { try { return f(); } catch { return d; } };

export function deviceId(): string {
  return safe(() => {
    let v = localStorage.getItem(ID);
    if (!v || v.length < 12) { v = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^A-Za-z0-9]/g, "").padEnd(16, "x"); localStorage.setItem(ID, v); }
    return v;
  }, "anon-" + Math.random().toString(36).slice(2, 14));
}
export const getAlertCity = (): string | null => safe(() => localStorage.getItem(CITY), null);
export function setAlertCity(id: string | null) {
  safe(() => { id ? localStorage.setItem(CITY, id) : localStorage.removeItem(CITY); }, undefined);
  window.dispatchEvent(new CustomEvent("fs-alert-city", { detail: id }));
}
export const isInstalled = () => safe(() => window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true, false);

let last = "";
export async function registerDevice(extra: { push_id?: string | null; push_on?: boolean; installed?: boolean; lang?: string } = {}) {
  const body = { device_id: deviceId(), city_id: getAlertCity() ?? undefined, installed: extra.installed ?? isInstalled(), push_id: extra.push_id ?? undefined, push_on: extra.push_on, lang: extra.lang };
  const key = JSON.stringify(body);
  const tokNow = safe(() => localStorage.getItem("fs-token") || "", "");
  if (key + tokNow === last) return;            // signing in changes the key: the server then links this device to the account
  last = key + tokNow;
  try {
    const tok = safe(() => localStorage.getItem("fs-token") || "", "");
    await fetch(`${API}/api/devices/register`, { method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: key, keepalive: true });
  } catch { /* offline: it will register on the next visit */ }
}

/** The city this device gets alerts for (guest choice, or the account's city). Updates when it changes. */
export function useAlertCity(): string | null {
  const [c, setC] = useState<string | null>(null);
  useEffect(() => { setC(getAlertCity()); const f = () => setC(getAlertCity()); window.addEventListener("fs-alert-city", f); return () => window.removeEventListener("fs-alert-city", f); }, []);
  return c;
}

/** Tell the server this device received (saw) an admin alert, so the admin sees how many devices really got it. Once per alert per device. */
export function ackBroadcast(id: string) {
  const k = "fs-acked"; const done: string[] = safe(() => JSON.parse(localStorage.getItem(k) || "[]"), []);
  if (done.includes(id)) return;
  safe(() => localStorage.setItem(k, JSON.stringify([id, ...done].slice(0, 80))), undefined);
  fetch(`${API}/api/broadcast/ack`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ device_id: deviceId(), broadcast_id: id }), keepalive: true }).catch(() => {});
}
