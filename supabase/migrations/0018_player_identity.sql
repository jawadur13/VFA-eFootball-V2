-- VFA Platform — 0018 · one player is one player
--
-- VFA re-drafts every squad from nothing each season, so a season begins with
-- several hundred player-to-club decisions and nobody can remember which of
-- those names already has a profile. Left alone, that produces duplicates —
-- two rows for one footballer, with half a career each.
--
-- The shape of the answer is in docs/player-identity.md. This migration is the
-- part the database owns:
--
--   1. A key that makes an exact duplicate impossible, however it is written.
--   2. Trigram search, so "E. Haaland" can find "Erling Haaland" — which is
--      what lets the admin screen show what exists before offering to create.
--   3. A place to tell two real footballers of the same name apart without
--      putting a club in the name the public reads.
--   4. Gameweeks on a roster membership, because a mid-season transfer that
--      records only a date cannot be shown on a site whose unit of time is the
--      Gameweek (D1).

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

/*
  `unaccent()` is STABLE, not IMMUTABLE — it reads a dictionary, which could in
  principle be changed. A generated column may only call IMMUTABLE functions,
  so this wrapper promises what we actually rely on: for a fixed dictionary the
  answer never changes. Naming the dictionary explicitly is what makes that
  promise honest.
*/
create or replace function public.immutable_unaccent(text)
returns text
language sql
immutable
strict
parallel safe
as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, $1)
$$;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------
/*
  Two real footballers do share a name — two Danilos, two Rodrigos. Putting the
  club in the name would show up in brackets on the public site, where it does
  not belong, so the difference lives here instead: admin-only, part of the key,
  and shown nowhere a visitor can see.
*/
alter table players
  add column if not exists disambiguator text;

comment on column players.disambiguator is
  'Admin-only. Tells two real players of the same name apart — a club, a country, a year. Part of the uniqueness key; never shown on the public site.';

/*
  The key. Everything but letters and digits removed, accents folded, lower
  case: `erling haaland`, `ERLING-HAALAND` and `Èrling Haaländ` all become
  `erlinghaaland`, and only one of them can exist. Folding an accent cannot
  add a letter, so `Håland` and `Haaland` remain different — which is what the
  trigram index below is for.
*/
alter table players
  add column if not exists search_key text
  generated always as (
    regexp_replace(
      lower(public.immutable_unaccent(coalesce(name, '') || coalesce(' ' || disambiguator, ''))),
      '[^a-z0-9]',
      '',
      'g'
    )
  ) stored;

create unique index if not exists players_search_key_unique on players (search_key);

-- What a key cannot catch: "E. Haaland", "Erling Braut Haaland", "Halaand".
create index if not exists players_name_trgm on players using gin (name extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- A transfer, in the unit of time this site actually has
-- ---------------------------------------------------------------------------
-- `joined_on` / `left_on` are dates, and there are no dates on this site: a
-- match belongs to a Gameweek and nothing finer. The dates stay — they order
-- two moves within one Gameweek — and these are what a page shows.
alter table roster_memberships
  add column if not exists joined_gameweek_id uuid references gameweeks (id) on delete set null,
  add column if not exists left_gameweek_id   uuid references gameweeks (id) on delete set null;

comment on column roster_memberships.joined_gameweek_id is
  'The Gameweek the player joined this club in, where one was current. Null for a squad built before the season started.';

create index if not exists roster_memberships_player on roster_memberships (player_id);

-- ---------------------------------------------------------------------------
-- Finding a player, for the screen that must show before it creates
-- ---------------------------------------------------------------------------
/*
  Exact key first, then similarity. Returning the score lets the caller decide
  what "close enough to warn about" means rather than burying a threshold in
  here, and lets the import say *why* a line was ambiguous.
*/
create or replace function public.find_players(term text, limit_to int default 20)
returns table (
  id uuid,
  name text,
  disambiguator text,
  -- Quoted: `position` is a keyword, and an unquoted one here is a syntax
  -- error rather than a column.
  "position" player_position,
  team_id uuid,
  score real
)
language sql
stable
security invoker
set search_path = public, extensions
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
    and (p.search_key like '%' || n.key || '%' or similarity(p.name, n.raw) > 0.2)
  order by score desc, p.name
  limit greatest(1, least(coalesce(limit_to, 20), 100));
$$;

grant execute on function public.find_players(text, int) to authenticated, anon;
