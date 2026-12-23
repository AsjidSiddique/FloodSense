import { NextResponse } from "next/server";
import { dispatchQueued } from "@/lib/notify/dispatch";
import { isCron, sessionRole } from "@/lib/notify/auth";

export const dynamic = "force-dynamic";

async function run(req: Request) {
  if (!isCron(req)) {
    const s = await sessionRole();
    if (!s || s.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  try { return NextResponse.json(await dispatchQueued(200)); }
  catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}
export const POST = run;
export const GET = run;
