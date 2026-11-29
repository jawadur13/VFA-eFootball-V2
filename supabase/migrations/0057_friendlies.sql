-- 0057 · Friendly matches (2026-11-29).
--
-- The owner's ask: admins add friendlies between VFA clubs, any time. They never
-- count in a competition (no table, no competition top scorers, no records or
-- honours), so they live in their own tables, which no official read touches.
-- The club, player and manager pages and the head-to-head add them in on
-- purpose, with a filter (All / Official / Friendly).
--
-- Additive, except merge_players, which is the 0043 body unchanged plus the two
-- friendly lines (so merging a duplicate player moves their friendly numbers too).

set local lock_timeout = '5s';

create table friendly_matches (
  id             uuid primary key default gen_random_uuid(),
  season_id      uuid not null references seasons (id) on delete restrict,
  home_team_id   uuid not null references teams (id) on delete restrict,
  away_team_id   uuid not null references teams (id) on delete restrict,
  kickoff_at     timestamptz,
  status         match_status not null default 'scheduled',
  home_score     int,
  away_score     int,
  motm_player_id uuid references players (id) on delete set null,
  note           text check (note is null or char_length(note) <= 280),
  created_at     timestamptz not null default now(),
  constraint friendly_two_clubs check (home_team_id <> away_team_id),
  constraint friendly_status_kind check (status in ('scheduled', 'played', 'postponed')),
  constraint friendly_score_when_played check ((status = 'played') = (home_score is not null and away_score is not null)),
  constraint friendly_score_non_negative check (coalesce(home_score, 0) >= 0 and coalesce(away_score, 0) >= 0)
);
create index friendly_matches_home_idx   on friendly_matches (home_team_id);
create index friendly_matches_away_idx   on friendly_matches (away_team_id);
create index friendly_matches_season_idx on friendly_matches (season_id);
create index friendly_matches_motm_idx   on friendly_matches (motm_player_id);

create table friendly_player_stats (
  id          uuid primary key default gen_random_uuid(),
  friendly_id uuid not null references friendly_matches (id) on delete cascade,
  team_id     uuid not null references teams (id) on delete restrict,
  -- RESTRICT, as player_match_stats (D34): a player's numbers are never erased by a delete.
  player_id   uuid not null references players (id) on delete restrict,
  goals       int not null default 0,
  assists     int not null default 0,
  unique (friendly_id, player_id),
  constraint friendly_stats_non_negative check (goals >= 0 and assists >= 0)
);
create index friendly_player_stats_player_idx on friendly_player_stats (player_id);
create index friendly_player_stats_team_idx   on friendly_player_stats (team_id);

-- Both clubs must be active VFA clubs; the player of the match must be in one of
-- the two squads; the clubs cannot change under numbers already credited to them.
create or replace function public.enforce_friendly_match()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_team uuid;
begin
  if public.is_internal_write() then return new; end if;
  if tg_op = 'INSERT' or new.home_team_id is distinct from old.home_team_id or new.away_team_id is distinct from old.away_team_id then
    if exists (select 1 from teams where id in (new.home_team_id, new.away_team_id) and status <> 'active') then
      raise exception 'Both clubs must be active VFA clubs.';
    end if;
    if tg_op = 'UPDATE' and exists (
         select 1 from friendly_player_stats s
          where s.friendly_id = new.id and s.team_id not in (new.home_team_id, new.away_team_id)) then
      raise exception 'Remove the scorers of the old club before changing the clubs.';
    end if;
  end if;
  if new.motm_player_id is not null and (tg_op = 'INSERT' or new.motm_player_id is distinct from old.motm_player_id) then
    select team_id into v_team from players where id = new.motm_player_id;
    if v_team is null or v_team not in (new.home_team_id, new.away_team_id) then
      raise exception 'The player of the match must be in one of the two squads.';
    end if;
  end if;
  return new;
end $$;
create trigger friendly_matches_guard before insert or update on friendly_matches
  for each row execute function public.enforce_friendly_match();

