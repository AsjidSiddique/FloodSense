"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, LogIn, UserPlus } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Spinner } from "@/components/ui";

/** Sign-in prompt shown in place of a page (or a feature) that needs an account. Guests can still browse everything else. */
export function SignInCard({ title = "Sign in to continue", text = "Create a free account to save your city, predictions, home and reports. You can browse the map and areas without one." }: { title?: string; text?: string }) {
  const path = usePathname();
  const next = encodeURIComponent(path || "/");
  return (
    <div className="mx-auto max-w-lg px-4 py-14 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-glow"><Lock className="h-7 w-7" /></span>
      <h2 className="mt-4 text-xl font-bold text-slate-900">{title}</h2>
      <p className="muted mt-1.5">{text}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        <Link href={`/login?next=${next}`} className="btn-primary"><LogIn className="h-4 w-4" /> Sign in</Link>
        <Link href={`/login?mode=register&next=${next}`} className="btn-ghost"><UserPlus className="h-4 w-4" /> Create account</Link>
      </div>
    </div>
  );
}

/** Shows children only when the visitor has the needed access. The API enforces the same rules. */
export default function Gate({ need = "user", children }: { need?: "user" | "staff" | "admin"; children: React.ReactNode }) {
  const { loading, user, isStaff, isAdmin } = useAuth();
  const box = (title: string, text: string) => (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Lock className="h-7 w-7" /></span>
      <h2 className="mt-4 text-xl font-bold text-slate-900">{title}</h2>
      <p className="muted mt-1">{text}</p>
    </div>
  );
  if (loading) return <Spinner label="Checking access" />;
  if (!user) return <SignInCard title="Sign in required" text={need === "user" ? undefined : "This area is for the FloodSense team. Please sign in with your staff account."} />;
  if (need === "admin" && !isAdmin) return box("Admins only", "Your role does not have access to this page.");
  if (need === "staff" && !isStaff) return box("Staff only", "This area is for officers, analysts and admins.");
  return <>{children}</>;
}
