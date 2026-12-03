# FloodSense: remaining setup (Vercel, Railway and Supabase already done)

Do the parts in order. About 30 minutes. Values used (replace if yours differ):

| Name | Value |
|---|---|
| `VERCEL_URL` | `https://flood-sense-sigma.vercel.app` |
| `RAILWAY_URL` | `https://floodsense-production-8b730a74.up.railway.app` |
| `SUPABASE_URL` | `https://tabrvouqlsrijtvjasyg.supabase.co` |

Every URL: starts with `https://`, no slash at the end, no quotes.
Everything below is free and needs **no domain**.

---

## 1. Put the final version live

1. Unzip `FloodSense_final.zip`. Copy its contents over your local repo folder (keep your `.git` folder). **Do not commit** `flood_model.pkl` (171 MB); `.gitignore` already blocks it.
2. `git add . && git commit -m "final" && git push`. Vercel and Railway redeploy by themselves.
3. **Railway > Variables: delete these if they exist** (they make the API run out of memory and restart): `RAILWAY_DOCKERFILE_PATH`, `FLOOD_MODEL_URL`, `IMAGE_TTA`.
4. Check: `RAILWAY_URL/api/health` shows JSON and `"database": "postgresql"`. `VERCEL_URL/api/version` shows `{"build": "..."}`.
5. Hard refresh the site once (Ctrl+Shift+R).

---

## 2. Push notifications: OneSignal

1. https://onesignal.com > **New App/Website** > name `FloodSense` > **Web** > **Typical Site**.
2. Site name `FloodSense`, Site URL `VERCEL_URL`, turn on **Auto Resubscribe**, icon: `frontend/public/icons/icon-192.png`.
3. When it asks for service worker files, upload nothing (the project has them). Save.
4. **Settings > Keys & IDs**: copy the **App ID** and the **REST API Key**.
5. Add:

| Where | Variable | Value |
|---|---|---|
| Vercel | `NEXT_PUBLIC_ONESIGNAL_APP_ID` | App ID |
| Vercel | `ONESIGNAL_APP_ID` | App ID |
| Vercel | `ONESIGNAL_REST_API_KEY` | REST API Key (secret) |
| Railway | `ONESIGNAL_APP_ID` | App ID |
| Railway | `ONESIGNAL_REST_API_KEY` | REST API Key (secret) |
| Railway | `SITE_URL` | `VERCEL_URL` |

6. **Redeploy Vercel** (Deployments > latest > ... > Redeploy). Railway redeploys itself.
7. Do **not** add any `NEXT_PUBLIC_FIREBASE_*` variable (it switches OneSignal off).

iPhone: iOS 16.4+, open the site in Safari > Share > **Add to Home Screen**, open it from the home screen, then turn push on. Android Chrome works directly.

---

## 3. E-mail alerts: Brevo API (works on Railway Free / Trial / Hobby)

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

## 4. GitHub Actions: hourly check and keep-alive

GitHub repo > **Settings > Secrets and variables > Actions > Secrets > New repository secret**:

| Secret | Value |
|---|---|
| `SITE_URL` | `VERCEL_URL` |
| `API_URL` | `RAILWAY_URL` |
| `CRON_SECRET` | the long random text that is also in Vercel |
| `SUPABASE_URL` | `SUPABASE_URL` |
| `SUPABASE_ANON_KEY` | Supabase anon key |

Then **Actions** tab > enable workflows > open `hourly-evaluate` and `keepalive` > **Run workflow** once. Green tick = working. Runs can be a few minutes late.

Optional: https://uptimerobot.com > Add Monitor > HTTP(s) > `RAILWAY_URL/api/health`, shortest free interval (about 5 min).

---

## 5. Photo model on your laptop (for the professor demo)

The photo model needs about 2 GB RAM, so the cloud does **not** run it. It runs on your laptop; your website talks to it directly from the browser. Nothing is uploaded to Railway. Other visitors see a yellow "photo analysis is offline" notice and the rest of the site works.

**Railway > Variables (once):** add `IMAGE_ENABLED` = `0`. Delete `RAILWAY_DOCKERFILE_PATH`, `FLOOD_MODEL_URL`, `IMAGE_TTA` if they exist. Railway redeploys.

