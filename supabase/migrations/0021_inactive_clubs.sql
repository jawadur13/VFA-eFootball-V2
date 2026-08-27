-- VFA Platform — 0021 · the clubs that no longer play
--
-- Seventeen clubs, all of them real, none of them in Season 8. They keep every
-- match, every table position and every honour they ever won — `status` is the
-- only column that moves, and the archive does not read it.
--
-- What it changes: they stop being offered when a new season is built, and
-- they carry an "Inactive" badge on the club list and their own page. That is
-- the whole of it. Nothing is deleted; clubs never are (D30).
--
-- Kept active: the twelve clubs of Season 8, and Season 09's eight demo clubs
-- until the demo data is cleared.
--
-- Reversible from `/admin/teams` in one click, which is the point — the word
-- is "inactive" rather than "retired" precisely because a club can come back.
-- VAR Team is the case to watch: three straight seasons, then absent from
-- Season 8, and it was left active on 27 August while Jawadur decided. This is
-- that decision.
--
-- Same shape as 0014 and 0019: `set local role service_role` to get past
-- `teams_manager_column_guard`, matched on `slug` because that is the stable
-- identifier, and `is distinct from` so a re-run touches nothing.
set local role service_role;

update teams as t
set status = 'retired'
from (
  values
    ('apex-aces'),             -- last played Season 05
    ('athletico-madrid'),      -- Season 05
    ('chaos-fc'),              -- Season 06
    ('chatgaiya-fc'),          -- Season 04
    ('dragonstone-fc'),        -- Season 06
    ('dynasty-3176'),          -- Season 06
    ('fc-narsingdi-blasters'), -- Season 05
    ('ginger-fc'),             -- Season 03
    ('lieutenant-fc'),         -- Season 06
    ('lords-fc'),              -- Season 05
    ('matriskx-fc'),           -- Season 01
    ('playmaker-fc'),          -- Season 03
    ('reybon-xi'),             -- Season 06
    ('tatakae-fc'),            -- Season 06
    ('urban-warriors'),        -- Season 05
    ('vampire-fc'),            -- Season 06
    ('var-team')               -- Season 07, and not in Season 8
) as v (slug)
where t.slug = v.slug
  and t.status is distinct from 'retired';

-- The stored value is still `retired`, shared with players and managers by the
-- `entity_status` enum. Only the screens say "inactive", and only for clubs:
-- people retire, a club stops competing and may start again. See
-- docs/02-roles-permissions.md §4.