-- A credited player played for one of the two clubs and is in that club's squad.
create or replace function public.enforce_friendly_player_stats()
returns trigger language plpgsql security definer set search_path = public as $$
declare f friendly_matches%rowtype; v_team uuid;
begin
  select * into f from friendly_matches where id = new.friendly_id;
  if f.id is null then raise exception 'Friendly not found.'; end if;
  if public.is_internal_write() then return new; end if;
  if tg_op = 'UPDATE' and new.friendly_id = old.friendly_id and new.player_id = old.player_id and new.team_id = old.team_id then
    return new;
  end if;
  if new.team_id is distinct from f.home_team_id and new.team_id is distinct from f.away_team_id then
    raise exception 'That club did not play in this friendly.';
  end if;
  select team_id into v_team from players where id = new.player_id;
  if v_team is distinct from new.team_id then
    raise exception 'Only a player in that club''s squad can be credited.';
  end if;
  return new;
end $$;
create trigger friendly_player_stats_guard before insert or update on friendly_player_stats
  for each row execute function public.enforce_friendly_player_stats();

revoke all on function public.enforce_friendly_match() from public, anon, authenticated;
revoke all on function public.enforce_friendly_player_stats() from public, anon, authenticated;

-- Spelled out rather than left to 0003's default privileges; RLS below decides who may write.
grant select on friendly_matches, friendly_player_stats to anon, authenticated;
grant insert, update, delete on friendly_matches, friendly_player_stats to authenticated;

alter table friendly_matches enable row level security;
alter table friendly_player_stats enable row level security;
create policy friendly_matches_public_read on friendly_matches for select using (true);
create policy friendly_matches_write on friendly_matches
  for all using (public.has_capability('fixtures.manage') or public.has_capability('results.enter'))
  with check (public.has_capability('fixtures.manage') or public.has_capability('results.enter'));
create policy friendly_player_stats_public_read on friendly_player_stats for select using (true);
create policy friendly_player_stats_write on friendly_player_stats
  for all using (public.has_capability('results.enter'))
  with check (public.has_capability('results.enter'));

-- One save for a result: status, score, player of the match and every goal and
-- assist together, so a result is never half written. Runs as the caller, so
-- the policies and guards above still apply to every row it touches.
create or replace function public.friendly_save_result(
  p_friendly uuid, p_status match_status, p_home int, p_away int, p_motm uuid, p_lines jsonb)
returns void language plpgsql set search_path = public as $$
declare f friendly_matches%rowtype;
begin
  if not public.has_capability('results.enter') then
    raise exception 'Permission denied: entering a result needs the results.enter capability';
  end if;
  if p_status not in ('scheduled', 'played', 'postponed') then
    raise exception 'Choose scheduled, played or postponed.';
  end if;
  update friendly_matches
     set status = p_status,
         home_score = case when p_status = 'played' then p_home end,
         away_score = case when p_status = 'played' then p_away end,
         motm_player_id = case when p_status = 'played' then p_motm end
   where id = p_friendly
  returning * into f;
  if f.id is null then raise exception 'Friendly not found.'; end if;

  delete from friendly_player_stats where friendly_id = p_friendly;
  if p_status = 'played' then
    insert into friendly_player_stats (friendly_id, team_id, player_id, goals, assists)
    select p_friendly, (l->>'team_id')::uuid, (l->>'player_id')::uuid,
           coalesce((l->>'goals')::int, 0), coalesce((l->>'assists')::int, 0)
      from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) l
     where coalesce((l->>'goals')::int, 0) > 0 or coalesce((l->>'assists')::int, 0) > 0;
    if exists (
      select 1 from friendly_player_stats s
       where s.friendly_id = p_friendly
       group by s.team_id
      having sum(s.goals) > case when s.team_id = f.home_team_id then f.home_score else f.away_score end) then
      raise exception 'More goals are credited to a club than it scored.';
    end if;
  end if;
