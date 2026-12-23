"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Bell, Droplets, Eye, EyeOff, Loader2, LogIn, MapPin, ShieldCheck, Star, UserPlus } from "lucide-react";
import { useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { api } from "@/lib/api";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";

type Demo = { name: string; email: string; role: string };

function LoginInner() {
  const q = useSearchParams();
  const router = useRouter();
  const next = q.get("next") || "/";
  const { actor, login, register } = useOps();
  const { t, setLocale } = useT();
  const [mode, setMode] = useState<"login" | "register">(q.get("mode") === "register" ? "register" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<{ accounts: Demo[]; password: string | null }>({ accounts: [], password: null });

  useEffect(() => { api<{ accounts: Demo[]; password: string | null }>("/api/auth/demo-accounts").then(setDemo).catch(() => {}); }, []);
  const [emailFirst, setEmailFirst] = useState(false);
  useEffect(() => { api<{ email_first: boolean }>("/api/auth/config").then((c) => setEmailFirst(c.email_first && supabaseConfigured)).catch(() => {}); }, []);
  useEffect(() => { if (emailFirst && mode === "register") router.replace("/signup"); }, [emailFirst, mode, router]);
  useEffect(() => { if (actor) router.replace(next.startsWith("/") ? next : "/"); }, [actor, next, router]);

  const google = async () => {
    setErr(null); setBusy(true);
    const sb = getSupabase();
    if (!sb) { setErr("Google sign-in is not set up yet (the Supabase keys are missing)."); setBusy(false); return; }
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`, queryParams: { prompt: "select_account" } } });
    if (error) { setErr(error.message); setBusy(false); }          // on success the browser leaves for Google
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setBusy(true);
    try {
      const a = mode === "login" ? await login(email.trim(), pw) : await register({ name: name.trim(), email: email.trim(), password: pw });
      if (a.lang) setLocale(a.lang);
    } catch (x: any) { setErr(x.message); }
    setBusy(false);
  };

  const roleChip: Record<string, string> = { admin: "bg-rose-100 text-rose-700", officer: "bg-indigo-100 text-indigo-700", analyst: "bg-violet-100 text-violet-700", volunteer: "bg-emerald-100 text-emerald-700", citizen: "bg-sky-100 text-sky-700" };

  return (
    <div className="mx-auto grid min-h-[calc(100vh-12rem)] max-w-5xl items-center gap-8 px-4 py-8 lg:grid-cols-2">
      <div className="hidden lg:block">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-glow"><Droplets className="h-7 w-7 text-white" /></span>
        <h2 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900">{t("Your flood watch,")} <span className="text-gradient">{t("saved")}</span>.</h2>
        <ul className="mt-6 space-y-4 text-slate-600">
          {([[MapPin, "Search your city once. It opens automatically every time you come back."], [Star, "Keep your predictions, home and reports in one place."], [Bell, "Receive officer-approved warnings in English or Urdu."], [ShieldCheck, "Role-based access for citizens, volunteers, officers, analysts and admins."]] as [any, string][]).map(([I, tx]) => (
            <li key={tx} className="flex items-start gap-3"><span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-100 text-sky-600"><I className="h-4 w-4" /></span>{t(tx)}</li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-slate-500">{t("Just looking? You can browse the risk map, areas and predictions without an account.")}</p>
      </div>

      <div className="mx-auto w-full max-w-md space-y-4">
        <form onSubmit={submit} className="card card-pad">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {(["login", "register"] as const).map((m) => (
              <button key={m} type="button" onClick={() => { if (m === "register" && emailFirst) return router.push("/signup"); setMode(m); setErr(null); }} className={`rounded-lg py-2 text-sm font-bold transition ${mode === m ? "bg-white text-sky-700 shadow" : "text-slate-500"}`}>{m === "login" ? t("Sign in") : t("Create account")}</button>
            ))}
          </div>

          {supabaseConfigured && (
            <>
              <button type="button" onClick={google} disabled={busy} className="mb-4 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-60">
                <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.4-4.7 7l7.3 5.7c4.3-4 6.8-9.9 6.8-17.2z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.3-5.7c-2 1.4-4.7 2.3-8.6 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
                {t("Continue with Google")}
              </button>
              <div className="mb-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400"><span className="h-px flex-1 bg-slate-200" />{t("or")}<span className="h-px flex-1 bg-slate-200" /></div>
            </>
          )}
          {q.get("error") && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{t("Google sign-in did not finish. Please try again, or use your e-mail and password.")}</p>}
          {q.get("expired") && <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{t("Your session expired. Please sign in again.")}</p>}
          {mode === "register" && (
            <label className="mb-3 block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Full name")}</span>
              <input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} /></label>
          )}
          <label className="mb-3 block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("E-mail")}</span>
            <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder={t("you@example.com")} /></label>
          <label className="mb-1 block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Password")}</span>
            <span className="relative block">
              <input className="field pe-11" type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 8 : 1} />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-700" aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </span></label>
          {mode === "login" && emailFirst && <p className="mt-1 text-end"><Link href="/signup?mode=reset" className="text-xs font-semibold text-sky-600 hover:underline">{t("Forgot password?")}</Link></p>}
          {mode === "register" && <p className="mb-1 text-[11px] text-slate-400">{t("At least 8 characters.")}</p>}
          {err && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
          <button disabled={busy} className="btn-primary mt-5 w-full py-3">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "login" ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />} {mode === "login" ? t("Sign in") : t("Create account")}</button>
          <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">{t("Your saved city, predictions and reports are stored with your account. Passwords are stored hashed.")}</p>
        </form>

        {demo.accounts.length > 0 && (
          <div className="card card-pad !p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{t("Demo accounts")} · {t("password")}: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">{demo.password}</code></p>
            <div className="mt-3 grid gap-1.5">
              {demo.accounts.map((d) => (
                <button key={d.email} type="button" onClick={() => { setMode("login"); setEmail(d.email); setPw(demo.password ?? ""); setErr(null); }} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-start text-sm hover:border-sky-300 hover:bg-sky-50">
                  <span className="min-w-0 truncate font-medium text-slate-800">{d.name.split(" (")[0]}<span className="ms-2 text-xs text-slate-400">{d.email}</span></span>
                  <span className={`chip shrink-0 ${roleChip[d.role] ?? "bg-slate-100 text-slate-600"}`}>{d.role}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-400">{t("Tap an account to fill the form, then press Sign in.")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
export default function LoginPage() { return <Suspense><LoginInner /></Suspense>; }
