-- FloodSense: Supabase e-mail + password support. Safe to run more than once (Supabase > SQL Editor).
-- Passwords are NOT stored here: Supabase Auth keeps salted bcrypt hashes in auth.users.
-- The live app keeps its accounts and roles in ops.users; this file only prepares public.profiles.
-- Your schema (1_setup.sql) calls the citizen role 'user'. It is left as it is.

-- 1. Table: created only if 1_setup.sql was never run. An existing table is not touched.
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  role       text not null default 'citizen' check (role in ('citizen','volunteer','officer','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Columns for encrypted values (written only by the backend, never by the browser).
alter table public.profiles add column if not exists phone_enc     text;
alter table public.profiles add column if not exists full_name_enc text;
alter table public.profiles add column if not exists updated_at    timestamptz not null default now();

-- 3. Create a profile for each new auth user. Kept as is if your 1_setup.sql already made this trigger.
do $do$
begin
  if not exists (select 1 from pg_trigger where tgname = 'on_auth_user_created' and tgrelid = 'auth.users'::regclass) then
    execute $f$
      create or replace function public.handle_new_user() returns trigger
      language plpgsql security definer set search_path = public as $body$
      begin
        insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
        return new;
      end $body$
    $f$;
    execute 'create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user()';
  end if;
end $do$;

-- 4. Keep updated_at current.
create or replace function public.profiles_touch_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function public.profiles_touch_updated_at();

-- 5. Row-Level Security: own row only; staff may read if your is_staff() function exists.
alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
do $do$
begin
  if to_regprocedure('public.is_staff()') is not null then
    execute 'create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff())';
  else
    execute 'create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid())';
  end if;
end $do$;
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- 6. Nobody can change their own role: the browser may update only these harmless columns.
--    Role changes are done by admins through the app (or your admin_set_role function).
revoke insert, update, delete on public.profiles from anon, authenticated;
do $do$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ') into cols from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles'
     and column_name in ('full_name','avatar_url','preferred_city_id','phone','locale','timezone',
                         'email_alerts','push_alerts','in_app_alerts','last_seen_at');
  if cols is not null then
    execute format('grant update (%s) on public.profiles to authenticated', cols);
  end if;
end $do$;

-- ROLLBACK (run by hand only if needed; dropping the columns deletes what is in them)
-- drop trigger if exists profiles_touch_updated_at on public.profiles;
-- drop function if exists public.profiles_touch_updated_at();
-- alter table public.profiles drop column if exists phone_enc, drop column if exists full_name_enc;
