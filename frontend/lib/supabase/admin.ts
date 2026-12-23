import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

/** SERVER ONLY. Service-role client: bypasses RLS. Never import this from a "use client" file. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_URL not set");
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
