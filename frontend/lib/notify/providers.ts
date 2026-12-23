/** SERVER ONLY. Thin wrappers around the Resend (email) and OneSignal (push) REST APIs. */
const clean = (v?: string) => (v || "").trim().replace(/^["']|["']$/g, "").trim();

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
export const absoluteUrl = (path?: string | null) => (path ? (path.startsWith("http") ? path : `${SITE()}${path}`) : SITE() || undefined);

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM);
export const pushConfigured = () => Boolean(process.env.ONESIGNAL_APP_ID && process.env.ONESIGNAL_REST_API_KEY);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

const SUPPORT = () => clean(process.env.SUPPORT_EMAIL) || "alerts@viro.pk";
const stampPkt = () => new Date().toLocaleString("en-GB", { timeZone: "Asia/Karachi", weekday: "long", day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) + " PKT";

/** Same look as the alerts the API sends (see backend/app/services/mailer.py): coloured band, time, what to do, help address. */
export function emailHtml(title: string, body: string, url?: string | null) {
  const link = absoluteUrl(url), site = SITE(), when = stampPkt(), help = SUPPORT(), color = "#ea580c", soft = "#ffedd5";
  const tips = ["Avoid low-lying areas, underpasses and river banks.", "Pack documents, medicines and water in one bag.", "Know your nearest shelter in FloodSense."]
    .map((t) => `<tr><td style="padding:4px 0;font-size:14px;line-height:1.5;color:#334155"><span style="color:${color};font-weight:700">&#10003;</span>&nbsp; ${esc(t)}</td></tr>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef2f7"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #dbe3ee;font-family:Inter,'Segoe UI',Roboto,Arial,sans-serif">
<tr><td style="background:#0a1530;background-image:linear-gradient(135deg,#0a1530,#0369a1);padding:22px 32px"><table role="presentation" width="100%"><tr><td style="font-size:22px;font-weight:800;color:#ffffff">&#128167; FloodSense</td><td align="right" style="font-size:12px;color:#bae6fd">Flood warning &amp; response</td></tr></table></td></tr>
<tr><td style="background:${color};padding:10px 32px;color:#ffffff;font-size:13px;font-weight:800;letter-spacing:1.2px">ALERT &nbsp;&middot;&nbsp; <span style="font-weight:600;letter-spacing:.2px">${esc(when)}</span></td></tr>
<tr><td style="padding:28px 32px 6px"><h1 style="margin:0;font-size:24px;line-height:1.25;color:#0f172a">${esc(title)}</h1></td></tr>
<tr><td style="padding:14px 32px 20px;font-size:16px;line-height:1.65;color:#1e293b">${esc(body)}</td></tr>
<tr><td style="padding:4px 32px"><table role="presentation" width="100%" style="background:${soft};border-radius:12px"><tr><td style="padding:14px 18px"><div style="font-size:12px;font-weight:800;letter-spacing:1px;color:${color};margin-bottom:6px">WHAT TO DO</div><table role="presentation">${tips}</table></td></tr></table></td></tr>
${link ? `<tr><td style="padding:16px 32px 24px"><a href="${esc(link)}" style="display:inline-block;background:${color};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 26px;border-radius:12px">Open FloodSense</a></td></tr>` : ""}
<tr><td style="padding:0 32px 22px"><div style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:14px;line-height:1.6;color:#475569"><strong style="color:#0f172a">Need help?</strong> Reply to this e-mail or write to <a href="mailto:${esc(help)}" style="color:${color};font-weight:700;text-decoration:none">${esc(help)}</a>.</div></td></tr>
<tr><td style="background:#f8fafc;padding:16px 32px;font-size:12px;line-height:1.6;color:#64748b;border-top:1px solid #e2e8f0">Sent ${esc(when)}. Official NDMA / PMD warnings always take priority over FloodSense alerts.<br>You get this e-mail because flood alerts are on for your account. You can turn them off any time in <a href="${esc(site ? site + "/account" : "#")}" style="color:#64748b">Account</a>.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendEmail(to: string, subject: string, body: string, url?: string | null): Promise<string> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESEND_FROM, reply_to: SUPPORT(), to: [to], subject, html: emailHtml(subject, body, url), text: `${body}\n\n${absoluteUrl(url) ?? ""}` }),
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
