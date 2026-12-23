# E-mail-first sign-up and field encryption

## What changed
- New: `/signup` (e-mail, then 6-digit code), `/set-password`, "Forgot password?" on the login page.
- Existing e-mail accounts keep their password. At their next login it moves to Supabase Auth and the old hash is deleted. If the move fails, the old hash stays.
- AES-256-GCM on: user name, phone, area note; shelter request name, phone, needs, note; shelter report note; patrol note; evacuation household.
- Passwords are never AES-encrypted. Supabase stores salted bcrypt hashes (demo accounts keep the old hashed login).
- `ops` columns keep their names and hold `v1:...` text (no separate `*_enc` columns there).
- Also includes the earlier `/api/ping` and replica ID.

## Security fixes to existing code
- On every restart, any `u-` account without a password (including Google users) was given the public demo password. Now only the seeded demo accounts get it, and it is refused for everyone else.
- The Google sign-in check no longer trusts the user-editable `email_verified` field.

## New variables (Railway)
- `FIELD_ENC_KEY` (required). Keep a safe copy: if lost, encrypted data cannot be recovered. Do not change it.
- `SUPABASE_PASSWORD_AUTH` = `1` turns on the new flow (default `0`).

## Setup, in this order
1. Back up the database.
2. Make a branch: `git checkout -b secure-signup`, copy these files in, push that branch (not `main`).
3. Generate a key: `python -c "import os,base64;print(base64.b64encode(os.urandom(32)).decode())"`
4. Railway > your service > Variables: add `FIELD_ENC_KEY`. Do this BEFORE merging, or the backend will not start.
5. Check `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are set on Railway, and `DEMO_AUTH=0`, `DEMO_LOGINS=0`, `SEED_DEMO=0` for the live app.
6. Vercel: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` must be set.
7. Supabase > SQL Editor: run `supabase_password_auth.sql`.
8. Supabase > Authentication > Providers (Sign In) > Email: enable Email, turn on "Confirm email", OTP length 6, minimum password length 8.
9. Authentication > URL Configuration: Site URL = your Vercel address; redirect URLs = `https://YOUR-APP.vercel.app/**` and `http://localhost:3000/**`.
10. Authentication > SMTP Settings: host `smtp.resend.com`, port `465`, user `resend`, password = Resend API key, sender on a domain verified in Resend.
11. Authentication > Email Templates: in both "Confirm signup" and "Magic Link", show the code: `<p>Your FloodSense code: {{ .Token }}</p>`.
12. Google Cloud Console > OAuth consent screen: publish to "In production" so any Google user can sign in.
13. Merge to `main`, wait for Railway and Vercel to deploy.
14. Set `SUPABASE_PASSWORD_AUTH=1` on Railway.
15. Encrypt old rows, from `backend` with the live `DATABASE_URL` and the SAME `FIELD_ENC_KEY`:
    `python scripts/encrypt_existing.py --dry-run`, then without `--dry-run`.

Local run: put `FIELD_ENC_KEY` in `backend/.env`.

## Test end to end
1. Login page > Create account > enter e-mail > enter code > set password > you are signed in.
2. Sign out, sign in with e-mail and password.
3. Forgot password > code > new password. The old one must fail.
4. An old account: sign in with its usual password, sign out, sign in again.
5. Continue with Google with an account that never used the app.
6. Add a phone number in Account, then check `ops.users.phone` starts with `v1:`.

## Undo
Set `SUPABASE_PASSWORD_AUTH=0`. Accounts already moved have no old hash, so they could only use Google or an admin password reset.
To remove encryption before going back to old code: `python scripts/encrypt_existing.py --decrypt`.

## Behaviour to know
- Sign-up does not say "already registered" (that would reveal who has an account). The code simply lets the owner set a new password.
- Changing e-mail in Account does not send a new verification code (same as before).
- Activity log entries still contain names in plain text. E-mail, role and coordinates are not encrypted.
- Resend has a 60 s cooldown in the page; Supabase applies its own rate limits on the server.

## Not verified
- No real Supabase, Google, Resend, Railway or Vercel test: Supabase was faked in tests, and the new pages were built but not clicked through.
- The SQL was run twice on a local PostgreSQL with a stand-in `auth` schema; the storage and PostGIS parts of your setup files were skipped there.
- The zip has no test CI workflow, so check what "Wait for CI" waits for.
- New page texts have no Urdu translation.
