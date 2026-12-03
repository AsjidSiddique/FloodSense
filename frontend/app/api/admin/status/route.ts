import { NextResponse } from "next/server";
import { sessionRole } from "@/lib/notify/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Admin-only: which integrations are configured and reachable (booleans only, never the secrets). */
export async function GET() {
  const s = await sessionRole();
  if (!s || s.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const has = (k: string) => Boolean(process.env[k]);
  const checks: { name: string; ok: boolean; hint: string }[] = [
    { name: "Supabase URL and anon key", ok: has("NEXT_PUBLIC_SUPABASE_URL") && has("NEXT_PUBLIC_SUPABASE_ANON_KEY"), hint: "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY" },
    { name: "Supabase service role key", ok: has("SUPABASE_SERVICE_ROLE_KEY"), hint: "SUPABASE_SERVICE_ROLE_KEY (needed to send alerts)" },
    { name: "E-mail (Resend)", ok: has("RESEND_API_KEY") && has("RESEND_FROM"), hint: "RESEND_API_KEY and RESEND_FROM" },
    { name: "Push (OneSignal)", ok: has("ONESIGNAL_APP_ID") && has("ONESIGNAL_REST_API_KEY") && has("NEXT_PUBLIC_ONESIGNAL_APP_ID"), hint: "NEXT_PUBLIC_ONESIGNAL_APP_ID, ONESIGNAL_APP_ID, ONESIGNAL_REST_API_KEY (optional)" },
    { name: "Cron secret", ok: has("CRON_SECRET"), hint: "CRON_SECRET (protects /api/cron/evaluate)" },
    { name: "Site URL", ok: has("NEXT_PUBLIC_SITE_URL"), hint: "NEXT_PUBLIC_SITE_URL (links inside e-mails)" },
  ];
  let api = false;
  try {
    const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3500);
    api = (await fetch(`${base}/api/health`, { signal: ctl.signal, cache: "no-store" })).ok; clearTimeout(t);
  } catch {}
  checks.push({ name: "FastAPI reachable", ok: api, hint: "NEXT_PUBLIC_API_URL must point to the running API" });
  let queue: number | null = null;
  try { const { count } = await createAdminClient().from("notifications").select("id", { count: "exact", head: true }).eq("status", "queued"); queue = count ?? 0; } catch {}
  return NextResponse.json({ checks, queue });
}
