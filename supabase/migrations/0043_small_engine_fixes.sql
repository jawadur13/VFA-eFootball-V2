-- Small engine fixes (plan Task 2.10, U13).
--
--   1 · vfa.internal_write is saved and restored, not forced to 'off'. The
--       flag is transaction-local and nests: advance sets it, the update it
--       makes fires recompute -> rank, and rank used to switch it off under
--       advance's feet. Each function now puts back whatever it found.
--   2 · Indexes on the foreign keys the site filters by.
--   3 · find_players can use a trigram index, with the same result set.
--   4 · create_knockout_tie: a tie and its legs in one transaction.
--   5 · news_authors: an author's name, readable by an anonymous visitor.

-- ---------------------------------------------------------------------------
-- 1 · internal_write is restored
-- ---------------------------------------------------------------------------
-- Copied from 0041 (trg_match_advance), 0039 (rank_stage_standings) and 0037
-- (merge_players); the only change is the save/restore around the flag. The
-- 0037 bypasses in enforce_player_award / enforce_motm are untouched.

create or replace function public.trg_match_advance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  changed boolean := true;
  v_iw    text;
begin
  -- 0041: a deleted feeder takes back the club it advanced — only while the
  -- slot still holds that club (a hand-set override is kept), and never out of
  -- a played or live next match (or a tie with a played or live leg): that is
  -- a record of a game that happened. The delete itself is not refused.
  if tg_op = 'DELETE' then
    if old.winner_team_id is not null
       and old.next_match_id is not null
       and old.next_slot is not null then
      v_iw := current_setting('vfa.internal_write', true);
      perform set_config('vfa.internal_write', 'on', true);
      if old.next_slot = 'home' then
        update matches set home_team_id = null
          where id = old.next_match_id
            and home_team_id = old.winner_team_id
            and status not in ('played', 'live')
            and not exists (select 1 from matches l
                            where l.tie_id = old.next_match_id
                              and l.status in ('played', 'live'));
      else
        update matches set away_team_id = null
          where id = old.next_match_id
            and away_team_id = old.winner_team_id
            and status not in ('played', 'live')
            and not exists (select 1 from matches l
                            where l.tie_id = old.next_match_id
                              and l.status in ('played', 'live'));
      end if;
      perform set_config('vfa.internal_write', coalesce(v_iw, 'off'), true);
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    changed := new.winner_team_id is distinct from old.winner_team_id
            or new.next_match_id  is distinct from old.next_match_id
            or new.next_slot      is distinct from old.next_slot;
  end if;

  if changed then
    -- Retract would take the old winner out of a played next match.
    if tg_op = 'UPDATE'
       and old.winner_team_id is not null
       and old.next_match_id is not null
       and old.next_slot is not null
       and exists (
         select 1 from matches m
         where m.id = old.next_match_id
           and (m.status in ('played', 'live')
                or exists (select 1 from matches l
                           where l.tie_id = m.id and l.status in ('played', 'live')))
           and case when old.next_slot = 'home' then m.home_team_id
                    else m.away_team_id end = old.winner_team_id) then
      raise exception 'The next round has already been played. Revert that result first, then change this one.';
    end if;

    -- Advance would put a different club into a played next match.
    if new.winner_team_id is not null
       and new.next_match_id is not null
       and new.next_slot is not null
       and exists (
         select 1 from matches m
         where m.id = new.next_match_id
           and (m.status in ('played', 'live')
                or exists (select 1 from matches l
                           where l.tie_id = m.id and l.status in ('played', 'live')))
           and (case when new.next_slot = 'home' then m.home_team_id
                     else m.away_team_id end) is distinct from new.winner_team_id) then
      raise exception 'The next round has already been played. Revert that result first, then change this one.';
    end if;
  end if;

  if tg_op = 'UPDATE'
     and old.winner_team_id is not null
     and old.next_match_id is not null
     and old.next_slot is not null
     and (new.winner_team_id is distinct from old.winner_team_id
          or new.next_match_id is distinct from old.next_match_id
          or new.next_slot   is distinct from old.next_slot) then
    -- Only clear the slot if it still holds the team we put there, so a manual
    -- override downstream is never wiped.
    v_iw := current_setting('vfa.internal_write', true);
    perform set_config('vfa.internal_write', 'on', true);
    if old.next_slot = 'home' then
      update matches set home_team_id = null
        where id = old.next_match_id and home_team_id = old.winner_team_id;
    else
      update matches set away_team_id = null
        where id = old.next_match_id and away_team_id = old.winner_team_id;
    end if;
    perform set_config('vfa.internal_write', coalesce(v_iw, 'off'), true);
  end if;

  if new.winner_team_id is not null
     and new.next_match_id is not null
     and new.next_slot is not null then
    v_iw := current_setting('vfa.internal_write', true);
    perform set_config('vfa.internal_write', 'on', true);
    -- Never into a played or live match (or a tie with a played or live
    -- leg). A changed winner was refused above;
    -- this keeps an unchanged re-save from overwriting a hand-set slot.
    if new.next_slot = 'home' then
      update matches set home_team_id = new.winner_team_id
        where id = new.next_match_id
          and status not in ('played', 'live')
          and not exists (select 1 from matches l
                          where l.tie_id = new.next_match_id
                            and l.status in ('played', 'live'))
          and home_team_id is distinct from new.winner_team_id;
    else
      update matches set away_team_id = new.winner_team_id
        where id = new.next_match_id
          and status not in ('played', 'live')
          and not exists (select 1 from matches l
                          where l.tie_id = new.next_match_id
                            and l.status in ('played', 'live'))
          and away_team_id is distinct from new.winner_team_id;
    end if;
    perform set_config('vfa.internal_write', coalesce(v_iw, 'off'), true);
  end if;

  return new;
