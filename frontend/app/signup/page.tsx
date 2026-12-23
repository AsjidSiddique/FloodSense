"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useT } from "@/lib/i18n";
import { getSupabase } from "@/lib/supabase/client";

const COOLDOWN = 60;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

function SignupInner() {
  const router = useRouter();
  const reset = useSearchParams().get("mode") === "reset";
  const { t } = useT();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [wait, setWait] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (wait > 0) { const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); } }, [wait]);

  // The same one-time code serves sign-up and forgot password, so the screen never says whether an account exists.
  const send = async () => {
    setErr(null);
    const sb = getSupabase();
    if (!sb) return setErr("E-mail sign-up is not set up yet.");
    if (!EMAIL_RE.test(email.trim())) return setErr("Please enter a valid e-mail address.");
    setBusy(true);
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return setErr(error.status === 429 ? "Too many e-mails. Please wait a minute and try again." : "The e-mail could not be sent. Please try again.");
    setStep("code"); setWait(COOLDOWN);
  };

  const verify = async () => {
    setErr(null); setBusy(true);
    const { error } = await getSupabase()!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) { setBusy(false); return setErr("That code is wrong or has expired. Ask for a new one."); }
    router.push("/set-password");
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-10">
      <form className="card card-pad" onSubmit={(e) => { e.preventDefault(); step === "email" ? send() : verify(); }}>
        <h1 className="h-section mb-3">{t(reset ? "Reset your password" : "Create account")}</h1>
        {step === "email" ? (
          <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("E-mail")}</span>
            <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-600">{t("If the address can receive our e-mail, a code is on its way. Check Spam too.")}</p>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">{t("Verification code")}</span>
              <input className="field" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required minLength={6} maxLength={10} /></label>
          </>
        )}
        {err && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</p>}
        <button disabled={busy} className="btn-primary mt-5 w-full py-3">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t(step === "email" ? "Send code" : "Verify e-mail")}</button>
        {step === "code" && (
          <div className="mt-3 flex justify-between text-sm">
            <button type="button" className="text-slate-500" onClick={() => { setStep("email"); setCode(""); setErr(null); }}>{t("Change e-mail")}</button>
            <button type="button" className="font-semibold text-sky-600 disabled:text-slate-400" disabled={busy || wait > 0} onClick={send}>{t("Resend code")}{wait > 0 ? ` (${wait}s)` : ""}</button>
          </div>
        )}
        <p className="mt-4 text-center text-sm"><Link href="/login" className="text-sky-600 hover:underline">{t("Back to sign in")}</Link></p>
      </form>
    </div>
  );
}
export default function SignupPage() { return <Suspense><SignupInner /></Suspense>; }
