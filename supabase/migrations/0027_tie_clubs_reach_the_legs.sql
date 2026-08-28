-- VFA Platform — 0027 · a tie's clubs reach its legs
--
-- 0025 made a leg an ordinary match, which fixed the counting and left one
-- thread hanging: the bracket.
--
-- A knockout tie is created before anyone knows who is in it — two TBD slots
-- wired to the round below — and `trg_match_advance` fills them in when the
-- previous round is settled. It writes to the tie. Nothing was writing to the
-- legs, so an advanced club reached the bracket and the two matches it was
-- actually going to play still said TBD, with no way to enter a score.
--
-- So the clubs flow down. Leg 1 is the tie's own way round; leg 2 swaps, which
-- is what a second leg is.
--
-- Only onto a leg with no score. A played leg is a record of something that
-- happened, and if the clubs on it disagree with the tie above it, the answer
-- is not to quietly rewrite the record.

create or replace function public.trg_tie_clubs_to_legs()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not new.is_two_legged then
    return new;
  end if;

  update matches l
  set home_team_id = case when l.leg = 1 then new.home_team_id else new.away_team_id end,
      away_team_id = case when l.leg = 1 then new.away_team_id else new.home_team_id end
  where l.tie_id = new.id
    and l.home_score is null
    and l.away_score is null;

  return new;
end;
$$;

drop trigger if exists matches_tie_clubs_to_legs on matches;
create trigger matches_tie_clubs_to_legs
  after update of home_team_id, away_team_id on matches
  for each row
  when (new.is_two_legged)
  execute function public.trg_tie_clubs_to_legs();

comment on function public.trg_tie_clubs_to_legs() is
  'Carries an advanced club from a two-legged tie down onto its unplayed legs.';
