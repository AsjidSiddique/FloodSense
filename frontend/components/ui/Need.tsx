"use client";
import { Lock } from "lucide-react";
import { OpsRole, useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { Spinner } from "@/components/ui";
import { SignInCard } from "@/components/ui/Gate";

/** Page-level role gate. The API enforces the same rules. Guests get a sign-in card. */
export default function Need({ roles, signedIn = false, children }: { roles?: OpsRole[]; signedIn?: boolean; children: React.ReactNode }) {
  const { actor, ready } = useOps();
  const { t } = useT();
  if (!ready) return <Spinner />;
  if ((signedIn || roles) && !actor) return <SignInCard title={t("Sign in required")} text={roles ? t("This page is for the FloodSense team. Please sign in with your staff account.") : undefined} />;
  if (roles && actor && !roles.includes(actor.role)) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Lock className="h-7 w-7" /></span>
        <h2 className="mt-4 text-xl font-bold text-slate-900">{t("This page is not for your role")}</h2>
        <p className="muted mt-1">{t("Needed")}: {roles.join(", ")}. {t("You are")}: {actor.role}.</p>
      </div>
    );
  }
  return <>{children}</>;
}
