-- VFA Platform — 0035 · a played next round is final (audit DOM-2)
--
-- `trg_match_advance` carries a knockout winner into the next round, and
-- retracts it when the result changes. It did that whatever the next round's
-- state was. So correcting a quarter-final after the semi-final had been
-- played took the old winner out of the played semi and put the new one in:
-- the semi still read 2–1, now between two clubs who never met.
--
-- A played (or live) match is a record of something that happened. Changing
-- the result that fed it is refused, with the way out in the message: revert
-- the later result first, then change this one.
--
-- When the next round is a two-legged tie, the tie row itself stays
-- `scheduled` until an admin settles it after both legs, so a played or live
-- LEG of it counts the same. Otherwise moving the tie's club would leave leg 1
-- between the old clubs and leg 2 against the new one, and the aggregate would
-- drop leg 1.
--
-- Precisely when: only when this write would actually change a club in a
-- played or live next match. So
--
--   * re-saving a result whose winner did not change still succeeds;
--   * wiring a played match to a played next round that already holds its
--     winner (Season 8's shape: the club was placed by hand) still succeeds;
--   * a re-save never writes into a played next match, even if an admin has
--     overridden that slot by hand.
--
-- Function body copied from its latest definition (0002_engine.sql); only the
-- guard and the `status` filter on the advance write are new. No rows are
-- touched by this migration.

create or replace function public.trg_match_advance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  changed boolean := true;
begin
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
  'Carries a knockout winner into the next round and retracts it on a change; refuses to change a club in a played or live next match.';
