# FloodSense alerts: setup guide (OneSignal push, e-mail, alarm sound, guests)

Values used below (replace with yours if different):
- Vercel (website): `https://flood-sense-sigma.vercel.app`
- Railway (API): `https://floodsense-production-8b730a74.up.railway.app`
- Supabase: `https://tabrvouqlsrijtvjasyg.supabase.co`

---
## 0. No domain? Which tools to use (all free, all work on your `.vercel.app` address)

You do **not** need to buy a domain. Your site address `https://flood-sense-sigma.vercel.app` is enough for everything below. Only one thing needs a domain: sending e-mail to **other people** through Resend. Use Brevo's API instead.

| Job | Use this | Needs a domain? | Notes |
|---|---|---|---|
| Push notifications (guests + installed app) | **OneSignal** (onesignal.com) | No | Free plan. Site URL = your Vercel address. Set it up in section 3. |
| Push, other option | Firebase Cloud Messaging | No | Works too, but if Firebase variables are set, OneSignal switches off. Pick one. |
| E-mail (use this) | **Brevo HTTPS API** (brevo.com) | No | Free, about 300 mails/day. You verify one sender address, not a domain. Works on every Railway plan. Section 4. |
| E-mail, not on Railway Free/Hobby | Gmail / Brevo **SMTP** | No | Railway blocks SMTP on Free, Trial and Hobby plans. |
| E-mail, avoid for now | Resend | **Yes** for other people | Without a verified domain it only delivers to your own sign-up address. |
| Keep the API awake / hourly checks | GitHub Actions (already in the project) or UptimeRobot | No | Section 7. |
| Free hosting for the API | Railway (trial / Hobby) | No | The photo model runs on your laptop for demos, see `docs/DEPLOYMENT.md`. |

Free-plan limits change. Check each site's pricing page before the demo.
Tip: mails from Gmail/Brevo without your own domain can land in **Spam** the first time. Open the mail and press "Not spam". For the professor's demo, push + the in-app popup are the reliable parts.

---
## 1. How it works (read this first)

Everyone who opens FloodSense is a **device**, signed in or not. Each device saves the **city it wants alerts for** (Settings page > "Flood alerts for my city"). The admin then sends **one alert to one city** and it goes out four ways:

| Way | Who gets it | Needs setup? |
|---|---|---|
| **Popup + alarm sound** | anyone with FloodSense open (guests too) | none, always on |
| **Push notification (OneSignal)** | every device in that city that turned push on, **guests too**, even when the site is closed | OneSignal (section 3) |
| **E-mail** | signed-in accounts of that city that have an e-mail (guests have none) | Gmail/Brevo/Resend (section 4) |
| Phone push (Firebase) | optional alternative to OneSignal, skip it | not needed |

Admin counts (Admin control > **Send alert**): all devices, installed-as-app, push on, e-mail reachable, and devices per city. Guests and installed apps are counted too.

Push and e-mail are sent by **Railway**, so their keys go in Railway variables. The website only needs the public OneSignal App ID.

---
## 2. Before you start (Google login, if it still shows an error)
1. Google Cloud > **Credentials** > your OAuth client > **Authorized redirect URIs** must contain exactly `https://tabrvouqlsrijtvjasyg.supabase.co/auth/v1/callback` (no `/` at the end). **Authorized JavaScript origins:** `https://flood-sense-sigma.vercel.app`. Save, wait 5 minutes.
2. Supabase > Authentication > **URL Configuration**: Site URL `https://flood-sense-sigma.vercel.app`; Redirect URLs `https://flood-sense-sigma.vercel.app/**`.
3. Supabase > Authentication > Providers > Google: the Client ID and secret must be from that same client.

---
## 3. OneSignal push (free), step by step

**3.1 Create the app**
1. Sign up at https://onesignal.com > **New App/Website** > name `FloodSense` > choose **Web** (push).
2. Choose **Typical Site**.
   - Site name: `FloodSense`
   - Site URL: `https://flood-sense-sigma.vercel.app`
   - Turn on **Auto Resubscribe**.
   - Turn on **My site is not fully HTTPS** only if you test on http (leave off for Vercel).
   - Upload an icon if asked (use `frontend/public/icons/icon-192.png`).
3. When it asks for the service worker files: you do **not** need to upload anything. The project already has `OneSignalSDKWorker.js` and `sw.js` in `frontend/public/`. Choose **Custom code** or skip the code step and press **Save**.

**3.2 Copy the two keys**
OneSignal > **Settings > Keys & IDs**: copy the **OneSignal App ID** and the **REST API Key**.

**3.3 Put them in place**