end $$;
revoke all on function public.friendly_save_result(uuid, match_status, int, int, uuid, jsonb) from public, anon;
grant execute on function public.friendly_save_result(uuid, match_status, int, int, uuid, jsonb) to authenticated;

-- merge_players: the 0043 body, plus the friendly lines marked below.
create or replace function public.merge_players(p_keep uuid, p_merge uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_keep    players%rowtype;
  v_merge   players%rowtype;
  v_combined int;
  v_iw      text;
begin
  if not public.has_capability('players.manage') then
    raise exception 'Permission denied: merging players needs the players.manage capability';
  end if;

  if p_keep is null or p_merge is null then
    raise exception 'Choose both players.';
  end if;
  if p_keep = p_merge then
    raise exception 'That is the same player twice.';
  end if;

  select * into v_keep  from players where id = p_keep  for update;
  select * into v_merge from players where id = p_merge for update;
  if v_keep.id is null or v_merge.id is null then
    raise exception 'Player not found.';
  end if;

  v_iw := current_setting('vfa.internal_write', true);
  perform set_config('vfa.internal_write', 'on', true);

  -- Match stats: where both players appear in one match, add the numbers onto
  -- the keeper's row and drop the duplicate (same rule as src/lib/merge-stats.ts).
  update player_match_stats k
     set goals   = k.goals   + m.goals,
         assists = k.assists + m.assists
    from player_match_stats m
   where k.player_id = p_keep
     and m.player_id = p_merge
     and k.match_id  = m.match_id;
  get diagnostics v_combined = row_count;

  delete from player_match_stats m
   using player_match_stats k
   where m.player_id = p_merge
     and k.player_id = p_keep
     and k.match_id  = m.match_id;

  update player_match_stats set player_id = p_keep where player_id = p_merge;

  -- Friendlies (0057): the same rule, on their own table.
  update friendly_player_stats k
     set goals   = k.goals   + m.goals,
         assists = k.assists + m.assists
    from friendly_player_stats m
   where k.player_id = p_keep and m.player_id = p_merge and k.friendly_id = m.friendly_id;
  delete from friendly_player_stats m
   using friendly_player_stats k
   where m.player_id = p_merge and k.player_id = p_keep and k.friendly_id = m.friendly_id;
  update friendly_player_stats set player_id = p_keep where player_id = p_merge;
  update friendly_matches      set motm_player_id = p_keep where motm_player_id = p_merge;

  -- An open membership is unique per (season, team, player): drop the
  -- duplicate the keeper already holds before moving the rest.
  delete from roster_memberships m
   where m.player_id = p_merge
     and m.left_on is null
     and exists (
       select 1 from roster_memberships k
        where k.player_id = p_keep
          and k.left_on is null
          and k.season_id = m.season_id
          and k.team_id   = m.team_id);
  update roster_memberships set player_id = p_keep where player_id = p_merge;

  update player_awards set player_id = p_keep where player_id = p_merge;
  update matches       set motm_player_id = p_keep where motm_player_id = p_merge;

  -- season_awards_unique is (season, competition, kind, subject): where the
  -- keeper already holds the same honour, the duplicate goes.
  delete from season_awards m
   where m.player_id = p_merge
     and exists (
       select 1 from season_awards k
        where k.player_id = p_keep
          and k.season_id = m.season_id
          and k.kind      = m.kind
          and k.competition_id is not distinct from m.competition_id);
  update season_awards set player_id = p_keep where player_id = p_merge;

  delete from players where id = p_merge;

  insert into audit_log (actor_id, actor_name, action, entity, entity_id, before, after)
  select auth.uid(),
         coalesce((select display_name from profiles where id = auth.uid()), 'unknown'),
         'player.merge', 'players', p_keep::text,
         jsonb_build_object('merged_player', v_merge.name, 'merged_id', p_merge),
         jsonb_build_object('kept', v_keep.name, 'combined_match_rows', v_combined);

  perform set_config('vfa.internal_write', coalesce(v_iw, 'off'), true);
end;
$$;
