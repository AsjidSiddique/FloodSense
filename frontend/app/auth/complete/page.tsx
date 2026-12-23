"use client";
import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";

/** Last step of "Continue with Google": turn the Supabase session into a FloodSense sign-in, then go where the user wanted. */
function Inner() {
  const router = useRouter();
  const q = useSearchParams();
  const { googleLogin } = useOps();
  const { t, setLocale } = useT();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const next = q.get("next") || "/";
    (async () => {
      try {
        const sb = getSupabase();
        const { data } = (await sb?.auth.getSession()) ?? { data: { session: null } };
        if (!data.session) throw new Error("no session");
        const a = await googleLogin(data.session.access_token);
        if (a.lang) setLocale(a.lang);
        router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/");
      } catch { router.replace("/login?error=google"); }
    })();
  }, [googleLogin, q, router, setLocale]);

  return <div className="grid min-h-[50vh] place-items-center text-slate-500"><span className="flex items-center gap-2"><Loader2 className="h-5 w-5 animate-spin" /> {t("Signing you in...")}</span></div>;
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
