# FloodSense

Flood warning and response platform for Pakistan: live flood risk per area, officer-approved alerts in Urdu and English, a personal evacuation plan, trusted shelters and citizen reports.
Built for the PBL project at NUST (Software Engineering). Stack: **Next.js + React (Vercel)**, **FastAPI + LangGraph (Railway)**, **Supabase PostgreSQL**, **OneSignal** push, **Resend** e-mail, **Open-Meteo** live data.

## What it does (proposal features)

| # | Feature | Where in the app |
|---|---|---|
| F1 | Flood risk forecasting and live dashboard: Ridge risk model on the Kaggle flood data, live Open-Meteo rain and river data, ranked list, **7-day weekly prediction**, weather and air quality | Dashboard, Predict risk, Live map, Rain outlook |
| F2 | Agentic early-warning alerts: LangGraph agents draft Urdu / English alerts, the Verify agent checks 9 safety rules, an **officer approves, edits or rejects**, nothing goes public unapproved (database trigger); map banner, in-app inbox, e-mail, push | Command centre, Alerts |
| F3 | Personal evacuation planner (nearest 3 open shelters that fit the household, place requests, works anywhere in Pakistan) | Evacuation planner |
| F4 | Trusted shelters (live capacity, QR check-in, condition reports, request a place) and Home-Watch patrol check-ins | Shelters, Home-Watch |
| F5 | Flood-extent mapping and citizen report verification (CNN on photos plus rules: verified / uncertain / rejected) | Flood extent map, Citizen reports, Image check (staff tab: Citizen photos, Check all) |
| + | Roles (citizen, volunteer, officer, analyst, admin), activity log with CSV export, Urdu / English (RTL), privacy controls, offline-capable installable app | Admin control, Success metrics |

## Run it on your computer

```
# terminal 1: API
cd backend
python -m venv .venv && .venv\Scripts\activate      # Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env                              # Mac/Linux: cp .env.example .env
uvicorn app.main:app --reload --port 8000

# terminal 2: website
cd frontend
npm install
copy .env.example .env.local
npm run dev                                         # http://localhost:3000
```
`start-windows.bat` and `start-mac-linux.sh` do both. Without `DATABASE_URL` the API uses a local SQLite file. Demo logins are listed on the sign-in page while `DEMO_LOGINS=1`.

## Deploy (free tiers)

1. **Supabase**: SQL Editor, run `supabase/1_setup.sql`, `2_rls.sql`, `3_seed.sql`. Optional demo data: `5_seed_demo_data.sql` (54 shelters, requests, homes, people; the last block removes it). Copy the *Session pooler* connection string for `DATABASE_URL`. For Google sign-in: Authentication > Providers > Google, and set Site URL and Redirect URLs to your Vercel address.
2. **Railway** (root directory `backend`): variables below. Keep `IMAGE_ENABLED=0` on the free plan.
3. **Vercel** (root directory `frontend`): variables below, then Redeploy after any change.
4. **GitHub** > Settings > Secrets: `API_URL`, `SITE_URL`, `CRON_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (hourly workflows keep the API awake and evaluate risk).

| Railway (API) | Meaning |
|---|---|
| `DATABASE_URL` | Supabase session pooler string |
| `CORS_ORIGINS` | `https://your-app.vercel.app` (https, no slash at the end) |
| `SITE_URL` | same address, opened when a notification is tapped |
| `DEMO_AUTH=0`, `SEED_DEMO=0`, `DEMO_LOGINS=0` | production switches |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | first admin account, created on start |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | needed for Google sign-in |
| `ONESIGNAL_APP_ID`, `ONESIGNAL_REST_API_KEY` | push (Settings > Keys & IDs of the same OneSignal app) |
| `RESEND_API_KEY`, `RESEND_FROM` | e-mail, from your verified domain, e.g. `FloodSense Alerts <alerts@viro.pk>` |
| `SUPPORT_EMAIL` | help address shown in alert e-mails (default `alerts@viro.pk`) |
| `RESERVATION_HOURS` | how long approved shelter places are kept (default 12) |
| `ANTHROPIC_API_KEY` | optional LLM wording; templates are used without it |
| `IMAGE_ENABLED=0` | photo model runs on your laptop instead |

| Vercel (website) | Meaning |
|---|---|
| `NEXT_PUBLIC_API_URL` | Railway address (https) |
| `NEXT_PUBLIC_SITE_URL` | Vercel address |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Google sign-in button |
| `NEXT_PUBLIC_ONESIGNAL_APP_ID`, `ONESIGNAL_APP_ID`, `ONESIGNAL_REST_API_KEY` | push |
| `RESEND_API_KEY`, `RESEND_FROM` | e-mail of the hourly automatic alerts |
| `CRON_SECRET` | any long random string, same value in GitHub |

OneSignal: Settings > Push & In-App > Web, Site URL = your Vercel address. Test everything in **Admin control > Send alert > Test push and e-mail**; the result names the exact problem.

## Photo model on your laptop (for the demo)

The CNN needs PyTorch, which does not fit the free cloud plan. Put `flood_model.pkl` in `backend/models/`, then run `run-local-model.bat` (Windows) or `./run-local-model.sh`, and in a second terminal `cloudflared tunnel --url http://localhost:8001`. Set `MODEL_API_URL` (and `MODEL_API_KEY` if you use one) on Railway to the tunnel address. Without it the Image page shows a friendly "model offline" notice.

## Presentation flow

Predict risk: 1 choose or search a place, 2 flood risk now, 3 weather and air quality, 4 weekly prediction, 5 what-if factors. Command centre: **Clear all alerts (demo reset)**, Run agent team, approve a draft, Send alert. Evacuation planner: family details, nearest 3 shelters, request a place; Shelters > Place requests: approve, and the family is told by e-mail and push.

## Tests

```
cd backend && python tests/api_smoke_test.py      # needs a fresh API with DEMO_AUTH=1
cd backend && python tests/accounts_test.py
cd frontend && npm run build && npx tsc --noEmit
```
Official NDMA / PMD warnings always take priority; FloodSense supports them and does not replace them. City presets are illustrative values, not official measurements.

## Encryption key and e-mail sign-up
The backend needs `FIELD_ENC_KEY`, and `SUPABASE_PASSWORD_AUTH=1` turns on e-mail-first sign-up. Setup steps are in `CHANGES.md`.
