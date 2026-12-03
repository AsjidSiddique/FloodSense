/** SERVER ONLY. Thin wrappers around the Brevo or Resend (email) and OneSignal (push) REST APIs. */
const clean = (v?: string) => (v || "").trim().replace(/^["']|["']$/g, "").trim();

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
export const absoluteUrl = (path?: string | null) => (path ? (path.startsWith("http") ? path : `${SITE()}${path}`) : SITE() || undefined);

export const emailConfigured = () => Boolean((process.env.BREVO_API_KEY && process.env.BREVO_FROM) || (process.env.RESEND_API_KEY && process.env.RESEND_FROM));
export const pushConfigured = () => Boolean(process.env.ONESIGNAL_APP_ID && process.env.ONESIGNAL_REST_API_KEY);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

export function emailHtml(title: string, body: string, url?: string | null) {
  const link = absoluteUrl(url);
  return `<div style="font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:24px">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0">
    <div style="background:linear-gradient(135deg,#0a1530,#0369a1);padding:20px 24px;color:#fff;font-weight:700;font-size:18px">FloodSense</div>
    <div style="padding:24px;color:#0f172a">
      <h2 style="margin:0 0 12px;font-size:20px">${esc(title)}</h2>
      <p style="margin:0 0 20px;line-height:1.6;color:#334155">${esc(body)}</p>
      ${link ? `<a href="${esc(link)}" style="display:inline-block;background:#0ea5e9;color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600">Open FloodSense</a>` : ""}
    </div>
    <div style="padding:14px 24px;font-size:12px;color:#94a3b8;border-top:1px solid #e2e8f0">You receive this because you enabled flood alerts. Change this any time in Account.</div>
  </div></div>`;
}

export async function sendEmail(to: string, subject: string, body: string, url?: string | null): Promise<string> {
  if (clean(process.env.BREVO_API_KEY)) {                                   // free, no domain needed: verify one sender address in Brevo
    const m = clean(process.env.BREVO_FROM).match(/^(.*?)\s*<([^>]+)>$/);
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": clean(process.env.BREVO_API_KEY), "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: m?.[1] || "FloodSense Alerts", email: m?.[2] || clean(process.env.BREVO_FROM) }, to: [{ email: to }], subject, htmlContent: emailHtml(subject, body, url), textContent: `${body}\n\n${absoluteUrl(url) ?? ""}` }),
    });
    const j: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.message || `Brevo HTTP ${res.status}`);
    return String(j.messageId ?? "brevo");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESEND_FROM, to: [to], subject, html: emailHtml(subject, body, url), text: `${body}\n\n${absoluteUrl(url) ?? ""}` }),
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.message || j.error || `Resend HTTP ${res.status}`);
  return j.id as string;
}

/** Push to up to 2000 users at once by their external id (= Supabase user id). */
export async function sendPush(userIds: string[], title: string, body: string, url?: string | null): Promise<string> {
  const res = await fetch("https://api.onesignal.com/notifications?c=push", {
    method: "POST",
    headers: { Authorization: `${clean(process.env.ONESIGNAL_REST_API_KEY).startsWith("os_") ? "Key" : "Basic"} ${clean(process.env.ONESIGNAL_REST_API_KEY)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      app_id: clean(process.env.ONESIGNAL_APP_ID),
      target_channel: "push",
      include_aliases: { external_id: userIds },
      headings: { en: title },
      contents: { en: body },
      ...(absoluteUrl(url) ? { url: absoluteUrl(url) } : {}),
    }),
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.id) {
    const why = j.errors ? (Array.isArray(j.errors) ? j.errors.join("; ") : JSON.stringify(j.errors)) : `OneSignal HTTP ${res.status}`;
    throw new Error(why);
  }
  return j.id as string;
}
