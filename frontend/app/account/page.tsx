"use client";
import Avatar from "@/components/ui/Avatar";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, Download, KeyRound, Languages, LogOut, MapPin, Monitor, Save, ShieldCheck, Smartphone, Trash2, UserRound } from "lucide-react";
import { opsApi, useOps } from "@/lib/auth/ops";
import { useAuth } from "@/components/providers/AuthProvider";
import { useT } from "@/lib/i18n";
import Need from "@/components/ui/Need";
import MyCity from "@/components/features/MyCity";
import { PageHead } from "@/components/ui";
import { usePwa } from "@/lib/pwa/pwa";
import { useConsent } from "@/lib/auth/consent";
import { clearCache } from "@/lib/api/cache";

const COLORS = ["#0ea5e9", "#6366f1", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#64748b"];
type Sess = { id: string; device: string; created_at: string; current: boolean };

export default function AccountPage() { return <Need signedIn><Account /></Need>; }

function Account() {
  const { actor, refresh } = useOps();
  const { signOut, isStaff } = useAuth();
  const { t, locale, setLocale } = useT();
  const [name, setName] = useState(actor?.name ?? "");
  const [cur, setCur] = useState("");
  const [nw, setNw] = useState("");
  const A = actor as any;
  const pwa = usePwa();
  const { given, withdraw } = useConsent();
  const [phone, setPhone] = useState(A?.phone ?? "");
  const [note, setNote] = useState(A?.area_note ?? "");
  const [avatar, setAvatar] = useState<string>(A?.avatar ?? COLORS[0]);
  const photo = avatar && !avatar.startsWith("#") ? avatar : null;
  // pick a photo, shrink it to 256 px JPEG (about 20 to 40 KB) and keep it with the account
  const pickPhoto = async (f?: File) => {
    if (!f || !f.type.startsWith("image/")) return;
    try {
      const bmp = await createImageBitmap(f);
      const k = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
      let q = 0.82, url = c.toDataURL("image/jpeg", q);
      while (url.length > 60000 && q > 0.4) { q -= 0.1; url = c.toDataURL("image/jpeg", q); }
      setAvatar(url);
      await opsApi("/api/auth/profile", { method: "PATCH", json: { avatar: url } }); refresh(); say("prof", true, t("Photo saved."));
    } catch { say("prof", false, t("Could not save the photo.")); }
  };
  const [email, setEmail] = useState(actor?.email ?? "");
  const [emailPw, setEmailPw] = useState("");
  const [delPw, setDelPw] = useState("");
  const [sessions, setSessions] = useState<Sess[]>([]);
  const loadSessions = () => opsApi<Sess[]>("/api/auth/sessions").then(setSessions).catch(() => {});
  useEffect(() => { loadSessions(); }, []);
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const say = (k: string, ok: boolean, text: string) => setMsg((m) => ({ ...m, [k]: { ok, text } }));
  const Msg = ({ k }: { k: string }) => msg[k] ? <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-sm ${msg[k].ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{msg[k].text}</p> : null;
  if (!actor) return null;

  const saveName = async () => { try { await opsApi("/api/auth/profile", { method: "PATCH", json: { name } }); refresh(); say("name", true, t("Saved.")); } catch (e: any) { say("name", false, e.message); } };
  const savePw = async () => { try { await opsApi("/api/auth/password", { method: "POST", json: { current: cur, new: nw } }); setCur(""); setNw(""); say("pw", true, t("Password changed.")); } catch (e: any) { say("pw", false, e.message); } };
  const saveProfile = async () => { try { await opsApi("/api/auth/profile", { method: "PATCH", json: { phone, area_note: note, avatar } }); refresh(); say("prof", true, t("Saved.")); } catch (e: any) { say("prof", false, e.message); } };
  const saveEmail = async () => { try { await opsApi("/api/auth/email", { method: "POST", json: { email, password: emailPw } }); setEmailPw(""); refresh(); say("email", true, t("E-mail changed.")); } catch (e: any) { say("email", false, e.message); } };
  const signOutOthers = async () => { try { await opsApi("/api/auth/sessions/sign-out-others", { method: "POST" }); loadSessions(); say("sess", true, t("Other devices signed out.")); } catch (e: any) { say("sess", false, e.message); } };
  const exportData = async () => {
    try {
      const d = await opsApi<unknown>("/api/auth/export");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })); a.download = "floodsense-my-data.json"; a.click();
    } catch (e: any) { say("data", false, e.message); }
  };
  const deleteAccount = async () => {
    if (!confirm(t("Delete your account for good? This cannot be undone."))) return;
    try { await opsApi("/api/auth/delete-account", { method: "POST", json: { password: delPw } }); clearCache(); try { localStorage.removeItem("fs-token"); } catch {} window.location.href = "/"; } catch (e: any) { say("data", false, e.message); }
  };
  const setLang = async (l: "en" | "ur") => { setLocale(l); try { await opsApi("/api/ops/me", { method: "PATCH", json: { lang: l } }); refresh(); } catch {} };
  const [notif, setNotif] = useState<string>(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  const askNotif = async () => { if (typeof Notification === "undefined") return; setNotif(await Notification.requestPermission()); };
  const setAlerts = async (on: boolean) => { try { await opsApi("/api/ops/me", { method: "PATCH", json: { alerts_on: on } }); refresh(); } catch {} };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <PageHead title={t("My account")} subtitle={t("Your saved city, language and sign-in details.")} />

      <section className="card card-pad">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={actor.name} src={photo} color={avatar.startsWith("#") ? avatar : COLORS[0]} className="h-16 w-16 rounded-2xl text-xl" />
          <div className="min-w-0 flex-1"><p className="truncate text-lg font-bold text-slate-900">{actor.name.split(" (")[0]}</p><p className="truncate text-sm text-slate-500">{actor.email}</p></div>
          <span className="chip bg-sky-100 uppercase tracking-wider text-sky-700"><ShieldCheck className="h-3.5 w-3.5" /> {actor.role}</span>
        </div>
        {isStaff && <Link href="/admin" className="btn-ghost mt-4">{t("Open admin control")}</Link>}
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><MapPin className="h-5 w-5 text-sky-600" /> {t("My city")}</h2>
        <p className="muted mb-4 mt-1">{t("Search once. Your city is saved to your account and opens on the dashboard every time you use the app.")}</p>
        <MyCity />
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><UserRound className="h-5 w-5 text-sky-600" /> {t("Profile")}</h2>
        <div className="mt-3 flex gap-2"><input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} aria-label={t("Name")} /><button onClick={saveName} disabled={name.trim().length < 2 || name === actor.name} className="btn-primary shrink-0"><Save className="h-4 w-4" /> {t("Save")}</button></div>
        <Msg k="name" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input className="field" inputMode="tel" placeholder={t("Phone (0300-1234567)")} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} aria-label={t("Phone")} />
          <input className="field" placeholder={t("Area note, e.g. street or landmark near home")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} aria-label={t("Area note")} />
        </div>
        <div className="mt-3 flex items-center gap-2"><label className="btn-ghost cursor-pointer px-3 py-1.5 text-xs">{t("Upload photo")}<input type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} /></label>{photo && <button onClick={() => setAvatar(COLORS[0])} className="btn-ghost px-3 py-1.5 text-xs">{t("Remove photo")}</button>}<span className="text-xs font-semibold text-slate-500">{t("Colour")}</span>{COLORS.map((k) => <button key={k} aria-label={k} onClick={() => setAvatar(k)} className={`h-7 w-7 rounded-full ring-offset-2 ${avatar === k ? "ring-2 ring-slate-700" : ""}`} style={{ background: k }} />)}
          <button onClick={saveProfile} className="btn-primary ml-auto"><Save className="h-4 w-4" /> {t("Save")}</button></div>
        <Msg k="prof" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500"><Languages className="h-3.5 w-3.5" /> {t("Language")}</p>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">{(["en", "ur"] as const).map((l) => <button key={l} onClick={() => setLang(l)} className={`rounded-lg py-2 text-sm font-bold ${locale === l ? "bg-white text-sky-700 shadow" : "text-slate-500"}`}>{l === "en" ? "English" : "اردو"}</button>)}</div></div>
          <div><p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-500"><BellRing className="h-3.5 w-3.5" /> {t("Flood alerts for my city")}</p>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">{[[true, "On"], [false, "Off"]].map(([v, l]) => <button key={String(v)} onClick={() => setAlerts(v as boolean)} className={`rounded-lg py-2 text-sm font-bold ${!!actor.alerts_on === v ? "bg-white text-sky-700 shadow" : "text-slate-500"}`}>{t(l as string)}</button>)}</div>
            {notif !== "unsupported" && <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500"><span>{notif === "granted" ? t("Notifications are on for this device.") : notif === "denied" ? t("Notifications are blocked in the browser settings.") : t("Get a notification on this device when your city turns High or Severe.")}</span>{notif === "default" && <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={askNotif}>{t("Allow notifications")}</button>}</div>}</div>
        </div>
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><KeyRound className="h-5 w-5 text-sky-600" /> {t("Change password")}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input className="field" type="password" placeholder={t("Current password")} value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
          <input className="field" type="password" placeholder={t("New password (8+ characters)")} value={nw} onChange={(e) => setNw(e.target.value)} autoComplete="new-password" />
        </div>
        <button onClick={savePw} disabled={!cur || nw.length < 8} className="btn-primary mt-3">{t("Update password")}</button>
        <Msg k="pw" />
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><UserRound className="h-5 w-5 text-sky-600" /> {t("E-mail")}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label={t("E-mail")} autoComplete="email" />
          <input className="field" type="password" placeholder={t("Confirm with your password")} value={emailPw} onChange={(e) => setEmailPw(e.target.value)} autoComplete="current-password" />
        </div>
        <button onClick={saveEmail} disabled={!emailPw || email === actor.email} className="btn-primary mt-3">{t("Change e-mail")}</button>
        <Msg k="email" />
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><Smartphone className="h-5 w-5 text-sky-600" /> {t("Install on your phone")}</h2>
        <p className="muted mb-3 mt-1">{pwa?.installed ? t("FloodSense is installed on this device. It opens fast and shows your last data even with weak signal.") : t("Add FloodSense to your home screen. It opens like an app, loads faster and keeps your last data when the network drops.")}</p>
        {!pwa?.installed && (pwa?.canInstall
          ? <button className="btn-primary" onClick={() => pwa.install()}><Download className="h-4 w-4" /> {t("Install app")}</button>
          : <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{pwa?.ios ? t("On iPhone: tap the Share button in Safari, then Add to Home Screen.") : t("On Android: open the browser menu (three dots), then Install app or Add to Home screen.")}</p>)}
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><Monitor className="h-5 w-5 text-sky-600" /> {t("Signed-in devices")}</h2>
        <div className="mt-3 divide-y divide-slate-100">
          {sessions.map((s) => <div key={s.id} className="flex items-center justify-between py-2 text-sm"><span>{s.device}{s.current && <span className="chip ml-2 bg-emerald-100 text-emerald-700">{t("This device")}</span>}</span><span className="text-xs text-slate-400">{new Date(s.created_at).toLocaleDateString()}</span></div>)}
        </div>
        {sessions.length > 1 && <button onClick={signOutOthers} className="btn-ghost mt-3">{t("Sign out other devices")}</button>}
        <Msg k="sess" />
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-sky-600" /> {t("Privacy and consent")}</h2>
        <p className="muted mb-3 mt-1">{t("FloodSense asks before it uses your location or photos. You can withdraw here.")}</p>
        {(["location", "photo"] as const).map((k) => (
          <div key={k} className="flex items-center justify-between border-t border-slate-100 py-2 text-sm first:border-0">
            <span>{k === "location" ? t("Location") : t("Photos")}: <b>{given[k] ? t("Allowed") : t("Not allowed")}</b></span>
            {given[k] && <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => withdraw(k)}>{t("Withdraw")}</button>}
          </div>))}
      </section>

      <section className="card card-pad">
        <h2 className="h-section flex items-center gap-2"><Download className="h-5 w-5 text-sky-600" /> {t("My data")}</h2>
        <p className="muted mb-3 mt-1">{t("Download your profile, saved places and predictions as a file, or delete your account.")}</p>
        <button onClick={exportData} className="btn-ghost"><Download className="h-4 w-4" /> {t("Download my data")}</button>
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
          <input className="field" type="password" placeholder={t("Password to delete account")} value={delPw} onChange={(e) => setDelPw(e.target.value)} autoComplete="current-password" />
          <button onClick={deleteAccount} disabled={!delPw} className="btn-danger"><Trash2 className="h-4 w-4" /> {t("Delete account")}</button>
        </div>
        <Msg k="data" />
      </section>

      <button onClick={signOut} className="btn-danger w-full py-3"><LogOut className="h-4 w-4" /> {t("Sign out")}</button>
    </div>
  );
}
