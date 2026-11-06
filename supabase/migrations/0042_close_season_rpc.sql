-- VFA Platform — 0042 · closing and reopening a season are one write each
-- (audit DATA-7, DOM-11)
--
-- The close used to be a dozen requests from the server action: delete the
-- awards, insert the awards, delete the snapshots, insert the snapshots, close
-- the squads, complete each competition, then the season. Several of their
-- errors were ignored, so a failure partway left a season half-archived — its
-- awards gone, or its competitions completed under an active season. It also
-- quietly relied on the closer holding competitions.manage and players.manage,
-- because RLS filtered those writes to nothing rather than refusing them.
--
-- The reopen found the squad memberships the close had ended by matching the
-- season's end date, so a player genuinely released on that day came back.
--
-- Now:
--
--   * close_season(season, payload) checks season.close, validates every
--     champion and runner-up against the competition's participants, and
--     writes awards, snapshots, squad closes, competitions and the season row
--     in one transaction. The season row goes last, so the lock
--     (enforce_season_lock) never has to be bypassed: everything below the
--     season is written while it is still active, and once its status is
--     `completed` the lock holds for everyone, the owner included.
--   * reopen_season(season) checks season.reopen (the owner's alone — super
--     admins are excluded by has_capability, and the admin screen never
--     grants it) and undoes exactly what the close did. The season row goes
--     first, for the same reason in reverse.
--   * roster_memberships.closed_by_season_close marks the rows the close
--     ended, so the reopen restores those and nothing else. No existing row is
--     rewritten: the column's default is false.
--
-- Payload, as built by src/app/admin/seasons/close-actions.ts:
--
--   {
--     "started_on": "YYYY-MM-DD" | null,   -- from the Gameweeks; null keeps the stored date
--     "ended_on":   "YYYY-MM-DD" | null,   -- from the Gameweeks; null means today (Dhaka)
--     "competitions":  [{ "id", "champion_team_id" | null, "runner_up_team_id" | null }],
--     "player_awards": [{ "competition_id" | null, "kind", "player_id", "value" }]
--   }
--
-- Names (subject_name) are read here, not taken from the caller.

alter table roster_memberships
  add column if not exists closed_by_season_close boolean not null default false;

comment on column roster_memberships.closed_by_season_close is
  'True when close_season ended this membership; reopen_season reopens exactly these rows.';

