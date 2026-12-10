import { NextResponse } from "next/server";
import { sessionRole } from "@/lib/notify/auth";
import { dispatchQueued } from "@/lib/notify/dispatch";

export async function POST(req: Request) {
  const s = await sessionRole();
  if (!s || s.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const b = await req.json().catch(() => null);
  if (!b?.title || !b?.message || !b?.audience) return NextResponse.json({ error: "title, message and audience are required" }, { status: 400 });
  const channels: string[] = (b.channels ?? ["in_app"]).filter((c: string) => ["email", "push", "in_app"].includes(c));
  // the RPC runs as the admin (RLS + is_admin() are enforced in the database)
  const { data, error } = await s.sb.rpc("enqueue_broadcast", { p_title: b.title, p_message: b.message, p_audience: b.audience, p_channels: channels });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  let delivery: any = null;
  try { delivery = await dispatchQueued(200); } catch (e: any) { delivery = { error: e.message }; }
  return NextResponse.json({ event_id: data, delivery });
}
