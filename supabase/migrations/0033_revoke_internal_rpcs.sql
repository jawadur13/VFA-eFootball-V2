-- VFA Platform — 0033 · internal engine functions are not an API
-- (audit SEC-5, SEC-6)
--
-- Every function in `public` is reachable as POST /rest/v1/rpc/<name>, and
-- Postgres grants EXECUTE to PUBLIC by default. These four are SECURITY
-- DEFINER engine internals: anyone, signed in or not, could rebuild or rerank
-- any stage's table on demand. Their only legitimate callers are the trigger
-- functions trg_match_recompute_standings, trg_override_rerank,
-- trg_adjustment_recompute and enforce_motm, all SECURITY DEFINER themselves,
-- so they run as the function owner and keep EXECUTE. Nothing in src/ calls
-- them (`grep -rn "played_for_at\|_stage_standings\|apply_stage_adjustments" src`).
-- service_role keeps EXECUTE for server-side maintenance.

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('recompute_stage_standings', 'rank_stage_standings',
                        'apply_stage_adjustments', 'played_for_at')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- The migration ledger. scripts/db-migrate.mjs created it in `public` before
-- 0003 ran, so 0003's blanket grants let any signed-in user rewrite or empty
-- it. New databases keep it outside `public` (see db-migrate.mjs), hence the
-- existence check.
do $$
begin
  if to_regclass('public.schema_migrations') is not null then
    alter table public.schema_migrations enable row level security;
    revoke all on public.schema_migrations from anon, authenticated;
  end if;
end $$;

-- New tables no longer get write grants by default; each migration grants
-- what it needs explicitly (audit SEC-6). Read access by default is unchanged.
alter default privileges in schema public
  revoke insert, update, delete on tables from authenticated;
