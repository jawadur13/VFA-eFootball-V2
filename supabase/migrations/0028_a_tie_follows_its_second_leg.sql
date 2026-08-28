-- VFA Platform — 0028 · a tie's Gameweek follows its second leg
--
-- 0025 gave each leg its own Gameweek, which was the point: Quarter Final
-- Playoff Leg 1 was played in Gameweek 11 and Leg 2 in Gameweek 12, and the
-- old model could only hold one week between them.
--
-- That left the tie itself with a Gameweek nobody owns. A tie is not played;
-- it is *settled*, and it is settled the week the second leg is. So that is
-- what it holds, and it is derived rather than typed — the same reasoning as
-- the aggregate.
--
-- This matters for one button. `assignRoundToGameweek` — "Set week" on a round
-- — assigns every match in the round at once, and a knockout round now holds
-- the two legs, the tie and any supermatch together. One click would have
-- flattened Leg 1 and Leg 2 into the same week and quietly undone 0025.
-- With this in place the action can skip both legs and ties: a leg's week is
-- entered on the leg, and the tie's follows.

create or replace function public.trg_tie_follows_second_leg()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update matches t
  set gameweek_id = new.gameweek_id
  where t.id = new.tie_id
    and t.gameweek_id is distinct from new.gameweek_id;

  return new;
end;
$$;

drop trigger if exists matches_tie_follows_second_leg on matches;
create trigger matches_tie_follows_second_leg
  after insert or update of gameweek_id on matches
  for each row
  when (new.tie_id is not null and new.leg = 2)
  execute function public.trg_tie_follows_second_leg();

comment on function public.trg_tie_follows_second_leg() is
  'A tie is settled the week its second leg is played, so that is the week it holds.';

-- Season 8's ties already sit in their second leg's week — the import put them
-- there. Asserted rather than assumed, because a tie in the wrong week is
-- exactly the defect 0025 was written to end.
do $$
declare wrong int;
begin
  select count(*) into wrong
  from matches tie
  join matches leg on leg.tie_id = tie.id and leg.leg = 2
  where tie.gameweek_id is distinct from leg.gameweek_id;

  if wrong > 0 then
    raise exception '% tie(s) are not in their second leg''s Gameweek', wrong;
  end if;
end;
$$;
