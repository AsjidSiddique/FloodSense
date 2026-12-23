"use client";
import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { report } from "@/lib/diag";
import { deviceId, getAlertCity, registerDevice } from "@/lib/alerts/device";

const APP_ID = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
let started: Promise<any> | null = null;

const boot = () => (started ??= (async () => {
  const OneSignal = (await import("react-onesignal")).default;
  await OneSignal.init({ appId: APP_ID!, allowLocalhostAsSecureOrigin: true, serviceWorkerPath: "sw.js" });
  return OneSignal;
})());

/** OneSignal for EVERYONE (guests too). The device is tagged with its alert city, so an admin can push to "all devices in Karachi". */
export default function PushInit() {
  const { user } = useAuth();
  useEffect(() => {
    if (!APP_ID) return;
    let off = () => {};
    (async () => {
      const OS = await boot();
      if (user) await OS.login(user.id);
      const tag = () => { const c = getAlertCity(); if (c) OS.User.addTag("city", c); else OS.User.removeTag("city"); OS.User.addTag("device", deviceId()); };   // "device" lets the server answer one phone (shelter requests)
      const sync = () => { const on = Boolean(OS.User.PushSubscription.optedIn); try { localStorage.setItem("fs-push-on", on ? "1" : "0"); } catch {} registerDevice({ push_on: on, push_id: OS.User.PushSubscription.id ?? null }); };
      tag(); sync();
      const onCity = () => { tag(); sync(); };
      window.addEventListener("fs-alert-city", onCity);
      OS.User.PushSubscription.addEventListener("change", sync);
      off = () => { window.removeEventListener("fs-alert-city", onCity); OS.User.PushSubscription.removeEventListener("change", sync); };
    })().catch((e: any) => report({ level: "error", area: "push", problem: `OneSignal could not start: ${e?.message || e}`, fix: "Check NEXT_PUBLIC_ONESIGNAL_APP_ID is the App ID of the OneSignal app whose Site URL is exactly this site (OneSignal > Settings > Push & In-App > Web). Then Redeploy Vercel." }));
    return () => off();
  }, [user]);
  return null;
}

export const pushAvailable = Boolean(APP_ID);

/** Asks the browser for permission and says in words why it did or did not work. */
export async function enablePushDetailed(): Promise<{ ok: boolean; reason: string }> {
  if (!APP_ID) return { ok: false, reason: "Push is not set up on this site (NEXT_PUBLIC_ONESIGNAL_APP_ID is missing on Vercel)." };
  if (typeof Notification === "undefined") return { ok: false, reason: "This browser cannot show notifications. On iPhone, add the site to the Home Screen first (iOS 16.4 or newer)." };
  if (Notification.permission === "denied") return { ok: false, reason: "Notifications are blocked for this site. Click the lock icon next to the address > Site settings > Notifications > Allow, then try again." };
  try {
    const OS = await boot();
    await OS.Notifications.requestPermission();
    if (Notification.permission !== "granted") return { ok: false, reason: "Permission was not given. Press Allow when the browser asks." };
    const c = getAlertCity(); if (c) OS.User.addTag("city", c);
    await OS.User.PushSubscription.optIn();
    let on = false;
    for (let i = 0; i < 10 && !on; i++) { on = Boolean(OS.User.PushSubscription.optedIn && OS.User.PushSubscription.id); if (!on) await new Promise((r) => setTimeout(r, 500)); }
    try { localStorage.setItem("fs-push-on", on ? "1" : "0"); } catch {}
    registerDevice({ push_on: on, push_id: OS.User.PushSubscription.id ?? null });
    if (!on) { report({ level: "error", area: "push", problem: "Permission is granted but OneSignal did not create a subscription.", fix: "In OneSignal > Settings > Push & In-App > Web, the Site URL must be exactly this site's address (https, no slash). Then reload and try again." }); return { ok: false, reason: "Allowed, but the subscription was not created. The OneSignal site address may not match this site (see the browser console)." }; }
    return { ok: true, reason: "Notifications are ON for this device." };
  } catch (e: any) {
    report({ level: "error", area: "push", problem: `could not subscribe: ${e?.message || e}`, fix: "Check NEXT_PUBLIC_ONESIGNAL_APP_ID and that the OneSignal Web Site URL equals this site." });
    return { ok: false, reason: `Could not subscribe: ${e?.message || e}` };
  }
}
export async function enablePush(): Promise<boolean> { return (await enablePushDetailed()).ok; }
