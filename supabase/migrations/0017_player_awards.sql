-- VFA Platform — 0017 · player of the week, player of the tournament
--
-- Two awards, one table, because they are the same act: an admin naming a
-- player for a stretch of football. Only the stretch differs — a Gameweek for
-- one, a competition for the other — so the row carries exactly one parent and
-- a check constraint makes sure it is the right one for its kind.
--
-- Not in `season_awards`, though player of the tournament belongs beside
-- champion and runner-up on the honours board, for two reasons:
--
--   1. Closing a season deletes every `season_awards` row for it and rebuilds
--      them from the results. A hand-picked award would vanish on the first
--      re-close, and nobody would notice until the honours page was short.
--   2. That table is writable only with `season.close` — an owner. These are
--      to be picked by whoever enters results, which is a different person on
--      a different day.
--
-- `subject_name` follows the same rule the honours table has: the name as it
-- was when the award was given, so a rename never rewrites what happened.

create type player_award_kind as enum ('player_of_the_week', 'player_of_the_tournament');

create table player_awards (
  id             uuid primary key default gen_random_uuid(),
  kind           player_award_kind not null,
  -- Exactly one of these, decided by `kind` — see the constraint below.
  gameweek_id    uuid references gameweeks (id) on delete cascade,
  competition_id uuid references competitions (id) on delete cascade,
  player_id      uuid not null references players (id) on delete cascade,
  team_id        uuid references teams (id) on delete set null,
  subject_name   text not null,
  -- One optional sentence of context: "three goals and an assist against
  -- Blaze Dominion". Never required, never invented.
  note           text,
  created_at     timestamptz not null default now(),

  constraint player_awards_parent_matches_kind check (
    (kind = 'player_of_the_week'
       and gameweek_id is not null and competition_id is null)
    or (kind = 'player_of_the_tournament'
       and competition_id is not null and gameweek_id is null)
  )
);

-- One per Gameweek and one per competition. Replacing a pick is an update, or
-- a delete and a re-insert; either way there is never a second.
create unique index player_awards_one_per_gameweek
  on player_awards (gameweek_id) where gameweek_id is not null;
create unique index player_awards_one_per_competition
  on player_awards (competition_id) where competition_id is not null;

create index player_awards_player on player_awards (player_id);

-- ---------------------------------------------------------------------------
-- Who may write one
-- ---------------------------------------------------------------------------
alter table player_awards enable row level security;

create policy player_awards_public_read on player_awards for select using (true);

-- The same capability as man of the match: whoever records what happened is
-- who watched it.
create policy player_awards_write on player_awards
  for all using (public.has_capability('results.enter'))
  with check (public.has_capability('results.enter'));

-- A closed season is read-only. Each trigger no-ops when its column is null,
-- so the pair covers both kinds without either knowing about the other.
create trigger player_awards_gameweek_lock
  before insert or update or delete on player_awards
  for each row execute function public.enforce_season_lock('gameweek_id', 'gameweek');

create trigger player_awards_competition_lock
  before insert or update or delete on player_awards
  for each row execute function public.enforce_season_lock('competition_id', 'competition');

-- ---------------------------------------------------------------------------
-- The award has to make sense
-- ---------------------------------------------------------------------------
-- Man of the match refuses a player from a third club. The same idea one level
-- up: a player of the week whose club did not play that week, or a player of
-- the tournament whose club was not in it, is a mistake worth catching at the
-- point it is made rather than on the page a week later.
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
  select team_id into player_team from players where id = new.player_id;

  if player_team is null then
    raise exception 'A player with no club cannot be given an award';
  end if;

  -- Denormalised so a page can show the club without another join, and so the
  -- club is remembered even if the player later moves.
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

create trigger player_awards_guard
  before insert or update on player_awards
  for each row execute function public.enforce_player_award();