| Where | Variable | Value |
|---|---|---|
| **Vercel** > Environment Variables | `NEXT_PUBLIC_ONESIGNAL_APP_ID` | the App ID |
| **Railway** > Variables | `ONESIGNAL_APP_ID` | the same App ID |
| **Railway** | `ONESIGNAL_REST_API_KEY` | the REST API Key (secret, only in Railway) |
| **Railway** | `SITE_URL` | `https://flood-sense-sigma.vercel.app` |

Then **Redeploy Vercel** (NEXT_PUBLIC values need a rebuild) and let Railway redeploy.
Important: do **not** set the `NEXT_PUBLIC_FIREBASE_*` variables. If Firebase is configured, OneSignal is switched off on purpose (they are alternatives).

**3.4 Test it (5 minutes)**
1. Open the Vercel site in **Chrome**, go to **Settings > Flood alerts for my city**.
2. Choose a city (example: Karachi) and press **Turn on push alerts** > **Allow**.
3. In OneSignal > **Audience > Subscriptions** you should see one subscription. Its tag `city` = the city id.
4. Sign in as admin (second browser or private window) > **Admin control > Send alert**. Check the box next to Push, choose Karachi, press **Send**.
5. The first browser gets the popup with the alarm, and a system notification if the tab is closed. The "Sent alerts" list shows `push N`.

**Phones**
- Android + Chrome: works after "Turn on push alerts".
- iPhone: iOS 16.4 or newer, open the site in Safari > Share > **Add to Home Screen**, open it from the home screen, then turn push on. (Apple only allows web push for installed web apps.)
- Laptop Chrome/Edge: works. Safari on Mac works on recent versions.

---
## 4. E-mail alerts: Brevo API (no domain, works on every Railway plan)

Railway turns **SMTP off on Free, Trial and Hobby plans**, so Gmail/Brevo SMTP fails there ("0 of N sent via smtp"). Send over HTTPS with Brevo's API instead. E-mail goes only to **signed-in accounts** of that city that have alerts on. Guests have no e-mail, they get push and the popup.

1. https://www.brevo.com > sign up (free, about 300 mails/day).
2. **Senders, Domains & Dedicated IPs > Senders > Add a sender**: your own address (Gmail works) and click the link Brevo mails you.
3. **SMTP & API > API Keys > Generate a new API key** (starts with `xkeysib-`).
4. Railway variables: `BREVO_API_KEY` = that key, `BREVO_FROM` = `FloodSense Alerts <your verified sender address>`. Remove `SMTP_*`.
5. Optional (automatic hourly alerts sent by Vercel): the same two variables in Vercel, then Redeploy.
6. **Test:** Admin control > Send alert > **Test push and e-mail**. The result says exactly what is wrong. Look in Spam the first time.

Other options: Resend (`RESEND_API_KEY`, `RESEND_FROM`) only reaches other people after you verify your own domain. SMTP (`SMTP_HOST` ...) works only on Railway Pro or on your own laptop. Order used: Brevo, Resend, SMTP.


---
## 5. Alarm sound (the "ring tone")

- **While FloodSense is open** (tab or installed app): the popup plays an alarm: **siren** (loud, used for danger), **bell**, **beeps**, or silent. The admin chooses the sound per alert, and every user can switch the sound off or change it in Settings > Alarm sound > **Test sound**. The phone also vibrates.
- Browsers only allow sound after the person has tapped something on the page once. A person who just opened the site and never touched it may get the popup silently. The Settings **Test sound** button unlocks it.
- **When the app is closed**, the alert arrives as a normal phone notification and plays the **phone's own notification sound**. Websites and web apps cannot set a custom ringtone for push; only a native Android/iOS app can. For an unmistakable alarm tell people to keep the app open, or put FloodSense notifications on "high priority / sound" in phone settings.

---
## 6. Using it as admin

1. Sign in. The left menu shows **Admin control** right under Dashboard (also **Admin > Send alert and subscribers**).
2. **Send alert and subscribers** shows the counts and the devices per city.
3. Pick a template or write your own, choose the city, severity and sound, tick push / e-mail, **Send**.
4. Guests choose their city themselves in **Settings > Flood alerts for my city** (no account needed). Signed-in users default to their saved city.
5. Every send is written to the audit log.

---
## 7. Automatic hourly risk checks (optional, GitHub Actions)
GitHub repo > Settings > Secrets and variables > Actions: `SITE_URL` (Vercel address), `API_URL` (Railway address), `CRON_SECRET` (long random text, the same value as in Vercel). Enable the workflows in the Actions tab. This also keeps Supabase from pausing.

---
## 8. If something does not work