-- ---------------------------------------------------------------------------
-- close_season
-- ---------------------------------------------------------------------------
create or replace function public.close_season(p_season uuid, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_season     seasons%rowtype;
  v_today      date := (now() at time zone 'Asia/Dhaka')::date;
  v_started    date;
  v_ended      date;
  v_entries    jsonb := coalesce(p_payload -> 'competitions', '[]'::jsonb);
  v_players    jsonb := coalesce(p_payload -> 'player_awards', '[]'::jsonb);
  v_entry      jsonb;
  v_comp       competitions%rowtype;
  v_comp_id    uuid;
  v_champion   uuid;
  v_runner_up  uuid;
  v_player     uuid;
  v_kind       text;
  v_value      int;
  v_seen       uuid[] := '{}';
  v_awards     int := 0;
  v_snapshots  int := 0;
  v_closed     int := 0;
  v_count      int;
begin
  if not public.has_capability('season.close') then
    raise exception 'Permission denied: closing a season needs the season.close capability';
  end if;

  select * into v_season from seasons where id = p_season for update;
  if v_season.id is null then
    raise exception 'Season not found.';
  end if;
  if v_season.status = 'completed' then
    raise exception '% is already closed.', v_season.name;
  end if;

  if jsonb_typeof(v_entries) <> 'array' or jsonb_typeof(v_players) <> 'array' then
    raise exception 'The close could not be read. Nothing was changed.';
  end if;

  v_started := nullif(p_payload ->> 'started_on', '')::date;
  v_ended   := coalesce(nullif(p_payload ->> 'ended_on', '')::date, v_today);

  -- --- validate everything before writing anything --------------------------
  for v_entry in select value from jsonb_array_elements(v_entries) loop
    v_comp_id := nullif(v_entry ->> 'id', '')::uuid;
    select * into v_comp from competitions where id = v_comp_id and season_id = p_season;
    if v_comp.id is null then
      raise exception 'A competition in the close is not part of this season.';
    end if;
    if v_comp_id = any (v_seen) then
      raise exception '%: chosen twice.', v_comp.name;
    end if;
    v_seen := v_seen || v_comp_id;

    v_champion  := nullif(v_entry ->> 'champion_team_id', '')::uuid;
    v_runner_up := nullif(v_entry ->> 'runner_up_team_id', '')::uuid;

    if v_champion is not null and v_champion = v_runner_up then
      raise exception '%: the champion cannot also be the runner-up.', v_comp.name;
    end if;
    if v_champion is not null and not exists (
      select 1 from competition_teams where competition_id = v_comp_id and team_id = v_champion
    ) then
      raise exception '%: the champion did not take part in it.', v_comp.name;
    end if;
    if v_runner_up is not null and not exists (
      select 1 from competition_teams where competition_id = v_comp_id and team_id = v_runner_up
    ) then
      raise exception '%: the runner-up did not take part in it.', v_comp.name;
    end if;
  end loop;

  for v_entry in select value from jsonb_array_elements(v_players) loop
    v_kind    := v_entry ->> 'kind';
    v_player  := nullif(v_entry ->> 'player_id', '')::uuid;
    v_comp_id := nullif(v_entry ->> 'competition_id', '')::uuid;
    v_value   := (v_entry ->> 'value')::int;
    if v_kind is null or v_kind not in ('top_scorer', 'top_assister') then
      raise exception 'A player award in the close is not a top scorer or top assister.';
    end if;
    if not exists (select 1 from players where id = v_player) then
      raise exception 'A player in the awards no longer exists.';
    end if;
    if v_comp_id is not null
       and not exists (select 1 from competitions where id = v_comp_id and season_id = p_season) then
      raise exception 'A competition in the close is not part of this season.';
    end if;
    if v_value is null or v_value < 0 then
      raise exception 'A player award in the close has no total.';
    end if;
  end loop;

  -- --- awards: rebuilt from scratch, so a re-close reflects corrections ------
  delete from season_awards where season_id = p_season;

  insert into season_awards (season_id, competition_id, kind, team_id, subject_name)
  select p_season, (e ->> 'id')::uuid, k.kind::award_kind, t.id, t.name
  from jsonb_array_elements(v_entries) e
  cross join lateral (values
    ('champion',  nullif(e ->> 'champion_team_id', '')::uuid),
    ('runner_up', nullif(e ->> 'runner_up_team_id', '')::uuid)
  ) as k (kind, team_id)
  join teams t on t.id = k.team_id;
  get diagnostics v_count = row_count;
  v_awards := v_count;

  insert into season_awards (season_id, competition_id, kind, player_id, subject_name, value)
  select p_season,
         nullif(e ->> 'competition_id', '')::uuid,
         (e ->> 'kind')::award_kind,
         p.id,
         p.name,
         (e ->> 'value')::int
  from jsonb_array_elements(v_players) e
  join players p on p.id = (e ->> 'player_id')::uuid;
  get diagnostics v_count = row_count;
  v_awards := v_awards + v_count;

  -- --- club identity, as it was this season ----------------------------------
  delete from season_team_snapshots where season_id = p_season;

  insert into season_team_snapshots (season_id, team_id, name, short_name, logo_url, manager_id, manager_name)
  select p_season, t.id, t.name, t.short_name, t.logo_url, t.manager_id, m.name
  from teams t
  left join managers m on m.id = t.manager_id
  where t.id in (
    select ct.team_id
    from competition_teams ct
    join competitions c on c.id = ct.competition_id
    where c.season_id = p_season
  );
  get diagnostics v_snapshots = row_count;

  -- --- squads: whatever is still open ends today ------------------------------
  update roster_memberships
     set left_on = greatest(v_today, joined_on),
         closed_by_season_close = true
   where season_id = p_season
     and left_on is null;
  get diagnostics v_closed = row_count;

  -- --- competitions, then the season itself ----------------------------------
  update competitions c
     set status = 'completed',
         champion_team_id = (
           select nullif(e ->> 'champion_team_id', '')::uuid
           from jsonb_array_elements(v_entries) e
           where (e ->> 'id')::uuid = c.id
         )
   where c.season_id = p_season;

  update seasons
     set status = 'completed',
         closed_at = now(),
         ended_on = v_ended,
         -- Only when the Gameweeks can say; never overwrite a real date with
         -- a guess for a season that has none.
         started_on = coalesce(v_started, started_on),
         rulebook_snapshot = (
           select content from rule_publications order by published_at desc limit 1
         )
   where id = p_season;

  return jsonb_build_object(
    'awards', v_awards,
    'snapshots', v_snapshots,
    'memberships_closed', v_closed,
    'ended_on', v_ended
  );
end;
$$;

comment on function public.close_season(uuid, jsonb) is
  'Close a season in one transaction: awards, snapshots, squad closes, competitions, then the season row. Needs season.close.';

revoke all on function public.close_season(uuid, jsonb) from public, anon;
grant execute on function public.close_season(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- reopen_season
-- ---------------------------------------------------------------------------
create or replace function public.reopen_season(p_season uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_season   seasons%rowtype;
  v_active   text;
  v_restored int;
begin
  if not public.has_capability('season.reopen') then
    raise exception 'Only the owner may reopen a closed season.';
  end if;

  select * into v_season from seasons where id = p_season for update;
  if v_season.id is null then
    raise exception 'Season not found.';
  end if;
  if v_season.status <> 'completed' then
    raise exception '% is not closed.', v_season.name;
  end if;

  select name into v_active from seasons where status = 'active' and id <> p_season limit 1;
  if v_active is not null then
    raise exception '% is running. Only one season can be active at a time.', v_active;
  end if;

  -- The season row first: until its status changes, the lock rejects every
  -- write to the competitions below it.
  update seasons
     set status = 'active', closed_at = null, ended_on = null, rulebook_snapshot = null
   where id = p_season;

  update competitions set status = 'active'
   where season_id = p_season and status = 'completed';

  delete from season_awards where season_id = p_season;
  delete from season_team_snapshots where season_id = p_season;

  update roster_memberships
     set left_on = null,
         closed_by_season_close = false
   where season_id = p_season
     and closed_by_season_close;
  get diagnostics v_restored = row_count;

  return jsonb_build_object('memberships_reopened', v_restored);
end;
$$;

comment on function public.reopen_season(uuid) is
  'Reopen a closed season in one transaction, restoring only the squad memberships the close ended. Owner only.';

revoke all on function public.reopen_season(uuid) from public, anon;
grant execute on function public.reopen_season(uuid) to authenticated;
