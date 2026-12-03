# FloodSense: free services setup (no domain needed)

Everything here is free and works on your `*.vercel.app` address. Do the parts in order. Total time about 40 minutes.

Values used (replace with yours if different):

| Name | Value |
|---|---|
| `VERCEL_URL` | `https://flood-sense-sigma.vercel.app` |
| `RAILWAY_URL` | `https://floodsense-production-8b730a74.up.railway.app` |
| `SUPABASE_URL` | `https://tabrvouqlsrijtvjasyg.supabase.co` |

Rules for every URL: start with `https://`, **no slash at the end**, no quotes, no spaces.

---

## 0. What you are setting up

| # | Service | Does what | Cost | Needs domain? | Keys go in |
|---|---|---|---|---|---|
| A | **OneSignal** | push notifications (guests and installed app, even when the site is closed) | free plan | No | Vercel + Railway |
| B | **Brevo HTTPS API** | e-mail alerts (SMTP is blocked on Railway Free/Hobby) | free, about 300 mails/day | No | Railway (+ Vercel optional) |
| D | **GitHub Actions** | hourly flood check + keeps API and Supabase awake | free | No | GitHub secrets |
| E | **UptimeRobot** (optional) | extra ping so Railway never sleeps | free | No | nothing to add |
| F | Resend | e-mail, only after you own a domain | free plan | **Yes** | skip for now |

Pick **B or C** for e-mail (not both). Free limits change: check each pricing page before the demo.

### Two alert paths (important)

FloodSense sends alerts in two ways, and they use different servers:

| Path | What it does | Runs on | Push | E-mail |
|---|---|---|---|---|
| **1. Admin "Send alert"** (you press Send for a city) | popup + alarm, push, e-mail | **Railway** | OneSignal | Gmail / Brevo / Resend |
| **2. Automatic hourly check** (rising risk) | alerts people whose city risk rises | **Vercel** (`/api/cron/evaluate`) | OneSignal | **Resend only** |

So with no domain: path 1 does push + e-mail. Path 2 does push; its e-mail needs Resend, which needs a domain, so automatic e-mail stays off. That is fine for a demo.

---

## 1. The master list: what to add where

Add each variable in the place named. **Vercel: after adding or changing a `NEXT_PUBLIC_` value you must Redeploy** (Deployments > latest > ... > Redeploy). Railway redeploys by itself.

### Vercel > Project > Settings > Environment Variables

| Variable | Value | Needed for |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `RAILWAY_URL` | the website talks to the API |
| `NEXT_PUBLIC_SITE_URL` | `VERCEL_URL` | links in alerts, sign-in |
| `NEXT_PUBLIC_SUPABASE_URL` | `SUPABASE_URL` | Google login |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (legacy `eyJ...`) | Google login |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role key (secret) | server jobs |
| `CRON_SECRET` | long random text you make up (30+ characters) | protects the hourly check |
| `NEXT_PUBLIC_ONESIGNAL_APP_ID` | OneSignal App ID | push in the browser (A) |
| `ONESIGNAL_APP_ID` | same App ID | automatic alerts (A) |
| `ONESIGNAL_REST_API_KEY` | OneSignal REST API Key (secret) | automatic alerts (A) |

Do **not** add any `NEXT_PUBLIC_FIREBASE_*` variable. If Firebase is set, OneSignal switches off on purpose.
Leave `RESEND_API_KEY` empty for now.

### Railway > Service > Variables

| Variable | Value | Needed for |
|---|---|---|
| `DATABASE_URL` | Supabase Session pooler string | database |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | your admin login | admin account |
| `SEED_DEMO`, `DEMO_AUTH`, `DEMO_LOGINS` | `0`, `0`, `0` | production safety |
| `CORS_ORIGINS` | `VERCEL_URL` | website may call the API |
| `SUPABASE_URL` | `SUPABASE_URL` | Google login check |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (secret) | Google login check |
| `SITE_URL` | `VERCEL_URL` | notification opens the site |
| `ONESIGNAL_APP_ID` | OneSignal App ID | push (A) |
| `ONESIGNAL_REST_API_KEY` | OneSignal REST API Key (secret) | push (A) |
| `BREVO_API_KEY`, `BREVO_FROM` | from section 3 | e-mail |
| `IMAGE_ENABLED` | `0` (the photo model runs on your laptop, see `docs/LOCAL_MODEL.md`) | keeps Railway from running out of memory |