| Problem | Fix |
|---|---|
| Admin does not see **Admin control** | Sign in again. The account must have role admin/officer/analyst (your `ADMIN_EMAIL` account is admin). |
| Settings says "Push is not set up" | `NEXT_PUBLIC_ONESIGNAL_APP_ID` missing on Vercel, or you redeployed before adding it, or Firebase variables are set. |
| Sent alerts says `onesignal: not configured` | `ONESIGNAL_APP_ID` / `ONESIGNAL_REST_API_KEY` missing on Railway. |
| `push 0` but people are subscribed | They have no city: they must pick one in Settings (the push goes to devices tagged with that city). Also check OneSignal > Audience > Subscriptions shows the `city` tag. |
| `errors: ... Invalid` in the detail line | REST API Key wrong or from another OneSignal app. Copy both keys again from Keys & IDs. |
| Permission popup never appears | Browser blocked notifications: lock icon > Site settings > Notifications > Allow. Brave: turn Shields off. |
| E-mail `0 of N sent` | Railway blocks SMTP on Free/Trial/Hobby. Use `BREVO_API_KEY` + `BREVO_FROM` (section 4) and press **Test push and e-mail**. |
| Push: "OneSignal rejected the REST API key" | Copy the App API Key (`os_v2_app_...`) again from Keys & IDs, same app as the App ID, no quotes or spaces, redeploy Railway. |
| No sound | Tap anywhere on the page once, use **Test sound** in Settings, and check the device is not on silent. |
| Popup arrives late | Open pages check every 20 seconds. Push arrives in about 1 to 5 seconds. |

## 9. Secrets
`ONESIGNAL_REST_API_KEY`, SMTP passwords, `RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` and `CRON_SECRET` go only into Railway/Vercel variables. Never in Git, never in chat. If one leaked, delete and recreate it.

---
## 10. Updating the app: phones get the new version by themselves

You deploy a new version on Vercel (push to GitHub, or Redeploy). Phones that already installed the app update **without reinstalling**:

