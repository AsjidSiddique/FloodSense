# FloodSense: deploy step by step (Supabase, then Railway, then Vercel)

Order: **0 GitHub > 1 Supabase > 2 Google login > 3 Railway > 4 Vercel > 5 connect the URLs > 6 test.**
Time: about 45 minutes. Keep a notepad open and paste each value there as you get it:

```
SUPABASE_URL      = https://REF.supabase.co
ANON_KEY          = ...
SERVICE_ROLE_KEY  = ...   (secret)
DATABASE_URL      = postgresql://...   (secret)
RAILWAY_URL       = https://....up.railway.app
VERCEL_URL        = https://....vercel.app
CRON_SECRET       = (make up a long random text)
```

---

## STEP 0. GitHub (once)
1. Delete from the copy you push (keep your own): `backend/models/flood_model.pkl` (171 MB, too big for GitHub), `node_modules`, `.next`, `.env`, `.env.local`. Keep `backend/models/risk_model.pkl`.
2. Create an empty repo on github.com (private is fine), then in the project folder:
```
git init
git add .
git commit -m "FloodSense"
git branch -M main
git remote add origin https://github.com/YOU/FloodSense.git
git push -u origin main
```

---

## STEP 1. Supabase (database)
**1.1 Create the project.** supabase.com > **New project** > name `floodsense`, region Singapore or Mumbai, set a **database password** (write it down).

**1.2 Run the 3 SQL files.** Left menu **SQL Editor > New query**. Paste the whole file, press **Run**, wait for "Success". Do them **in this order**:
1. `supabase/1_setup.sql`
2. `supabase/2_rls.sql`
3. `supabase/3_seed.sql` (first edit the marked line near the top: your Gmail, remove the two dashes)

**1.3 Make yourself admin.** New query, run:
```sql
insert into public.bootstrap_admins (email) values ('your-gmail@gmail.com') on conflict do nothing;
```

**1.4 Copy the keys.** **Project Settings > API**: copy **Project URL** (`SUPABASE_URL`), **anon key** (`ANON_KEY`), **service_role key** (`SERVICE_ROLE_KEY`, secret).

**1.5 Copy the database string.** **Project Settings > Database > Connection string > Session pooler.** Copy it and replace `[YOUR-PASSWORD]` with your database password. If the password has special characters, encode them (`@` = `%40`, `#` = `%23`). This is `DATABASE_URL`. The API creates its own tables in it automatically (private schema `ops`).

**1.6 Check.** **Table Editor** shows `profiles`, `cities`, `factors`. **Storage** shows `flood-images`, `report-photos`.

---

