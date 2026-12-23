"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { getSupabase } from "@/lib/supabase/client";

const strength = (p: string) => [p.length >= 8, p.length >= 12, /[a-z]/.test(p) && /[A-Z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;

export default function SetPasswordPage() {
  const router = useRouter();
  const { t } = useT();
  const { passwordSet } = useOps();
  const [verified, setVerified] = useState<boolean | null>(null);
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setVerified(false); return; }
    sb.auth.getSession().then(({ data }) => setVerified(!!data.session));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null);
    if (pw.length < 8) return setErr("The password needs at least 8 characters.");
    if (pw !== again) return setErr("The two passwords do not match.");
    setBusy(true);
    try {
      const sb = getSupabase()!;
      const { error } = await sb.auth.updateUser({ password: pw });
      const code = (error as { code?: string } | null)?.code;
      if (error && code !== "same_password") throw new Error(code === "weak_password" ? "That password is too weak. Make it longer or less common." : "Your link or code has expired. Please start again.");
      const { data } = await sb.auth.getSession();
      if (!data.session) throw new Error("Your link or code has expired. Please start again.");
      await passwordSet(data.session.access_token);
      router.replace("/");
    } catch (x: any) { setErr(x.message); setBusy(false); }
  };

  if (verified === null) return <div className="grid py-20 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-sky-600" /></div>;
  const s = strength(pw);
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10">
      {!verified ? (
        <div className="card card-pad text-center">
          <p className="mb-3 text-sm text-slate-600">{t("Please verify your e-mail first. The code may have expired.")}</p>
          <Link href="/signup" className="btn-primary">{t("Get a new code")}</Link>
        </div>
      ) : (
        <form onSubmit={save} className="card card-pad">
          <h1 className="h-section mb-3">{t("Set your password")}</h1>
          <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("New password")}</span>
            <input className="field" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required minLength={8} maxLength={72} /></label>
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-1.5 flex-1 rounded ${i > s ? "bg-slate-200" : s < 3 ? "bg-rose-500" : s < 4 ? "bg-amber-500" : "bg-emerald-500"}`} />)}
          </div>
          <p className="mb-3 mt-1 text-[11px] text-slate-400">{pw ? t(s < 3 ? "Weak" : s < 4 ? "Fair" : "Strong") : t("At least 8 characters.")}</p>
          <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Confirm password")}</span>
            <input className="field" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required maxLength={72} /></label>
          {err && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
          <button disabled={busy} className="btn-primary mt-5 w-full py-3">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("Save password")}</button>
        </form>
      )}
    </div>
  );
}