1. Every deploy gets its own id (Vercel's deployment id). The build writes it into the site and into `public/sw.js` (generated from `frontend/scripts/sw.template.js`), so the service worker file changes on every deploy.
2. When someone opens the installed app, brings it to the front, or comes back online, it re-checks the service worker and asks `/api/version` whether a newer deploy exists. An open app also checks every 10 minutes.
3. The new version installs in the background, takes over, and the page reloads **once** onto the new version. If the person is typing in a form, the reload waits until they leave the page. A small "New version ready. Tap to update" button is the backup.
4. Old cached files are deleted automatically. Map tiles are kept.

What you do: nothing, just deploy. To test: install the app, deploy any small change, close the app, open it again, and within a few seconds it shows the change. If it ever looks stuck on the old version, open the app once more, or on Android: Chrome > site settings > clear data for the site.
Edit the service worker in `frontend/scripts/sw.template.js`, never in `public/sw.js` (it is overwritten on every build).

## 11. Weak or no internet: what still works

After a page has been opened once, it opens again with **no connection** and shows the last data it loaded:

- **Pages and app code:** saved after the first visit. The main pages (home, predict, live, history, shelters, alerts, records, image, settings, inbox, account, compare, outlook, prepare, evacuate, reports, about and more) are also saved in the background about 4 seconds after the first load, while online.
- **Data (history, city details, rankings, forecasts, shelters, records, your own reports and inbox):** every answer the app receives is saved on the device. Your personal data is saved per signed-in user and wiped when you sign out.
- **Weak connection:** if the network does not answer within about 4 to 7 seconds, the saved copy is shown instead of a spinner, and an amber bar says "Weak connection. Showing saved data from <time>". When the connection is back, fresh data loads by itself.
- **Map tiles** you looked at are kept for offline use (up to about 600 tiles).
- Things that need the server (sending a report, running a new prediction, photo check, sign-in) say clearly that the connection is weak or offline.

A page you never opened before cannot show data offline. Open the main pages once while online (or just wait a few seconds after the first load) before the demo.

## 12. Profile picture
- Google sign-in: your Google picture is saved and shown in the top bar and on the account page.
- Anyone: **My account > Upload photo** (the picture is shrunk to a small JPG on your device) or **Remove photo**. Without a photo the app shows a coloured circle with your first letter; the colour is chosen on the same page.

## 13. How alerts look to users (alert centre)

- **One banner, never a pile.** Under the top bar there is a single slim banner for the most severe, newest unread alert, with "+N more". Ten alerts sent at once still show as one banner.
- **Tap** the banner (or **Details**) to open that alert's page. **Swipe left or right**, or press X, to send it away: the next alert slides in. A swiped-away alert stays in the list.
- **New alert while the site is open:** one small card at the top rings the alarm (siren, bell or beeps, as the admin chose) and shows "+N more" if several came together. Tap = details, swipe = dismiss. Quiet alerts fade after 12 seconds, severe ones stay until you act.
- **Alert centre** (menu **Alerts**, or the bell in the top bar; guests too): every alert for your city from the last 30 days, with a blue dot for unread, filters (All, Unread, Severe, High, Moderate, Info), sort (newest, most severe, unread first), **Mark all read**, and a details page with the full text, time, city, a link to that city's risk forecast, shelters and the evacuation plan, plus Newer/Older arrows.
- **Unread count** shows on the Alerts menu item, the bell, the phone tab bar, the browser tab title `(3) FloodSense`, and the app icon badge on an installed app (where the phone supports it). Opening an alert, or **Mark all read**, lowers it.
- Read and dismissed marks are kept on the device. Alerts older than a day that existed before your first visit start as read.
- Console messages that are safe to ignore: `searchAnalyzer.js ... Search engine null` comes from a browser extension; `Banner not shown: beforeinstallpromptevent.preventDefault()` is Chrome noting that FloodSense shows its own Install button.
- Supabase 401/403 lines for `city_latest` and `predictions` are gone: the site now reads that data through the API. (Set `NEXT_PUBLIC_USE_SUPABASE_DATA=1` only if you want direct Supabase reads.)

## 14. Guests (no account) and conversion to users

Signing in is optional. Its main purpose is **e-mail alerts** and keeping your data on all devices. Everything else works for guests:

- **First visit:** a small window asks "Which city do you want to watch?" with one-tap cities and a town search, then offers to switch on notifications (OneSignal). Skip is always possible. The choice is saved on the device and the dashboard "My city" card shows it, with no sign-in.
- **Guest id:** every browser or phone gets an anonymous id (shown to admins as `G-AB12CD`). No name, e-mail or exact location is collected.
- **Guest places:** a guest can search any town and keep up to 3 places on the device. Notifications and the city alert use the chosen city.
- **Admin:** **Admin control > Guests and devices** lists every device: guest id, status (Guest / User / Converted guest), city, device type, installed app, push on, first and last seen; filters (All, Guests, Signed in, Converted guests, Installed, Push on) and search by id, name or e-mail. **Send alert** also lists cities that only guests chose ("guest place") so you can alert them, and counts every device.
- **Guest becomes user:** when a guest signs in or registers (e-mail, password or Google), the server links that device to the account, moves the guest's saved places to the account, uses the guest's city as the account's home city if it has none, marks the device "Converted guest" and writes `guest_converted` to the audit log. Nothing is lost and no second sign-up is needed.
- **E-mail** still needs an account (guests have no address); push and the in-app popup work for everyone.

## 15. Finding out WHY something fails (logs and console)

The code now says the reason in plain words, with the fix, instead of failing silently. Nothing secret is ever printed, only variable names.

| Where to look | What you see |
|---|---|
| **Railway > Deployments > Deploy Logs** (right after a deploy) | `config check: N problem(s) found`, then one line per problem: `ERROR [floodsense] push: ONESIGNAL_APP_ID is not an App ID ... -> Copy the App ID, not the REST key.` It covers: missing DATABASE_URL, CORS_ORIGINS (missing, no https://, trailing slash), SITE_URL, Supabase keys (Google login), OneSignal App ID / REST key, no e-mail provider, SMTP on Railway (blocked), missing BREVO_FROM, and the photo-model variables that crash the app. |
| Railway Deploy Logs (when an alert is sent) | `alert b-...: push NOT delivered: ...`, `e-mail to ***@gmail.com FAILED: brevo HTTP 401: Key not found (copy the API key again ...)`, `google sign-in: Supabase refused the token ...` |
| **Browser console** (F12 > Console, search `[FloodSense]`) | Setup problems on the Vercel side (`NEXT_PUBLIC_API_URL has no https://`, Supabase keys missing so the Google button is hidden, `NEXT_PUBLIC_ONESIGNAL_APP_ID` missing so push is off, Firebase variables switching OneSignal off), `cannot reach <API> ... open /api/health in a new tab`, every failed request with its HTTP status and the fix, and OneSignal start-up errors. Each reason prints once per page load. |
| Browser console, signed in as admin | The API's own list too (`/api/config-check`, admin only). |
| `RAILWAY_URL/api/health` | `config_errors` and `config_warnings` counts. |
| Admin control > Send alert > **Test push and e-mail** | Green/red boxes with the exact reason for push and e-mail. |
| Vercel > Project > Logs | `[FloodSense] push FAILED ...` / `e-mail FAILED ...` from the automatic hourly alerts. |
