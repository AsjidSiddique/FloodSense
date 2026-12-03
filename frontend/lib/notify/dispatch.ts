import { createAdminClient } from "../supabase/admin";
import { emailConfigured, pushConfigured, sendEmail, sendPush } from "./providers";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** SERVER ONLY. Sends queued notifications (email via Resend, push via OneSignal) and records the result. */
export async function dispatchQueued(limit = 100) {
  const sb = createAdminClient();
  const { data: rows, error } = await sb
    .from("notifications")
    .select("id,user_id,channel,title,body,url,attempts,profiles!inner(email)")
    .eq("status", "queued")
    .lt("attempts", 3)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);

  const stats = { sent: 0, failed: 0, skipped: 0, total: rows?.length ?? 0 };
  const mark = async (ids: string[], patch: Record<string, unknown>) => { if (ids.length) await sb.from("notifications").update(patch).in("id", ids); };

  // in-app: already visible in the inbox, just close the queue entry
  const inApp = (rows ?? []).filter((r: any) => r.channel === "in_app");
  await mark(inApp.map((r: any) => r.id), { status: "sent", sent_at: new Date().toISOString() });
  stats.sent += inApp.length;

  // push: group identical messages and send them in one OneSignal call per 1000 users
  const pushRows = (rows ?? []).filter((r: any) => r.channel === "push");
  if (pushRows.length) {
    if (!pushConfigured()) {
      await mark(pushRows.map((r: any) => r.id), { status: "skipped", error: "ONESIGNAL_APP_ID / ONESIGNAL_REST_API_KEY not set" });
      stats.skipped += pushRows.length;
    } else {
      const groups = new Map<string, any[]>();
      pushRows.forEach((r: any) => { const k = `${r.title}||${r.body}||${r.url ?? ""}`; groups.set(k, [...(groups.get(k) ?? []), r]); });
      for (const list of Array.from(groups.values())) {
        for (let i = 0; i < list.length; i += 1000) {
          const chunk = list.slice(i, i + 1000);
          try {
            const id = await sendPush(chunk.map((r) => r.user_id), chunk[0].title, chunk[0].body, chunk[0].url);
            await mark(chunk.map((r) => r.id), { status: "sent", sent_at: new Date().toISOString(), provider_id: id, error: null });
            stats.sent += chunk.length;
          } catch (e: any) {
            console.error(`[FloodSense] push FAILED: ${e.message}. Check ONESIGNAL_APP_ID / ONESIGNAL_REST_API_KEY on Vercel (App API Key, same OneSignal app, no quotes).`);
            for (const r of chunk) await sb.from("notifications").update({ status: r.attempts + 1 >= 3 ? "failed" : "queued", attempts: r.attempts + 1, error: String(e.message).slice(0, 300) }).eq("id", r.id);
            stats.failed += chunk.length;
          }
        }
      }
    }
  }

  // email: one by one (Resend allows about 10 requests per second)
  const mailRows = (rows ?? []).filter((r: any) => r.channel === "email");
  if (mailRows.length && !emailConfigured()) {
    console.error("[FloodSense] e-mail skipped: set BREVO_API_KEY + BREVO_FROM (free, no domain) on Vercel, or RESEND_API_KEY + RESEND_FROM.");
    await mark(mailRows.map((r: any) => r.id), { status: "skipped", error: "no e-mail provider: set BREVO_API_KEY + BREVO_FROM (or RESEND_API_KEY + RESEND_FROM)" });
    stats.skipped += mailRows.length;
  } else {
    for (const r of mailRows as any[]) {
      const to = r.profiles?.email;
      if (!to) { await mark([r.id], { status: "skipped", error: "user has no e-mail" }); stats.skipped++; continue; }
      try {
        const id = await sendEmail(to, r.title, r.body, r.url);
        await mark([r.id], { status: "sent", sent_at: new Date().toISOString(), provider_id: id, error: null });
        stats.sent++;
      } catch (e: any) {
        console.error(`[FloodSense] e-mail FAILED: ${e.message}`);
        await sb.from("notifications").update({ status: r.attempts + 1 >= 3 ? "failed" : "queued", attempts: r.attempts + 1, error: String(e.message).slice(0, 300) }).eq("id", r.id);
        stats.failed++;
      }
      await sleep(120);
    }
  }
  return stats;
}
