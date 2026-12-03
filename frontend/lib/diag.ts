/**
 * Failure reasons in the browser console (F12 > Console). Every line says WHAT is wrong and HOW to fix it.
 * Search the console for "[FloodSense]". Secrets are never printed, only variable names.
 */
type Level = "error" | "warn" | "info";
export type Problem = { level: Level; area: string; problem: string; fix: string };
const STYLE = "background:#0369a1;color:#fff;padding:1px 6px;border-radius:4px;font-weight:700";
const once = new Set<string>();

export function report(p: Problem) {
  if (typeof console === "undefined") return;
  const key = p.area + p.problem; if (once.has(key)) return; once.add(key);   // each reason is printed once per page load
  console[p.level === "info" ? "info" : p.level]("%c[FloodSense]%c " + p.area + ": " + p.problem + "\n   FIX: " + p.fix, STYLE, "");
}

/** a request failed: print the reason in plain words */
export function failed(what: string, reason: string, fix = "") {
  report({ level: "warn", area: "request", problem: `${what} failed: ${reason}`, fix: fix || "Open the API address /api/health in a new tab. JSON = the API is up (check CORS_ORIGINS on Railway). 502 / no answer = the API is down or restarting (Railway > Deploy Logs)." });
}

// IMPORTANT: Next.js only puts a NEXT_PUBLIC_ value into the browser code when it is written out in full as process.env.NEXT_PUBLIC_NAME.
// A lookup like process.env[name] stays empty in the browser, so every variable is listed here by its full name.
const PUB: Record<string, string | undefined> = {
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_ONESIGNAL_APP_ID: process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID,
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
};
const pub = (k: string) => PUB[k];

/** problems that can be seen from the website's own settings (NEXT_PUBLIC_* values are baked in at build time) */
export function envProblems(): Problem[] {
  const out: Problem[] = [];
  const api = pub("NEXT_PUBLIC_API_URL") || "";
  if (!api) out.push({ level: "error", area: "vercel", problem: "NEXT_PUBLIC_API_URL is missing: the site calls http://localhost:8000 and shows no data.", fix: "Vercel > Settings > Environment Variables > NEXT_PUBLIC_API_URL = your Railway address, then Redeploy." });
  else if (!/^https?:\/\//.test(api)) out.push({ level: "error", area: "vercel", problem: "NEXT_PUBLIC_API_URL has no https:// at the start: the browser treats it as a path on your own site (404).", fix: "Write the full address, e.g. https://xxxx.up.railway.app, then Redeploy Vercel." });
  else if (api.endsWith("/")) out.push({ level: "warn", area: "vercel", problem: "NEXT_PUBLIC_API_URL ends with '/'.", fix: "Remove the last slash and Redeploy." });
  const su = pub("NEXT_PUBLIC_SUPABASE_URL"), sk = pub("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!su || !sk) out.push({ level: "warn", area: "google-login", problem: `${!su ? "NEXT_PUBLIC_SUPABASE_URL" : "NEXT_PUBLIC_SUPABASE_ANON_KEY"} is missing: the 'Continue with Google' button is hidden.`, fix: "Vercel > Environment Variables: add both (Supabase > Project Settings > API), then Redeploy." });
  else if (!/^https:\/\//.test(su)) out.push({ level: "error", area: "google-login", problem: "NEXT_PUBLIC_SUPABASE_URL has no https://.", fix: "Example: https://abcd1234.supabase.co" });
  if (!pub("NEXT_PUBLIC_ONESIGNAL_APP_ID")) out.push({ level: "warn", area: "push", problem: "NEXT_PUBLIC_ONESIGNAL_APP_ID is missing: push notifications are switched off in the browser (popup alerts still work).", fix: "Vercel > Environment Variables > NEXT_PUBLIC_ONESIGNAL_APP_ID = your OneSignal App ID, then Redeploy." });
  if (pub("NEXT_PUBLIC_ONESIGNAL_APP_ID") && pub("NEXT_PUBLIC_FIREBASE_API_KEY")) out.push({ level: "warn", area: "push", problem: "Firebase variables are set, so OneSignal is switched off on purpose.", fix: "Delete the NEXT_PUBLIC_FIREBASE_* variables on Vercel and Redeploy." });
  if (!pub("NEXT_PUBLIC_SITE_URL")) out.push({ level: "info", area: "vercel", problem: "NEXT_PUBLIC_SITE_URL is missing: links inside notifications may be wrong.", fix: "Set it to your Vercel address and Redeploy." });
  return out;
}

/** runs once per page load: prints every setup problem it can find, in plain words */
export async function runSetupCheck(isStaff: boolean, staffFetch?: () => Promise<Problem[]>) {
  envProblems().forEach(report);
  const api = (pub("NEXT_PUBLIC_API_URL") || "http://localhost:8000").replace(/\/$/, "");
  try {
    const r = await fetch(`${api}/api/health`, { cache: "no-store" });
    if (!r.ok) return report({ level: "error", area: "api", problem: `${api}/api/health answered HTTP ${r.status}: the API is up but unhealthy, or Railway shows its 502 page because the app crashed.`, fix: "Railway > Deployments > Deploy Logs: look for 'Killed' / restarts (out of memory) or a traceback." });
    const h = await r.json();
    if (h.config_errors > 0) console.warn(`%c[FloodSense]%c The API reports ${h.config_errors} configuration error(s) and ${h.config_warnings} warning(s). Sign in as admin and reload to see each one here, or open Railway > Deploy Logs (printed at start-up).`, STYLE, "");
    if (isStaff && staffFetch) (await staffFetch()).forEach((p) => report({ ...p, area: "api/" + p.area }));
  } catch (e: any) {
    report({ level: "error", area: "api", problem: `cannot reach ${api} (${e?.message || "network error"}). Either the API is down/crashing (502), the address is wrong, or Railway CORS_ORIGINS does not match this site.`, fix: `Open ${api}/api/health in a new tab: JSON = up, so set Railway CORS_ORIGINS exactly to ${typeof location !== "undefined" ? location.origin : "your Vercel address"} (no slash); 502 = read Railway > Deploy Logs.` });
  }
}
