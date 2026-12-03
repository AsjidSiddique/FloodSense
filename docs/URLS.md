# FloodSense: where to use your real URLs (instead of localhost)

You will have **3 URLs**. Write them down first, then replace every `localhost` with them exactly as listed below.

| Name in this guide | Example | Where you get it |
|---|---|---|
| `VERCEL_URL` (website) | `https://floodsense.vercel.app` | Vercel > your project > **Domains** |
| `RAILWAY_URL` (API) | `https://floodsense-api.up.railway.app` | Railway > service > **Settings > Networking > Generate Domain** |
| `SUPABASE_URL` and `REF` | `https://abcd1234.supabase.co` (REF = `abcd1234`) | Supabase > **Project Settings > API** |

Rules: always `https://`, **no slash at the end**, **no spaces**.

---

## 1. Order (do it in this order, the URLs depend on each other)
1. Deploy **Railway** first, to get `RAILWAY_URL` (CORS can stay `*` for now).
2. Deploy **Vercel** with `NEXT_PUBLIC_API_URL = RAILWAY_URL`, to get `VERCEL_URL`.
3. Go back and put `VERCEL_URL` into Railway, Supabase and Google (sections 2 to 5 below).
4. **Redeploy Vercel** once (every `NEXT_PUBLIC_*` change needs a redeploy).

---

## 2. Vercel (the website) > Settings > Environment Variables
| Variable | Local value (remove) | Real value |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | `RAILWAY_URL` |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | `VERCEL_URL` |
| `NEXT_PUBLIC_SUPABASE_URL` | empty | `SUPABASE_URL` |

Then **Deployments > ... > Redeploy**.

## 3. Railway (the API) > Variables
| Variable | Real value |
|---|---|
| `CORS_ORIGINS` | `VERCEL_URL` (exactly, e.g. `https://floodsense.vercel.app`). Several sites: separate with a comma. |
| `DATABASE_URL` | Supabase **Session pooler** string (not a localhost database) |
| `SUPABASE_URL` | `SUPABASE_URL` |

If `CORS_ORIGINS` is wrong, the website opens but shows no data ("failed to fetch").

## 4. Supabase > Authentication > URL Configuration  (Google login lands here)
| Field | Value |
|---|---|
| **Site URL** | `VERCEL_URL` |
| **Redirect URLs** (add all) | `VERCEL_URL/**` and, for testing on your PC, `http://localhost:3000/**` |

Without this, after Google sign-in you are sent back to localhost or to the login page.

## 5. Google Cloud Console > APIs & Services > Credentials > your OAuth client
| Field | Value |
|---|---|
| **Authorized JavaScript origins** | `VERCEL_URL` (and `http://localhost:3000` for local testing) |
| **Authorized redirect URIs** | `SUPABASE_URL/auth/v1/callback` (this is the **Supabase** URL, not Vercel) |

Save. Google can take a few minutes to apply it. Error `redirect_uri_mismatch` = this line is wrong.

## 6. GitHub > repo > Settings > Secrets and variables > Actions (free hourly jobs)
| Secret | Value |
|---|---|
| `SITE_URL` | `VERCEL_URL` |
| `CRON_SECRET` | same text as `CRON_SECRET` on Vercel |
| `API_URL` | `RAILWAY_URL` (keeps the API awake, calls `/api/health`) |

## 7. Supabase > SQL Editor: optional hourly cron (`supabase/4_optional_hourly_cron.sql`)
Replace `https://YOUR-APP.vercel.app` with `VERCEL_URL`, and `YOUR_CRON_SECRET` with your secret, then run it.

## 8. Only if you use Firebase push
Firebase console > Authentication > Settings > **Authorized domains** > add the host of `VERCEL_URL` (e.g. `floodsense.vercel.app`, without `https://`).

## 9. Sensors (IoT devices)
Every sensor posts to the **Railway** URL, never Vercel and never localhost:
- ESP32 sketch (`backend/tools/esp32_example.ino`): server = `RAILWAY_URL`
- Python example: `python iot_device_example.py --url RAILWAY_URL --key fsk_xxxxx`
- The device endpoint is `RAILWAY_URL/api/iot/ingest` with header `X-Device-Key`.

---

## 10. Quick test (replace with your URLs)
| Check | Open | Must show |
|---|---|---|
| API alive | `RAILWAY_URL/api/health` | JSON with `"database": "postgresql"` |
| Website | `VERCEL_URL` | dashboard with city risks |
| Google login | `VERCEL_URL/login` > Google | back on the site, signed in |
| Data sources | `VERCEL_URL/about` | green ticks for Open-Meteo |
| Cron | `curl -H "Authorization: Bearer CRON_SECRET" VERCEL_URL/api/cron/evaluate` | `{"ok":true...}` |

## 11. Where each URL ends up (summary)
| URL | Used in |
|---|---|
| `VERCEL_URL` | Vercel `NEXT_PUBLIC_SITE_URL`, Railway `CORS_ORIGINS`, Supabase Site URL + Redirect URLs, Google JavaScript origins, GitHub `SITE_URL`, Supabase cron SQL, Firebase authorized domains |
| `RAILWAY_URL` | Vercel `NEXT_PUBLIC_API_URL`, GitHub `API_URL`, every IoT sensor |
| `SUPABASE_URL` | Vercel `NEXT_PUBLIC_SUPABASE_URL`, Railway `SUPABASE_URL`, Google redirect URI (`/auth/v1/callback`) |

## 12. If something fails
| Problem | Check |
|---|---|
| Site loads, no data | `NEXT_PUBLIC_API_URL` and Railway `CORS_ORIGINS` must match the real URLs exactly. Redeploy Vercel. |
| Google: `redirect_uri_mismatch` | Section 5, redirect URI must be `SUPABASE_URL/auth/v1/callback` |
| After Google you return to localhost | Section 4, Site URL not changed |
| Still calls localhost after deploy | You changed a `NEXT_PUBLIC_*` value but did not redeploy Vercel |
| Cron / alerts never run | Section 6 secrets missing, or `CRON_SECRET` differs between GitHub and Vercel |
