import { createUserClient } from "../supabase/server";

/** Returns the signed-in user and role from cookies, or null. */
export async function sessionRole() {
  const sb = createUserClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await sb.from("profiles").select("role,is_active,email").eq("id", user.id).maybeSingle();
  if (!profile?.is_active) return null;
  return { sb, user, role: profile.role as "user" | "analyst" | "admin", email: profile.email as string | null };
}

export const isCron = (req: Request) => {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && req.headers.get("authorization") === `Bearer ${secret}`;
};
