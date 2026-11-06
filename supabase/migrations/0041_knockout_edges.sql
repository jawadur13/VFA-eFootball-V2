-- VFA Platform — 0041 · knockout edges (audit DOM-6, DOM-7, DOM-8)
--
-- 1. A BYE never advanced. `trg_match_resolve` only named a winner for a
--    played match, so a club given a bye sat in its row and the next round
--    waited for it forever. Now a `bye` row with exactly one club names that
--    club the winner, and the advancement trigger carries it on.
--    (Copied from its latest definition, 0036_tie_needs_both_legs.sql; the
--    marked `bye` branch is the only change.)
--
-- 2. A played single knockout match saved level, with no shootout that
--    settles it and no decider, has no winner: the bracket stalled without a
--    word. `matches_knockout_level_guard` refuses that write. It deliberately
--    leaves alone:
--      * a tie row — its winner comes from the aggregate, away goals or its
--        decider (Season 8 settled level ties with a separate decider match);
--      * a leg — legs may be drawn;
--      * a decider / supermatch with a shootout that has a winner — it is an
--        ordinary single match, and passes like one;
--      * any existing row on an update that does not touch the result (status,
--        scores, penalties, the shootout score or its recorded winner). Rows
--        already in the database are never re-judged until the result itself
--        is edited.
--    `penalties` ticked counts as a shootout unless its recorded score is
--    itself level with no winner named: the winner alone (0013) may follow in
--    a second save, as the column-guard tests (0040) do. Half-entered and
--    level shootout scores are refused in the admin form (saveResult).
--
-- 3. Deleting a feeder never took back the club it had advanced. The advance
--    trigger now also fires on DELETE and clears the slot it filled — only
--    while the slot still holds that club, and never out of a played or live
--    next match (the delete itself is not refused for that). (Copied from its
--    latest definition, 0035_played_rounds_are_final.sql; the marked DELETE
--    branch is new, and the trigger is recreated to fire on delete.)
--
-- No rows are touched by this migration.

-- ---------------------------------------------------------------------------
-- 1 · A BYE advances
-- ---------------------------------------------------------------------------
create or replace function public.trg_match_resolve()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  agg_home int; agg_away int;
  away_home int; away_away int;
  legs_played int := 0;
  away_goals_rule boolean := false;
  decided_by uuid;
begin
  new.winner_team_id := null;

  -- 0041: a BYE advances its one club. With both clubs (or neither) set there
  -- is nobody to name, and the row is left without a winner as before.
  if new.status = 'bye' then
    if (new.home_team_id is null) <> (new.away_team_id is null) then
      new.winner_team_id := coalesce(new.home_team_id, new.away_team_id);
    end if;
    return new;
  end if;

  if new.is_two_legged then
    -- Each side's total across the legs, and separately the goals each scored
    -- while away, for the away-goals rule.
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
      into agg_home, agg_away, away_home, away_away, legs_played
    from matches l
    where l.tie_id = new.id
      -- 0036: only played legs count. A live leg's running score is not a
      -- result, and a scheduled leg with a score typed in early is not either.
      and l.status = 'played'
      and l.home_score is not null
      and l.away_score is not null;

    if legs_played > 0 then
      new.home_score := agg_home;
      new.away_score := agg_away;
    else
      new.home_score := null;
      new.away_score := null;
    end if;

    -- 0036: a tie is settled by two played legs, not one. The aggregate so far
    -- is shown; the winner, the decider and the rules all wait for leg 2.
    if legs_played < 2 then
      return new;
    end if;
  end if;

  if new.home_team_id is null or new.away_team_id is null then
    return new;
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

  -- Level. A decider that was played settles it ahead of any rule (0023).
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
    return new;
  end if;

  -- 0013: a shootout whose score was never recorded.
  if new.penalties and new.penalty_winner_team_id is not null then
    new.winner_team_id := new.penalty_winner_team_id;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2 · A played knockout match is not left level with nobody through
-- ---------------------------------------------------------------------------
create or replace function public.trg_match_knockout_level_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stage_type stage_type;
begin
  -- Only a write that touches the result is judged.
  if tg_op = 'UPDATE'
     and new.status                 is not distinct from old.status
     and new.home_score             is not distinct from old.home_score
     and new.away_score             is not distinct from old.away_score
     and new.penalties              is not distinct from old.penalties
     and new.home_pens              is not distinct from old.home_pens
     and new.away_pens              is not distinct from old.away_pens
     and new.penalty_winner_team_id is not distinct from old.penalty_winner_team_id then
    return new;
  end if;

  if new.status <> 'played'
     or new.is_two_legged          -- a tie: aggregate, away goals or decider
     or new.tie_id is not null     -- a leg: may be drawn
     or new.decider_match_id is not null
     or new.home_score is null or new.away_score is null
     or new.home_score <> new.away_score then
    return new;
  end if;

  -- A shootout settles it: by its score, or by its winner alone (0013), which
  -- may be entered in a second save after `penalties` is ticked. What is
  -- refused is a shootout whose recorded score is itself level — nothing can
  -- settle that without editing the result again.
  if new.penalties
     and (new.home_pens is null or new.away_pens is null
          or new.home_pens <> new.away_pens
          or new.penalty_winner_team_id is not null) then
    return new;
  end if;

  select s.type into v_stage_type from stages s where s.id = new.stage_id;
  if v_stage_type is distinct from 'knockout' then
    return new;
  end if;

  raise exception 'A knockout match cannot end level. Record the penalty shootout.';
end;
$$;

comment on function public.trg_match_knockout_level_guard() is
  'Refuses a played single knockout match saved level with no shootout (or a level one) and no decider. Ties, legs and updates that do not touch the result are not judged.';

drop trigger if exists matches_knockout_level_guard on matches;
create trigger matches_knockout_level_guard
  before insert or update on matches
  for each row execute function public.trg_match_knockout_level_guard();

-- ---------------------------------------------------------------------------
-- 3 · Deleting a feeder takes back the club it advanced
-- ---------------------------------------------------------------------------
create or replace function public.trg_match_advance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  changed boolean := true;
begin
  -- 0041: a deleted feeder takes back the club it advanced — only while the
  -- slot still holds that club (a hand-set override is kept), and never out of
  -- a played or live next match (or a tie with a played or live leg): that is
  -- a record of a game that happened. The delete itself is not refused.
  if tg_op = 'DELETE' then
    if old.winner_team_id is not null
       and old.next_match_id is not null
       and old.next_slot is not null then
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
      perform set_config('vfa.internal_write', 'off', true);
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
    perform set_config('vfa.internal_write', 'on', true);
    if old.next_slot = 'home' then
      update matches set home_team_id = null
        where id = old.next_match_id and home_team_id = old.winner_team_id;
    else
      update matches set away_team_id = null
        where id = old.next_match_id and away_team_id = old.winner_team_id;
    end if;
    perform set_config('vfa.internal_write', 'off', true);
  end if;

  if new.winner_team_id is not null
     and new.next_match_id is not null
     and new.next_slot is not null then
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
    perform set_config('vfa.internal_write', 'off', true);
  end if;

  return new;
end;
$$;

comment on function public.trg_match_advance() is
  'Carries a knockout winner into the next round and retracts it on a change or a delete; refuses to change a club in a played or live next match.';

drop trigger if exists matches_advance on matches;
create trigger matches_advance
  after insert or update or delete on matches
  for each row execute function public.trg_match_advance();
