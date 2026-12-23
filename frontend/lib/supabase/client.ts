"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigured } from "./config";

let client: SupabaseClient | null = null;

/** Browser Supabase client, or null when Supabase is not configured (guest mode). */
export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) client = createBrowserClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
  return client;
}

/**
 * Supabase used as a DATA store from the browser (predictions, city snapshots...). Off by default: the website signs in
 * through the FloodSense API, so the browser has no Supabase session and these tables would answer 401/403. The pages
 * fall back to the API instead. Set NEXT_PUBLIC_USE_SUPABASE_DATA=1 only if you sign users in with Supabase and ran supabase/2_rls.sql.
 */
export function getSupabaseData(): SupabaseClient | null {
  return process.env.NEXT_PUBLIC_USE_SUPABASE_DATA === "1" ? getSupabase() : null;
}
