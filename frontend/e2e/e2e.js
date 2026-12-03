// End-to-end browser test. Needs backend on :8000 (set OPS_DB_PATH to a throw-away file) and `next start` on :3000.
// Run: node e2e/e2e.js      (uses the playwright package: npm i -D playwright)
const { chromium, devices } = require("playwright");
const URL = process.env.WEB || "http://localhost:3000";
let pass = 0, fail = 0;
const ok = (n, c, extra = "") => { (c ? pass++ : fail++); console.log(`${c ? "PASS" : "FAIL"}  ${n}${c ? "" : "  " + extra}`); };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: [] });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  const go = (path) => p.goto(URL + path, { waitUntil: "networkidle" });

  // 1 guest can browse
  await go("/"); ok("guest: dashboard opens", await p.locator("text=/flood/i").first().isVisible());
  await go("/live"); ok("guest: live map opens", await p.locator("text=Live map").first().isVisible());
  await go("/account"); ok("guest: account asks to sign in", await p.locator("text=/sign in/i").first().isVisible());

  // 2 register + save a city
  const email = `e2e${Date.now()}@example.com`;
  await go("/login"); await p.click("text=Create account");
  await p.fill('input[autocomplete="name"], input[placeholder*="name" i]', "E2E Tester").catch(() => {});
  await p.fill('input[type="email"]', email); await p.fill('input[type="password"]', "Passw0rd!x");
  await p.click("form button.btn-primary"); await p.waitForTimeout(1500);
  await go("/account"); ok("register: account page shows email", await p.locator(`input[value="${email}"]`).count() > 0);
  await p.fill('input[placeholder*="Search" i]', "Multan"); await p.waitForTimeout(1200);
  await p.locator("button:visible", { hasText: "Multan" }).first().click(); await p.waitForTimeout(1500);
  await p.reload({ waitUntil: "networkidle" }); ok("saved city survives reload", (await p.content()).includes("Multan"));

  // 3 profile edit
  await p.fill('input[aria-label="Phone"]', "03001234567"); await p.click("text=Save >> nth=-1").catch(() => {});
  await p.locator("button:has-text('Save')").nth(1).click().catch(() => {}); await p.waitForTimeout(800);
  await p.reload({ waitUntil: "networkidle" }); ok("phone saved", await p.locator('input[value="03001234567"]').count() > 0);

  // 4 consent dialog before location
  await go("/live"); await p.click("text=Locate me"); ok("consent dialog appears", await p.locator('[role="dialog"]').isVisible());
  await p.click("text=Not now"); ok("consent dialog closes", await p.locator('[role="dialog"]').count() === 0);

  // 5 Urdu switch
  await go("/batch"); await p.evaluate(() => localStorage.setItem("fs-lang", "ur")); await go("/batch");
  ok("urdu: batch page translated", await p.locator("text=بیچ پیش گوئی").first().isVisible());
  await p.evaluate(() => localStorage.setItem("fs-lang", "en"));

  // 6 admin adds a sensor, it shows on live map list
  const actx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const a = await actx.newPage(); a.on("pageerror", (e) => errs.push(e.message));
  await a.goto(URL + "/login", { waitUntil: "networkidle" });
  await a.click("text=Asjid"); await a.click("form button.btn-primary"); await a.waitForTimeout(1500);
  await a.goto(URL + "/admin/iot", { waitUntil: "networkidle" });
  await a.click("text=Add sensor"); await a.fill('input[placeholder="Indus at Sukkur gauge"]', "E2E gauge");
  await a.fill('input[placeholder*="Search" i]', "Sukkur"); await a.waitForTimeout(1200);
  await a.locator("button:visible", { hasText: "Sukkur" }).first().click().catch(() => {}); await a.waitForTimeout(500);
  await a.click("text=Save sensor"); await a.waitForTimeout(1500);
  ok("admin: device key shown once", await a.locator("text=/Device key for/").isVisible());
  await a.goto(URL + "/live", { waitUntil: "networkidle" }); ok("live: new sensor listed", await a.locator("text=E2E gauge").first().isVisible());

  // 7 phone layout has a bottom tab bar
  const m = await b.newContext({ ...devices["iPhone 13"] }); const mp = await m.newPage();
  await mp.goto(URL + "/", { waitUntil: "networkidle" });
  ok("mobile: bottom tab bar visible", await mp.locator("nav").last().isVisible());

  ok("no uncaught page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
