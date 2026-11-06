-- 0037: merge two players as one transaction (audit DATA-4).
--
-- The admin merge used to be about nine separate requests. It failed partway
-- for any player with stats in a completed season, because the closed-season
-- lock rejected some of those writes, leaving the two players half merged.
-- Now it is one function: it completes or nothing changes.
--
-- Security definer so it can write through the closed-season lock, but gated
-- on `players.manage` as its first act. The internal-write flag is set with
-- is_local = true, so it ends with the transaction.

-- Two triggers judge a player against the club they are at NOW, which is wrong
-- for a merge: it repoints history and must not rewrite it. Both honour the
-- internal-write flag, which only merge_players sets for these tables. NOTE:
-- unit U9 will later redefine both functions and must keep this bypass.

create or replace function public.enforce_player_award()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  player_team uuid;
  involved boolean;
begin
  if public.is_internal_write() then
    return new;
  end if;

  select team_id into player_team from players where id = new.player_id;

  if player_team is null then
    raise exception 'A player with no club cannot be given an award';
  end if;

  new.team_id := player_team;

  if new.kind = 'player_of_the_week' then
    select exists (
      select 1 from matches m
      where m.gameweek_id = new.gameweek_id
        and m.status = 'played'
        and player_team in (m.home_team_id, m.away_team_id)
    ) into involved;

    if not involved then
      raise exception 'That club has no played match in this Gameweek';
    end if;
  else
    select exists (
      select 1 from competition_teams ct
      where ct.competition_id = new.competition_id
        and ct.team_id = player_team
    ) into involved;

    if not involved then
      raise exception 'That club is not in this competition';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.enforce_motm()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  motm_team uuid;
begin
  if public.is_internal_write() then
    return new;
  end if;

  if new.status is distinct from 'played' then
    new.motm_player_id := null;
    return new;
  end if;

  if new.motm_player_id is null then
    return new;
  end if;

  select team_id into motm_team from players where id = new.motm_player_id;

  if motm_team is not null
     and motm_team in (new.home_team_id, new.away_team_id) then
    return new;
  end if;

  if public.played_for_at(new.motm_player_id, new.home_team_id, new.id)
     or public.played_for_at(new.motm_player_id, new.away_team_id, new.id) then
    return new;
  end if;

  raise exception 'Man of the match must play for one of the two clubs';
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
end;
$$;

revoke all on function public.merge_players(uuid, uuid) from public, anon;
grant execute on function public.merge_players(uuid, uuid) to authenticated;
