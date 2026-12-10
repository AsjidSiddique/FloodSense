export const dynamic = "force-dynamic";

/** The website asks this to learn whether a newer deploy exists. Same value is baked into the page (NEXT_PUBLIC_BUILD_ID). */
export function GET() {
  return Response.json({ build: process.env.NEXT_PUBLIC_BUILD_ID || "dev" }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