end;
$$;

create or replace function public.rank_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_iw text;
begin
  perform pg_advisory_xact_lock(hashtext(p_stage_id::text));

  drop table if exists _vfa_rank;

  create temp table _vfa_rank as
  select standing_id as id, team_id, group_id, total_points, goal_diff, goals_for, h2h_pts
  from public.stage_level_rows(p_stage_id);

  -- D20: an override only means something while its clubs are still exactly
  -- level. Once a result — or an adjustment — separates them, discard it.
  perform set_config('vfa.pruning_overrides', 'on', true);
  v_iw := current_setting('vfa.internal_write', true);
  perform set_config('vfa.internal_write', 'on', true);

  delete from standings_overrides o
  where o.stage_id = p_stage_id
    and not exists (
      select 1
      from _vfa_rank mine
      join _vfa_rank peer
        on peer.group_id is not distinct from mine.group_id
       and peer.team_id <> mine.team_id
       and peer.total_points = mine.total_points
       and peer.goal_diff = mine.goal_diff
       and peer.goals_for = mine.goals_for
       and peer.h2h_pts   = mine.h2h_pts
      where mine.team_id = o.team_id
        and mine.group_id is not distinct from o.group_id
    );

  perform set_config('vfa.pruning_overrides', 'off', true);
  perform set_config('vfa.internal_write', coalesce(v_iw, 'off'), true);

  -- total points → GD → GF → head-to-head → admin decision → club name.
  with ranked as (
    select r.id,
           row_number() over (
             partition by r.group_id
             order by r.total_points desc,
                      r.goal_diff desc,
                      r.goals_for desc,
                      r.h2h_pts desc,
                      coalesce(o.position, 2147483647),
                      t.name
           ) as rnk
    from _vfa_rank r
    join teams t on t.id = r.team_id
    left join standings_overrides o
      on o.stage_id = p_stage_id
     and o.team_id = r.team_id
     and o.group_id is not distinct from r.group_id
  )
  update standings s
     set rank = ranked.rnk
    from ranked
   where s.id = ranked.id;

  drop table if exists _vfa_rank;
end;
$$;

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

-- ---------------------------------------------------------------------------
-- 2 · Foreign-key indexes
-- ---------------------------------------------------------------------------
create index if not exists matches_home_team_idx       on matches (home_team_id);
create index if not exists matches_away_team_idx       on matches (away_team_id);
create index if not exists matches_motm_player_idx     on matches (motm_player_id) where motm_player_id is not null;
create index if not exists matches_winner_team_idx     on matches (winner_team_id) where winner_team_id is not null;
create index if not exists player_match_stats_team_idx on player_match_stats (team_id);
create index if not exists competition_teams_team_idx  on competition_teams (team_id);
create index if not exists standings_team_idx          on standings (team_id);

