-- The minimum of Supabase that supabase/migrations/* expect to exist before
-- 0001 runs. Test-only: this file is applied to an in-memory PGlite database by
-- test/db/harness.ts and never to a real one.
--
-- Every object here is something a migration references (found by grepping the
-- migrations for `auth.`, `storage.`, `extensions`, `create extension`,
-- `service_role` and `request.jwt`). Nothing else from Supabase is modelled.

-- ---------------------------------------------------------------------------
-- Roles. PostgREST switches into one of these per request. `service_role`
-- bypasses RLS on Supabase, and the migrations rely on it: 0014, 0019, 0021,
-- 0023, 0025 and 0029 `set local role service_role` to write data past RLS.
-- ---------------------------------------------------------------------------
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

-- ---------------------------------------------------------------------------
-- Schema privileges as Supabase sets them up. `service_role` can do anything in
-- public (Supabase grants it ALL, including by default privileges, so a
-- migration that switches to it mid-file can still write). anon and
-- authenticated get nothing here: 0003 grants them what they need, and the
-- harness should prove the migrations' own grants, not ours.
-- ---------------------------------------------------------------------------
grant usage on schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on functions to service_role;

-- ---------------------------------------------------------------------------
-- extensions: 0018 installs unaccent and pg_trgm `with schema extensions`.
-- The extensions themselves are loaded by the harness (PGlite contrib).
-- ---------------------------------------------------------------------------
create schema if not exists extensions;
grant usage on schema extensions to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- auth: profiles.id references auth.users(id); RLS reads auth.uid().
-- ---------------------------------------------------------------------------
create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id         uuid primary key,
  email      text,
  created_at timestamptz not null default now()
);
grant all on auth.users to service_role;

-- Same definition shape as Supabase: the JWT `sub` claim, set per request.
create function auth.uid() returns uuid
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

-- auth.role() and auth.jwt() are not referenced by any migration, so they are
-- not stubbed.

-- ---------------------------------------------------------------------------
-- storage: 0005 inserts the `media` bucket and puts RLS policies on
-- storage.objects; 0005 and 0022 call storage.foldername().
-- ---------------------------------------------------------------------------
create schema if not exists storage;
grant usage on schema storage to anon, authenticated, service_role;

create table storage.buckets (
  id                 text primary key,
  name               text not null unique,
  owner              uuid,
  public             boolean default false,
  file_size_limit    bigint,
  allowed_mime_types text[],
  created_at         timestamptz default now(),
  updated_at         timestamptz default now()
);

create table storage.objects (
  id         uuid primary key default gen_random_uuid(),
  bucket_id  text references storage.buckets (id),
  name       text,
  owner      uuid,
  metadata   jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (bucket_id, name)
);
alter table storage.objects enable row level security;

grant select on storage.buckets to anon, authenticated;
grant all on storage.buckets to service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated;
grant all on storage.objects to service_role;

-- Supabase's definition: every path segment but the file name.
create function storage.foldername(name text) returns text[]
language plpgsql immutable
as $$
declare
  _parts text[];
begin
  select string_to_array(name, '/') into _parts;
  return _parts[1:array_length(_parts, 1) - 1];
end
$$;

-- ---------------------------------------------------------------------------
-- Not Supabase, but there before 0001 all the same: scripts/db-migrate.mjs
-- creates its ledger, public.schema_migrations, before applying any
-- migration. On production it therefore picked up 0003's blanket grants to
-- `authenticated` (audit SEC-6), and 0033 has to be proved against that.
-- ---------------------------------------------------------------------------
create table if not exists public.schema_migrations (
  name       text primary key,
  checksum   text not null,
  applied_at timestamptz not null default now()
);