**Laptop (VS Code terminal, project folder; put `flood_model.pkl` in `backend/models/` or pass its path):**
```
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install open_clip_torch
python local_model_server.py
```
Mac/Linux: `python3 -m venv .venv && source .venv/bin/activate`, same pip lines. Model in another folder: `python local_model_server.py --model "D:\models\flood_model.pkl"`. Wait for `Model loaded. Ready for photos.` Next times only: `cd backend`, activate, `python local_model_server.py`. Shortcut from the project root: `run-local-model.bat` (Windows) or `./run-local-model.sh`.

**Use it:** open your Vercel site in **Chrome or Edge on the same laptop** > **Image check**. Chrome asks once to allow access to your local device: click **Allow**. A green "Fast mode" box means it works. Check http://localhost:8001/health shows `"model_loaded": true`. No tunnel and no extra Railway variable is needed.
Details and fixes: `docs/LOCAL_MODEL.md`.

---

## 6. Phones: install and automatic updates

1. Open `VERCEL_URL` on the phone, open a few pages, then **Install app** (iPhone: Share > Add to Home Screen).
2. Updates are automatic after every deploy: open the app and it switches to the newest version within seconds. **A phone that installed an older version needs the app opened twice once** to get the update mechanism; after that it is fully automatic.
3. After the first online visit the main pages and the data you opened stay available on a weak or missing connection (amber bar "Weak connection. Showing saved data").

---

## 7. Final test (10 minutes)

- [ ] `RAILWAY_URL/api/health` JSON, `postgresql`.
- [ ] Google login works; your picture shows in the top bar; **My account > Upload photo** works.
- [ ] Admin account: **Admin control** is in the left menu under Dashboard.
- [ ] Guest browser: Settings > pick Karachi > **Turn on push** > Allow.
- [ ] Admin: **Admin control > Send alert**: Karachi, tick Push and E-mail, send **three** alerts.
- [ ] Guest browser: one small card rings (with "+2 more"), the top banner shows one alert, the Alerts menu shows **3** unread. Tap opens details; swipe sends it away; Mark all read clears the count.
- [ ] **Test push and e-mail** shows two green boxes. "Sent alerts" shows green lines (push sent to N devices, e-mail N of N). Check Spam.
- [ ] Image check page on your laptop: green "Fast mode" box with `local_model_server.py` running; yellow "offline" notice on another device.
- [ ] GitHub Actions: both workflows green.
- [ ] Airplane mode on the installed app: opened pages and history still show.

## 8. If something fails

| Problem | Fix |
|---|---|
| Browser says CORS and `/api/health` is not JSON | The API is crashing. Railway > Deploy Logs. Remove the three variables in section 1, step 3 and set `IMAGE_ENABLED=0`. |
| "Push is not set up" | `NEXT_PUBLIC_ONESIGNAL_APP_ID` missing on Vercel or you did not Redeploy; or a Firebase variable exists. |
| `onesignal: not configured` in Sent alerts | `ONESIGNAL_APP_ID` / `ONESIGNAL_REST_API_KEY` missing on **Railway**. |
| `push 0` | People must pick a city in Settings; push goes to devices tagged with that city. |
| E-mail `0 of N sent` | Railway blocks SMTP on Free/Trial/Hobby: use `BREVO_API_KEY` + `BREVO_FROM` (section 3). Use **Test push and e-mail** to see the exact reason. |
| Push: "OneSignal rejected the REST API key" | Copy the **App API Key** (`os_v2_app_...`) again from OneSignal > Settings > Keys & IDs, same app as `ONESIGNAL_APP_ID`. No quotes or spaces. Redeploy Railway. |
| Push `0` devices | Nobody has subscribed yet: on a phone or browser open the site > Settings > choose the city > Turn on push > Allow. Push goes only to subscribed devices. |
| Hourly workflow 401 | `CRON_SECRET` differs between GitHub and Vercel; make identical, Redeploy Vercel. |
| Google `redirect_uri_mismatch` | Redirect URI must be exactly `SUPABASE_URL/auth/v1/callback`; wait 5 minutes. |
| After Google you land on localhost | Supabase Authentication > URL Configuration > Site URL = `VERCEL_URL`. |
| App stuck on an old version | Close and open it again; last resort: clear the site's data in Chrome settings. |
| Console: `searchAnalyzer.js ... Search engine null` | A browser extension, ignore. |

## 9. Secrets

`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `ONESIGNAL_REST_API_KEY`, `BREVO_API_KEY` and `CRON_SECRET` live only in Railway, Vercel and GitHub secrets. Never in Git, never in chat. Your database password was posted in chat earlier: reset it in Supabase and update `DATABASE_URL` on Railway.
