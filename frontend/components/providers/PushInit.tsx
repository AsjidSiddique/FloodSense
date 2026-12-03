"use client";
import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { fcmConfigured } from "@/lib/pwa/fcm";
import { report } from "@/lib/diag";
import { getAlertCity, registerDevice } from "@/lib/alerts/device";

// Firebase push and OneSignal are alternatives: if Firebase is configured, OneSignal stays off.
const APP_ID = fcmConfigured ? undefined : process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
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
      const tag = () => { const c = getAlertCity(); if (c) OS.User.addTag("city", c); else OS.User.removeTag("city"); };
      const sync = () => registerDevice({ push_on: Boolean(OS.User.PushSubscription.optedIn), push_id: OS.User.PushSubscription.id ?? null });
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

/** Asks the browser for permission and returns true when subscribed. */
export async function enablePush(): Promise<boolean> {
  if (!APP_ID) return false;
  const OS = await boot();
  await OS.Notifications.requestPermission();
  const c = getAlertCity(); if (c) OS.User.addTag("city", c);
  const on = Boolean(OS.User.PushSubscription.optedIn);
  registerDevice({ push_on: on, push_id: OS.User.PushSubscription.id ?? null });
  return on;
}