-- ---------------------------------------------------------------------------
-- 3 · find_players and the trigram index
-- ---------------------------------------------------------------------------
-- Copied from 0018. `search_key like '%k%'` can be answered by a trigram index
-- and so can `name % raw`, but `similarity(...) > 0.2` cannot, so the OR forced
-- a scan of every player. The function now pins pg_trgm's threshold to 0.2
-- (what `%` tests, with >=) and keeps the exact `> 0.2` as a recheck, so the
-- rows, their scores and their order are exactly what they were. The name index
-- (players_name_trgm) already exists; this adds the one for search_key.
create index if not exists players_search_key_trgm
  on players using gin (search_key extensions.gin_trgm_ops);

create or replace function public.find_players(term text, limit_to int default 20)
returns table (
  id uuid,
  name text,
  disambiguator text,
  "position" player_position,
  team_id uuid,
  score real
)
language sql
stable
security invoker
set search_path = public, extensions
set pg_trgm.similarity_threshold = 0.2
as $$
  with needle as (
    select regexp_replace(lower(public.immutable_unaccent(coalesce(term, ''))), '[^a-z0-9]', '', 'g') as key,
           coalesce(term, '') as raw
  )
  select p.id,
         p.name,
         p.disambiguator,
         p.position as "position",
         p.team_id,
         case
           when n.key = '' then 0::real
           when p.search_key = n.key then 1::real
           when p.search_key like n.key || '%' then 0.9::real
           else similarity(p.name, n.raw)
         end as score
  from players p, needle n
  where n.key <> ''
    and (p.search_key like '%' || n.key || '%'
         or (p.name % n.raw and similarity(p.name, n.raw) > 0.2))
  order by score desc, p.name
  limit greatest(1, least(coalesce(limit_to, 20), 100));
$$;

-- ---------------------------------------------------------------------------
-- 4 · A tie and its legs in one transaction
-- ---------------------------------------------------------------------------
-- The action used to insert the tie, then the legs, and report "the tie was
-- created, but its legs were not" if the second insert failed. One function is
-- one transaction: both happen or neither does. SECURITY INVOKER, so the
-- matches guard (fixtures.manage) and RLS apply to the caller exactly as they
-- did for the direct inserts.
create or replace function public.create_knockout_tie(
  p_competition uuid,
  p_stage uuid,
  p_home uuid,
  p_away uuid,
  p_bracket_slot text,
  p_two_legged boolean
) returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_tie uuid;
begin
  if p_home is not null and p_home = p_away then
    raise exception 'Home and away teams must differ.';
  end if;

  insert into matches (competition_id, stage_id, home_team_id, away_team_id,
                       bracket_slot, is_two_legged, status)
  values (p_competition, p_stage, p_home, p_away,
          p_bracket_slot, coalesce(p_two_legged, false), 'scheduled')
  returning id into v_tie;

  if coalesce(p_two_legged, false) then
    insert into matches (competition_id, stage_id, home_team_id, away_team_id,
                         tie_id, leg, status)
    values (p_competition, p_stage, p_home, p_away, v_tie, 1, 'scheduled'),
           -- The venues swap in the second leg.
           (p_competition, p_stage, p_away, p_home, v_tie, 2, 'scheduled');
  end if;

  return v_tie;
end;
$$;

revoke all on function public.create_knockout_tie(uuid, uuid, uuid, uuid, text, boolean) from public, anon;
grant execute on function public.create_knockout_tie(uuid, uuid, uuid, uuid, text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 5 · An article's author, for anonymous readers
-- ---------------------------------------------------------------------------
-- `profiles` is hidden from anon by RLS, so getArticle's embedded
-- profiles(display_name) was always null on the public site. This exposes the
-- one column the byline needs, for published articles only. Owner-run (the
-- default for a view), so it reads profiles past RLS but shows nothing else.
create or replace view public.news_authors as
  select n.id as news_id, n.slug, p.display_name
    from public.news n
    join public.profiles p on p.id = n.author_id
   where n.status = 'published';

revoke all on public.news_authors from public, anon, authenticated;
grant select on public.news_authors to anon, authenticated;
