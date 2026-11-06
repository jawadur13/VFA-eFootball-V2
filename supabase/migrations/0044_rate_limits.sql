-- VFA Platform — 0044 · a rate limit every instance shares
-- (audit SEC-4c; plan Task 4.1)
--
-- The chat endpoint's limiter was a Map in each serverless instance's memory,
-- so the limit was "ten per five minutes per instance", and a burst spread over
-- several instances (or a cold start) was not limited at all. This is the same
-- fixed-window counter kept in one place: one row per key per window, bumped by
-- a single atomic upsert, so concurrent requests on different instances cannot
-- both read 9 and both write 10.
--
-- Nobody reads or writes the table directly. The service role calls
-- `hit_rate_limit`, which is SECURITY DEFINER and is the only door in.

create table public.rate_limits (
  key          text        not null,
  window_start timestamptz not null,
  count        int         not null default 0,
  -- When the window is over, so the sweep can tell a finished five-minute
  -- window from a daily one that is still running without knowing either.
  expires_at   timestamptz not null,
  primary key (key, window_start)
);

alter table public.rate_limits enable row level security;

-- 0003's default privileges grant SELECT on every new table to anon and
-- authenticated. No policy would stop the rows being read anyway (RLS with no
-- policy hides everything), but the grant itself has no business existing.
revoke all on public.rate_limits from public, anon, authenticated;

-- The sweep below deletes by age across every key.
create index rate_limits_expires_idx on public.rate_limits (expires_at);

-- Count one hit against `p_key` and say whether it is within `p_limit` for the
-- current window of `p_window_seconds`.
--
-- Windows are aligned to midnight in Asia/Dhaka (the league's only timezone),
-- so a 86 400-second window is exactly one league day and the global daily cap
-- resets when the league's day does, not at 06:00 local. Shorter windows that
-- divide a day evenly (five minutes, an hour) land on the same boundaries they
-- would from the epoch.
--
-- Finished windows are swept now and then (one call in a hundred) rather than
-- by a cron: the table holds the current window per key plus whatever has
-- expired since the last sweep.
create or replace function public.hit_rate_limit(
  p_key text,
  p_limit int,
  p_window_seconds int
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_start timestamptz;
  v_count int;
begin
  if p_key is null or length(p_key) = 0 or length(p_key) > 200 then
    raise exception 'hit_rate_limit: key must be 1 to 200 characters';
  end if;
  if p_limit is null or p_limit < 0 then
    raise exception 'hit_rate_limit: limit must be zero or more';
  end if;
  if p_window_seconds is null or p_window_seconds <= 0 or p_window_seconds > 7 * 86400 then
    raise exception 'hit_rate_limit: window must be 1 second to 7 days';
  end if;

  v_start := date_bin(
    make_interval(secs => p_window_seconds),
    now(),
    timestamptz '2000-01-01 00:00:00+06'
  );

  insert into public.rate_limits as r (key, window_start, count, expires_at)
  values (p_key, v_start, 1, v_start + make_interval(secs => p_window_seconds))
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into v_count;

  if random() < 0.01 then
    delete from public.rate_limits where expires_at < now();
  end if;

  return v_count <= p_limit;
end;
$$;

revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