## STEP 2. Google login
(The login page now has a **Continue with Google** button. It appears when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set on Vercel. The Railway API also needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` so it can verify the Google sign-in.)

1. console.cloud.google.com > create a project > **APIs & Services > OAuth consent screen**: External, app name, your e-mail, add your Gmail as **test user**.
2. **Credentials > Create credentials > OAuth client ID > Web application.**
   - **Authorized redirect URI:** `SUPABASE_URL/auth/v1/callback`
   - **Authorized JavaScript origins:** `http://localhost:3000` for now (you add `VERCEL_URL` in Step 5).
3. Copy **Client ID** and **Client secret**.
4. Supabase > **Authentication > Providers > Google** > enable > paste both > **Save**.

---

## STEP 3. Railway (the API)
1. railway.app > **New Project > Deploy from GitHub repo** > pick the repo.
2. Service > **Settings**:
   - **Root Directory:** `backend`
   - **Networking > Generate Domain.** Copy it: this is `RAILWAY_URL`.
3. Service > **Variables**, add:

| Variable | Value |
|---|---|
| `DATABASE_URL` | the Session pooler string from 1.5 |
| `ADMIN_EMAIL` | your e-mail |
| `ADMIN_PASSWORD` | your own, 8+ characters |
| `ADMIN_NAME` | `Administrator` |
| `SEED_DEMO` | `0` |
| `DEMO_AUTH` | `0` |
| `DEMO_LOGINS` | `0` |
| `CORS_ORIGINS` | `*` for now (locked in Step 5) |
| `SUPABASE_URL` | `SUPABASE_URL` |
| `SUPABASE_SERVICE_ROLE_KEY` | `SERVICE_ROLE_KEY` |

   Do **not** set `PORT`. No volume is needed: your data lives in Supabase.
4. Wait for the green **Active** deploy (first build takes a few minutes).
5. Open `RAILWAY_URL/api/health`. You must see JSON with `"database": "postgresql"`. If it says `sqlite`, `DATABASE_URL` is missing.

Optional (add only what you use): e-mail `RESEND_API_KEY` + `RESEND_FROM`, or `SMTP_HOST`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; push `FIREBASE_PROJECT_ID` + `FIREBASE_SERVICE_ACCOUNT_JSON`.

**Photo model: keep it OFF on Railway (free/trial plan)**

The AI photo model (CLIP, PyTorch) needs about 1.5 to 2 GB RAM. The Railway trial/free plan has far less, so the container is killed and restarts again and again (you see `Started server process` repeating with no error, and the browser reports a CORS error because a dead server sends no CORS header). So:

| Variable | Value |
|---|---|
| `IMAGE_ENABLED` | `0` (the API never loads PyTorch or the model) |
| `FLOOD_MODEL_URL` | **delete it** if you added it |
| `RAILWAY_DOCKERFILE_PATH` | **delete it** (use the normal light build, no PyTorch) |

What visitors then see on the Image check page: if your laptop is running the model, photos are analysed there (fast). If not, a yellow notice: "Photo analysis is offline right now... it runs on the project owner's laptop during demos", while every other page keeps working. How to run the model on your laptop: **`docs/LOCAL_MODEL.md`** (two commands).

Optional, paid plan only (2 GB+ RAM): set `IMAGE_ENABLED=1`, `RAILWAY_DOCKERFILE_PATH=Dockerfile.image`, and `FLOOD_MODEL_URL` = the GitHub Release link of `flood_model.pkl` (Releases > Draft a new release > attach the file > Publish > right-click file > Copy link address; repo must be public). Then `RAILWAY_URL/api/health` shows `"image_model_loaded": true`.

---|---|
| `FLOOD_MODEL_URL` | the link you copied |
| `RAILWAY_DOCKERFILE_PATH` | `Dockerfile.image` (builds the version with PyTorch) |
| `IMAGE_TTA` | `0` for a photo check about 4x faster (optional, slightly less steady) |

3. Railway rebuilds (5 to 10 minutes the first time, the PyTorch build is big). The service needs **about 2 GB RAM**, so use a paid plan.
4. When it starts, the API downloads the file once and loads it in the background. Open `RAILWAY_URL/api/health`: `"image_model_loaded": true` means it is ready. The first photo check is then fast, not slow.

How it is kept fast: the model loads once at start-up (not at the first click), big photos are shrunk before analysis, and `IMAGE_TTA=0` skips the extra flipped view. Keep the API awake (GitHub keep-alive job) so it is not stopped and reloaded. Without a Railway volume the file is downloaded again after each deploy, which takes a few seconds.

---

## STEP 4. Vercel (the website)
1. vercel.com > **Add New > Project** > import the same repo.
2. **Root Directory:** `frontend`. Framework: Next.js (automatic).
3. **Environment Variables:**

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `RAILWAY_URL` |
| `NEXT_PUBLIC_SUPABASE_URL` | `SUPABASE_URL` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `ANON_KEY` |
| `SUPABASE_SERVICE_ROLE_KEY` | `SERVICE_ROLE_KEY` |
| `CRON_SECRET` | your long random text |
| `NEXT_PUBLIC_SITE_URL` | leave empty for now |

4. **Deploy.** Copy the final address: this is `VERCEL_URL`.
5. **Settings > Environment Variables:** set `NEXT_PUBLIC_SITE_URL` = `VERCEL_URL`, then **Deployments > ... > Redeploy**.

---

## STEP 5. Connect the URLs (now you know all three)
| Where | What to set |
|---|---|
| **Railway** > Variables | `CORS_ORIGINS` = `VERCEL_URL` (no slash at the end) |
| **Supabase** > Authentication > URL Configuration | **Site URL** = `VERCEL_URL`. **Redirect URLs** add `VERCEL_URL/**` and `http://localhost:3000/**` |
| **Google Cloud** > your OAuth client | add `VERCEL_URL` to **Authorized JavaScript origins**, Save |
| **GitHub** > Settings > Secrets and variables > Actions | `SITE_URL` = `VERCEL_URL`, `CRON_SECRET` = same text as Vercel, `API_URL` = `RAILWAY_URL` |

Optional hourly alerts inside Supabase: open `supabase/4_optional_hourly_cron.sql`, put `VERCEL_URL` and your `CRON_SECRET` in it, run it in the SQL Editor.
Sensors (ESP32 / Python) post to `RAILWAY_URL/api/iot/ingest`.

---

## STEP 6. Test
- [ ] `RAILWAY_URL/api/health` shows JSON and `"database": "postgresql"`.
- [ ] `VERCEL_URL` opens and a city shows a risk percentage.
- [ ] **Sign in with Google** works; a row appears in Supabase > Table Editor > `profiles`.
- [ ] Your Gmail has `role = admin` there, and Admin pages open.
- [ ] Register a normal account, refresh: still signed in.
- [ ] Admin > add a shelter. Redeploy Railway: the shelter is still there.
- [ ] `VERCEL_URL/about` shows green ticks for Open-Meteo.
- [ ] Phone: open the site > Add to Home screen.

## If something fails
| Problem | Fix |
|---|---|
| Site loads, no data | `NEXT_PUBLIC_API_URL` / `CORS_ORIGINS` not exactly the real URLs. Redeploy Vercel. |
| Health says `sqlite` | `DATABASE_URL` missing on Railway. |
| `password authentication failed` | Wrong password in `DATABASE_URL`; encode special characters; use the **Session pooler** string. |
| Google `redirect_uri_mismatch` | Redirect URI must be `SUPABASE_URL/auth/v1/callback`. |
| After Google you land on localhost | Supabase **Site URL** not changed (Step 5). |
| You are not admin | Run the SQL in 1.3, or `update public.profiles set role='admin' where email='you@gmail.com';` |
| `permission denied for table` | Re-run `2_rls.sql`. |
| Cannot sign in as admin on the API | `ADMIN_EMAIL` / `ADMIN_PASSWORD` missing on Railway. |
| Browser console: `401 ... supabase.co/rest/v1/city_latest` | (a) `NEXT_PUBLIC_SUPABASE_ANON_KEY` on Vercel must be the **anon public** key (`eyJ...`, API Keys > Legacy tab) of the same project as `NEXT_PUBLIC_SUPABASE_URL`, then **Redeploy**. (b) Run `2_rls.sql` again (its last lines grant read access on the view). The site keeps working meanwhile: it falls back to the API. |
| Image check: browser says CORS error / 502 | Railway is crashing from lack of memory. Set `IMAGE_ENABLED=0`, delete `FLOOD_MODEL_URL` and `RAILWAY_DOCKERFILE_PATH`, redeploy. Run the model on your laptop instead (`docs/LOCAL_MODEL.md`). |
| Image check says "offline" | Expected when your laptop model is not running. Start it (`docs/LOCAL_MODEL.md`) and refresh the page. |
| "Continue with Google" button missing | The two `NEXT_PUBLIC_SUPABASE_*` variables are not set on Vercel (then redeploy). |
| Google works but the API says "not set up" | Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on Railway. |
| Supabase paused (free plan, 7 days idle) | Press Restore; the GitHub keep-alive job prevents it. |

## Security
`SERVICE_ROLE_KEY`, `DATABASE_URL` and `CRON_SECRET` are server-only: never in Git and never in a `NEXT_PUBLIC_` variable. Production must have `DEMO_AUTH=0`, `DEMO_LOGINS=0`, `SEED_DEMO=0`.
