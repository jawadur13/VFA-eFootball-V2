-- VFA Platform — 0020 · who wears the armband, and who may say so
--
-- Two things a club knows about its own squad that the database did not: who
-- the captain is, and — the part that matters day to day — that the manager
-- should be able to set a shirt number without asking an admin.
--
-- ---------------------------------------------------------------------------
-- Captaincy
-- ---------------------------------------------------------------------------
-- A rank rather than a flag, because Jawadur asked for a captain, a vice
-- captain, and a third, fourth and fifth after them. One column says all five
-- and says the order too, which a set of booleans could not.
--
-- It lives on `players` beside `team_id`, `position` and `jersey_no` — the
-- other facts that are true of a player *now* — rather than on
-- `roster_memberships`, which records a season as it was. A captain who is
-- sold stops being captain, and that is the whole of it.
alter table players
  add column if not exists captain_rank smallint
    constraint players_captain_rank_range check (captain_rank between 1 and 5);

comment on column players.captain_rank is
  '1 captain, 2 vice captain, 3–5 after them. Null for everyone else.';

-- One armband each. Two vice captains at one club is not a thing, and the
-- database is a better place to say so than a form is.
create unique index if not exists players_captain_rank_unique
  on players (team_id, captain_rank)
  where captain_rank is not null;

-- ---------------------------------------------------------------------------
-- A manager may edit their own squad's numbers and armbands
-- ---------------------------------------------------------------------------
-- Only update, and only their own club. No insert and no delete: signing and
-- releasing stay with `players.manage`, because those change who is in the
-- league rather than what they wear.
--
-- `using` and `with check` are both the manager's own club, so the update
-- cannot be used to push a player out of it — belt as well as braces, since
-- the column guard below refuses a `team_id` change anyway.
drop policy if exists players_manager_update on players;
create policy players_manager_update on players
  for update
  using (
    exists (
      select 1 from teams t
      where t.id = players.team_id
        and t.manager_id = public.current_manager_id()
    )
  )
  with check (
    exists (
      select 1 from teams t
      where t.id = players.team_id
        and t.manager_id = public.current_manager_id()
    )
  );

-- RLS is row-level and this permission is column-level, so the split is a
-- trigger — the same shape as `enforce_team_manager_columns` above it.
create or replace function public.enforce_player_manager_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_service_role()
     or public.is_internal_write()
     or public.has_capability('players.manage') then
    return new;
  end if;

  if new.name          is distinct from old.name
     or new.team_id       is distinct from old.team_id
     or new.position      is distinct from old.position
     or new.status        is distinct from old.status
     or new.photo_url     is distinct from old.photo_url
     or new.disambiguator is distinct from old.disambiguator then
    raise exception 'Managers may only edit shirt numbers and captaincy';
  end if;

  return new;
end;
$$;

create trigger players_manager_column_guard
  before update on players
  for each row execute function public.enforce_player_manager_columns();

-- ---------------------------------------------------------------------------
-- What is deliberately NOT here
-- ---------------------------------------------------------------------------
-- No unique index on (team_id, jersey_no). Two players in one squad may wear
-- the same number and it saves, by explicit instruction — the interface warns
-- and gets out of the way. A draft is a night of fast typing, and a squad
-- half-entered with two number 10s in it is a truer record than a squad
-- missing the second player because the form refused him. The clash is
-- visible on the squad screen for as long as it lasts.
