"use client";
/** Optional Firebase Cloud Messaging push (free Spark plan, no card). Off unless the NEXT_PUBLIC_FIREBASE_* variables are set. */
import { opsApi } from "@/lib/auth/ops";

const cfg = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY, authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID, appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
const VAPID = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
export const fcmConfigured = Boolean(cfg.apiKey && cfg.projectId && cfg.messagingSenderId && cfg.appId && VAPID);
const KEY = "fs-fcm-token";
export const fcmRegistered = () => typeof window !== "undefined" && !!localStorage.getItem(KEY);

/** Ask permission, get this device's FCM token and store it on the API (linked to the signed-in user). */
export async function enableFcm(): Promise<{ ok: boolean; message: string }> {
  if (!fcmConfigured) return { ok: false, message: "Firebase is not configured (NEXT_PUBLIC_FIREBASE_* variables)." };
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return { ok: false, message: "This browser does not support web push." };
  try {
    if (Notification.permission === "default") await Notification.requestPermission();
    if (Notification.permission !== "granted") return { ok: false, message: "Notifications are blocked. Allow them in the browser settings." };
    const reg = await navigator.serviceWorker.getRegistration("/");
    if (!reg) return { ok: false, message: "The service worker is not active yet. Use a production build (npm run build && npm start) or the deployed site, then reload." };
    const { initializeApp, getApps, getApp } = await import("firebase/app");
    const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
    if (!(await isSupported())) return { ok: false, message: "Firebase messaging is not supported in this browser." };
    const app = getApps().length ? getApp() : initializeApp(cfg as Record<string, string>);
    const token = await getToken(getMessaging(app), { vapidKey: VAPID, serviceWorkerRegistration: reg });
    if (!token) return { ok: false, message: "No token received." };
    await opsApi("/api/push/register", { method: "POST", json: { token, platform: "web" } });
    localStorage.setItem(KEY, token);
    return { ok: true, message: "This device will receive alert notifications." };
  } catch (e: any) { return { ok: false, message: e?.message ?? "Could not enable push." }; }
}

export async function disableFcm(): Promise<void> {
  const token = localStorage.getItem(KEY);
  if (token) { try { await opsApi("/api/push/unregister", { method: "POST", json: { token } }); } catch {} localStorage.removeItem(KEY); }
}