Do **not** set on Railway: `RAILWAY_DOCKERFILE_PATH`, `FLOOD_MODEL_URL`, `IMAGE_TTA` (they make the API run out of memory).

### GitHub > your repo > Settings > Secrets and variables > Actions > **Secrets** > New repository secret

| Secret | Value |
|---|---|
| `SITE_URL` | `VERCEL_URL` |
| `CRON_SECRET` | the same text as in Vercel |
| `API_URL` | `RAILWAY_URL` |
| `SUPABASE_URL` | `SUPABASE_URL` |
| `SUPABASE_ANON_KEY` | Supabase anon key |

### Supabase and Google (no new keys, only addresses)

| Where | Setting | Value |
|---|---|---|
| Supabase > Authentication > URL Configuration | Site URL | `VERCEL_URL` |
| same page | Redirect URLs | `VERCEL_URL/**` |
| Google Cloud > OAuth client | Authorized JavaScript origins | `VERCEL_URL` |
| Google Cloud > OAuth client | Authorized redirect URIs | `SUPABASE_URL/auth/v1/callback` |

---

## 2. A. OneSignal push (free)

1. Go to https://onesignal.com and sign up. **New App/Website** > name `FloodSense` > **Web**.
2. Choose **Typical Site**. Site name `FloodSense`. Site URL `VERCEL_URL`. Turn on **Auto Resubscribe**. Upload `frontend/public/icons/icon-192.png` as the icon if it asks.
3. When it asks for service worker files, **upload nothing**: the project already has `OneSignalSDKWorker.js` and `sw.js`. Save.
4. Open **Settings > Keys & IDs**. Copy the **OneSignal App ID** and the **REST API Key**.
5. Add the variables from section 1:
   - Vercel: `NEXT_PUBLIC_ONESIGNAL_APP_ID`, `ONESIGNAL_APP_ID`, `ONESIGNAL_REST_API_KEY`. Then **Redeploy**.
   - Railway: `ONESIGNAL_APP_ID`, `ONESIGNAL_REST_API_KEY`, `SITE_URL`.
6. **Test:** open `VERCEL_URL` in Chrome > Settings > "Flood alerts for my city" > choose Karachi > **Turn on push alerts** > Allow. In OneSignal > Audience > Subscriptions you see one subscription with tag `city`.

Phones: Android + Chrome works directly. iPhone needs iOS 16.4+, open the site in Safari > Share > **Add to Home Screen**, open it from the home screen, then turn push on.

---

## 3. B/C. E-mail alerts: Brevo API (works on Railway Free / Trial / Hobby)

**Why not Gmail SMTP:** Railway turns SMTP off on Free, Trial and Hobby plans (only Pro has it), so SMTP mail always fails there ("0 of 1 sent via smtp"). Use a mail service over HTTPS instead. Brevo is free (about 300 mails/day) and needs **no domain**.

1. Sign up at https://www.brevo.com (free plan).
2. **Senders, Domains & Dedicated IPs > Senders > Add a sender**: your own address (a Gmail is fine) > open the verification mail Brevo sends and click the link.
3. **SMTP & API > API Keys > Generate a new API key**. Copy it (starts with `xkeysib-`).
4. **Railway > Variables**:

| Variable | Value |
|---|---|
| `BREVO_API_KEY` | the `xkeysib-...` key |
| `BREVO_FROM` | `FloodSense Alerts <the sender address you verified>` |

5. Delete the old `SMTP_*` variables (not needed). Railway redeploys. If both are set, Brevo is used first.
6. Optional, for the automatic hourly alerts that Vercel sends: add the same two variables in **Vercel** and Redeploy.
7. Test: **Admin control > Send alert > Test push and e-mail**. Green = a test mail reached your inbox (check Spam the first time).

E-mail goes only to signed-in accounts that have alerts on, for the chosen city. Guests get push and the popup.

---

## 5. D. GitHub Actions (hourly check + keep-alive)

The project already contains two workflows in `.github/workflows/`:

| Workflow | Runs | Does |
|---|---|---|
| `hourly-evaluate.yml` | every hour | calls `VERCEL_URL/api/cron/evaluate` with `CRON_SECRET` (Vercel's own free cron only runs once a day) |
| `keepalive.yml` | every 14 minutes | calls `RAILWAY_URL/api/health` and touches Supabase so a free project does not pause after 7 idle days |

1. Push the project to GitHub (public repos run Actions free; private repos have a monthly minute quota).
2. Add the 5 **secrets** from section 1.
3. Open the repo > **Actions** tab > enable workflows if GitHub asks. Click each workflow > **Run workflow** once to test. A green tick means it worked.
4. Scheduled runs can be a few minutes late. That is normal.

---

## 6. E. UptimeRobot (optional extra)

Only if Railway still sleeps after quiet periods.

1. Sign up at https://uptimerobot.com (free plan).
2. **Add New Monitor** > type **HTTP(s)** > name `FloodSense API` > URL `RAILWAY_URL/api/health`.
3. Interval: the shortest the free plan allows (about 5 minutes). Save.
4. It also e-mails you if the API goes down.

---

## 7. F. Resend (later, when you own a domain)

Not needed now. Without a verified domain Resend only delivers to your own sign-up address. When you buy a domain: Resend > Domains > add it and the DNS records, then set `RESEND_API_KEY` and `RESEND_FROM=FloodSense <alerts@yourdomain.com>` on **Railway and Vercel**. That also switches on automatic e-mail (path 2).

---

## 8. Final test (10 minutes)

- [ ] `RAILWAY_URL/api/health` shows JSON and `"database": "postgresql"`.
- [ ] `VERCEL_URL` opens, a city shows a risk percentage.
- [ ] **Continue with Google** signs you in and your picture shows in the top bar.
- [ ] Browser 1 (guest): Settings > pick Karachi > Turn on push > Allow.
- [ ] Browser 2 (admin): **Admin control > Send alert**, city Karachi, tick Push and E-mail, **Send**.
- [ ] Browser 1 shows the popup with the alarm; with the tab closed it gets a system notification.
- [ ] "Sent alerts" shows `push 1` and `e-mail N`. Check the inbox (and Spam).
- [ ] GitHub > Actions: both workflows have a green tick.
- [ ] Install the app on your phone. Deploy a small change; open the app: it updates itself.

## 9. If something fails

| Problem | Fix |
|---|---|
| "Push is not set up" in Settings | `NEXT_PUBLIC_ONESIGNAL_APP_ID` missing on Vercel, or you did not Redeploy after adding it, or a `NEXT_PUBLIC_FIREBASE_*` variable exists (remove it). |
| Sent alerts: `onesignal: not configured` | `ONESIGNAL_APP_ID` / `ONESIGNAL_REST_API_KEY` missing on **Railway**. |
| `push 0` but people subscribed | They did not pick a city in Settings. Push goes to devices tagged with that city. |
| `errors: ... Invalid` | REST API Key wrong or from another OneSignal app: copy both from Keys & IDs again. |
| Permission popup never appears | Browser blocked notifications: lock icon > Site settings > Notifications > Allow. Brave: turn Shields off. |
| E-mail `0 of N sent` | Wrong app password / SMTP key, or sender not verified (Brevo). No spaces in the password. |
| E-mail sent but nothing arrives | Check Spam. Guests have no e-mail by design: they get push and popup. |
| Hourly workflow fails with 401 | `CRON_SECRET` differs between GitHub and Vercel. Make them identical, Redeploy Vercel. |
| Hourly workflow says "SITE_URL secret not set" | Add the secret as a **Secret**, not a Variable. |
| Google login: `redirect_uri_mismatch` | Redirect URI must be exactly `SUPABASE_URL/auth/v1/callback`. Wait 5 minutes after saving. |
| After Google you land on localhost | Supabase Site URL still `http://localhost:3000`. Set it to `VERCEL_URL`. |
| Console `blocked by CORS` | Railway `CORS_ORIGINS` must be exactly `VERCEL_URL`; also check `/api/health` is not a 502. |

## 10. Secrets

`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `ONESIGNAL_REST_API_KEY`, `BREVO_API_KEY`, `CRON_SECRET` go only into Railway / Vercel / GitHub secrets. Never in Git, never in chat. If one leaked, delete and recreate it. Production must have `DEMO_AUTH=0`, `DEMO_LOGINS=0`, `SEED_DEMO=0`.
