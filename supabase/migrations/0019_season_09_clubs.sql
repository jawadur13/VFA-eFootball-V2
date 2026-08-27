-- VFA Platform — 0019 · the twelve clubs of Season 9
--
-- Read off the old site's Season 8 page (vfa-efootball.pro.bd/teams/) and
-- reconciled against our 24 imported clubs in docs/season-09-clubs.md. Four
-- already matched exactly, two matched under a different spelling, five did
-- not exist, and one had been renamed.
--
-- Two renames and five new clubs. Nothing is deleted and nothing is retired:
-- VAR Team played S05–S07, is not in Season 8, and stays `active` until
-- Jawadur says otherwise.
--
-- Same shape as 0014: `set local role service_role` to get past
-- `teams_manager_column_guard`, matched on `slug` because that is the stable
-- identifier, and `is distinct from` so a re-run touches nothing.
set local role service_role;

-- ---------------------------------------------------------------------------
-- Two renames
-- ---------------------------------------------------------------------------
--
-- Both keep their `id`, so every match, every table position and every squad
-- they have ever had comes with them. That is the whole point of renaming
-- rather than adding: a new row would split four seasons of history in two.
--
-- The slug moves with the name because `updateTeam` re-slugifies on every
-- rename (src/app/admin/teams/actions.ts) and leaving the two out of step here
-- would mean the next edit through the admin panel silently corrects it.
--
--   Beast Era        → Beast Era FC       the old site's spelling; BEA stands
--   Spartan Shield FC → Scarlet Shield XI  confirmed by Jawadur as one club
--                                          renamed, not two clubs; SSFC → SSXI
--
-- Consequence, recorded here so it is not a surprise later: the archive now
-- reads "Scarlet Shield XI" for Seasons 04–07 as well. `season_team_snapshots`
-- exists to hold a club's name as it was at a season's close, but the imported
-- seasons never went through a close, so it is empty — and no page reads it
-- yet in any case.
update teams as t
set name       = v.name,
    short_name = v.short_name,
    slug       = v.slug
from (
  values
    ('beast-era',         'Beast Era FC',      'BEA',  'beast-era-fc'),
    ('spartan-shield-fc', 'Scarlet Shield XI', 'SSXI', 'scarlet-shield-xi')
) as v (was, name, short_name, slug)
where t.slug = v.was
  and (t.name, t.short_name) is distinct from (v.name, v.short_name);

-- ---------------------------------------------------------------------------
-- Five new clubs
-- ---------------------------------------------------------------------------
--
-- Clubs only. They are joined to no competition: Season 09 is still the demo
-- season with eight placeholder clubs in it, and putting real clubs inside a
-- fake league would make the demo data harder to clear rather than easier.
--
-- Short names from docs/season-09-clubs.md — HCFC chosen by Jawadur, the rest
-- as proposed. `on conflict do nothing` on the unique name, so a re-run is a
-- no-op rather than a failure.
insert into teams (name, short_name, slug)
values
  ('The Hate Central FC', 'HCFC', 'the-hate-central-fc'),
  ('Dream Fail Team',     'DFT',  'dream-fail-team'),
  ('Invincible Gunners',  'ING',  'invincible-gunners'),
  ('Mystic Spyder',       'MYS',  'mystic-spyder'),
  ('NR Elite',            'NRE',  'nr-elite')
on conflict (name) do nothing;

-- Managers and crests are not here. A manager is an `auth.users` row, which no
-- migration can create, and a crest is a file in Storage — both are done by
-- scripts/season-09-managers.mjs and scripts/season-09-crests.mjs.
