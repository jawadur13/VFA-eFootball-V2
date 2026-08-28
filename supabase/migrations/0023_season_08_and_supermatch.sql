-- VFA Platform — 0023 · Season 8, and the match that settles a level tie
--
-- Two things, and both come from the same correction: Season 8 is the season
-- being played. Season 9 never existed — it was a demo to build against, and
-- what was invented for it was cleared on 28 August.
--
-- ---------------------------------------------------------------------------
-- 1 · The season is renumbered, not recreated
-- ---------------------------------------------------------------------------
-- The twelve clubs' squads were imported against the Season 09 row in August:
-- 338 `roster_memberships` pointing at its id. They are Season 8's squads, and
-- they follow the row rather than the number, so renumbering carries every one
-- of them across untouched. Deleting the season and making a new one would
-- have cascaded them away.
--
-- `number` being explicit rather than derived is what makes this an update
-- instead of a migration of every table that mentions a season.
--
-- It is at the BOTTOM of this file rather than here, and that is not tidiness.
-- `set local role service_role` lasts to the end of the transaction, and the
-- service role does not own `matches` — so every `alter table` below would be
-- refused with "must be owner of table matches". DDL first, as the owner; the
-- data write last, as the role the guards exempt.

-- ---------------------------------------------------------------------------
-- 2 · A level two-legged tie, settled by another match
-- ---------------------------------------------------------------------------
-- The engine knows two ways out of a level aggregate: away goals, and
-- penalties. Season 8's Champions League used neither. Both semi-finals
-- finished level — 6–6 and 2–2 — and each was decided by **another match**:
--
--   Mystic Spyder 1–3 Dream Fail Team   (after 6–6)
--   NR Elite      6–4 Blaze Dominion FC (after 2–2)
--
-- The winners of those two are exactly the two clubs in the Final, which is
-- the bracket confirming the reading.
--
-- It is modelled as a **real match** rather than as two numbers on the tie,
-- because that is what it was: ninety minutes, ten goals between them, and
-- players who scored in it. Recorded as a tiebreak field, those goals would
-- vanish from every total on the site — `/records` counts goals from the match
-- record itself.
alter table matches
  add column if not exists decider_match_id uuid references matches (id) on delete set null;

comment on column matches.decider_match_id is
  'The replay that settled a level two-legged tie. A real match, not a tiebreak field.';

-- A tie points at its decider, and nothing points at two.
create unique index if not exists matches_decider_unique
  on matches (decider_match_id)
  where decider_match_id is not null;

/*
  The resolve trigger, with one branch added.

  Order matters and is deliberate: **the decider is consulted before away goals
  and before penalties.** A competition may be configured for any of the three,
  and Season 8's ties were settled by a replay — so a later season turning the
  away-goals rule on must not silently rewrite who went through in Season 8.
  The recorded fact wins over the configured rule.

  Everything else in this function is unchanged from 0002.
*/
create or replace function public.trg_match_resolve()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  agg_home int; agg_away int;
  away_home int; away_away int;
  legs_scored int := 0;
  away_goals_rule boolean := false;
  decided_by uuid;
begin
  -- The winner is always derived; a hand-set value is never trusted.
  new.winner_team_id := null;

  if new.is_two_legged then
    -- Aggregate the legs from each side's perspective. `away_home` / `away_away`
    -- count the goals each side scored while playing away, for the away-goals rule.
    select
      coalesce(sum(case when l.home_team_id = new.home_team_id then l.home_score
                        when l.away_team_id = new.home_team_id then l.away_score
                        else 0 end), 0),
      coalesce(sum(case when l.home_team_id = new.away_team_id then l.home_score
                        when l.away_team_id = new.away_team_id then l.away_score
                        else 0 end), 0),
      coalesce(sum(case when l.away_team_id = new.home_team_id then l.away_score
                        else 0 end), 0),
      coalesce(sum(case when l.away_team_id = new.away_team_id then l.away_score
                        else 0 end), 0),
      count(*)
      into agg_home, agg_away, away_home, away_away, legs_scored
    from match_legs l
    where l.match_id = new.id
      and l.home_score is not null
      and l.away_score is not null;

    -- B1: the summary score of a two-legged tie is DERIVED from its legs, so the
    -- public bracket shows the aggregate and nobody has to hand-type it.
    if legs_scored > 0 then
      new.home_score := agg_home;
      new.away_score := agg_away;
    else
      new.home_score := null;
      new.away_score := null;
    end if;
  end if;

  if new.home_team_id is null or new.away_team_id is null then
    return new;  -- TBD bracket slot or a BYE row: nothing to resolve yet
  end if;

  if new.status <> 'played'
     or new.home_score is null or new.away_score is null then
    return new;
  end if;

  if new.home_score > new.away_score then
    new.winner_team_id := new.home_team_id;
    return new;
  elsif new.away_score > new.home_score then
    new.winner_team_id := new.away_team_id;
    return new;
  end if;

  -- Level. A decider that has actually been played settles it, ahead of any
  -- rule, because it is what happened rather than what was configured.
  if new.decider_match_id is not null then
    select m.winner_team_id into decided_by
    from matches m
    where m.id = new.decider_match_id
      and m.status = 'played';

    if decided_by is not null then
      new.winner_team_id := decided_by;
      return new;
    end if;
  end if;

  -- Then away goals (two-legged, if configured for the competition).
  if new.is_two_legged then
    select coalesce((c.config ->> 'away_goals')::boolean, false)
      into away_goals_rule
    from competitions c
    where c.id = new.competition_id;

    if away_goals_rule and away_home <> away_away then
      new.winner_team_id := case when away_home > away_away
                                 then new.home_team_id else new.away_team_id end;
      return new;
    end if;
  end if;

  if new.penalties
     and new.home_pens is not null and new.away_pens is not null
     and new.home_pens <> new.away_pens then
    new.winner_team_id := case when new.home_pens > new.away_pens
                               then new.home_team_id else new.away_team_id end;
  end if;

  return new;
end;
$$;

/*
  A decider being played has to reach the tie that points at it.

  Without this the tie is resolved once, when it is written, and a replay
  entered afterwards changes nothing until somebody touches the tie again —
  which is exactly the shape of bug that leaves a bracket showing the wrong
  finalist. Touching the tie re-runs `trg_match_resolve`, and the existing
  advancement trigger carries the winner forward from there.
*/
create or replace function public.trg_decider_settles_tie()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  /*
    A no-op update, on purpose. `matches` has no `updated_at` to touch, and
    setting a column to its own value still fires `before update` — which is
    all this needs: `trg_match_resolve` runs again on the tie, sees the decider
    is played, and the advancement trigger carries the winner forward.

    It terminates: this fires only on a played row, and the row it updates is
    a tie, which nothing points at as a decider.
  */
  update matches
  set decider_match_id = decider_match_id
  where decider_match_id = new.id;
  return new;
end;
$$;

drop trigger if exists matches_decider_settles on matches;
create trigger matches_decider_settles
  after insert or update of status, home_score, away_score on matches
  for each row
  when (new.status = 'played')
  execute function public.trg_decider_settles_tie();

-- ---------------------------------------------------------------------------
-- 3 · And now the season, as the role the write guards exempt
-- ---------------------------------------------------------------------------
-- Last, because `set local role` holds for the rest of the transaction and the
-- service role cannot run the DDL above.
--
-- Guarded on the season having no competitions, so this can only ever move the
-- emptied placeholder — never a season with a record in it.
set local role service_role;

update seasons
set number = 8,
    name   = 'Season 08',
    slug   = 'season-08'
where number = 9
  and not exists (select 1 from competitions c where c.season_id = seasons.id);
