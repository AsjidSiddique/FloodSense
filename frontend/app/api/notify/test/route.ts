import { NextResponse } from "next/server";
import { sessionRole } from "@/lib/notify/auth";
import { emailConfigured, pushConfigured, sendEmail, sendPush } from "@/lib/notify/providers";

export async function POST(req: Request) {
  const s = await sessionRole();
  if (!s) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const { channel } = await req.json().catch(() => ({ channel: "email" }));
  try {
    if (channel === "email") {
      if (!emailConfigured()) return NextResponse.json({ error: "Email is not configured on the server (RESEND_API_KEY, RESEND_FROM)." }, { status: 400 });
      if (!s.email) return NextResponse.json({ error: "Your account has no e-mail." }, { status: 400 });
      const id = await sendEmail(s.email, "FloodSense test alert", "This is a test message. Your e-mail alerts are working.", "/alerts");
      return NextResponse.json({ ok: true, id });
    }
    if (channel === "push") {
      if (!pushConfigured()) return NextResponse.json({ error: "Push is not configured on the server (ONESIGNAL_APP_ID, ONESIGNAL_REST_API_KEY)." }, { status: 400 });
      const id = await sendPush([s.user.id], "FloodSense test alert", "Push notifications are working.", "/alerts");
      return NextResponse.json({ ok: true, id });
    }
    return NextResponse.json({ error: "unknown channel" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
