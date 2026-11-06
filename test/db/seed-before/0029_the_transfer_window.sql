-- Seed applied by test/db/harness.ts, in its own committed transaction, just
-- before supabase/migrations/0029_the_transfer_window.sql. Test-only.
--
-- 0029 records Season 8's transfer window from production data and raises
-- ('no Season 8', 'Season 8 is missing Gameweek 1, 9 or 10', 'no player called
-- …', 'no club called …', 'expected 11 transfers') when that data is absent.
-- Because the raise aborts the whole file, skipping it would also lose the two
-- functions it defines (played_for_at, enforce_motm). So the harness gives it
-- the smallest database it accepts instead:
--
--   * Season 8, with Gameweeks 1, 9 and 10. On an empty database 0006 creates
--     Season 9 with competitions, so 0023's "renumber 9 to 8" guard (no
--     competitions) correctly does nothing and Season 8 never appears.
--   * The clubs 0029 names as the "old club" that the earlier migrations do not
--     create on an empty database (0019 creates The Hate Central FC and Mystic
--     Spyder; its rename of spartan-shield-fc only applies to an imported row).
--   * The eleven players, all currently at NR Elite (from 0019), so each one's
--     old club differs from their current one, each with an open Season 8
--     membership at NR Elite for 0029 to close at Gameweek 10.
--
-- Written as service_role, the role the write guards exempt, exactly as the
-- data migrations themselves do.

set local role service_role;

insert into seasons (number, name, slug, status)
values (8, 'Season 08', 'season-08', 'completed');

insert into gameweeks (season_id, number, start_date, deadline, status)
select s.id, g.number, g.start_date, g.deadline, 'completed'
from seasons s
cross join (values
  (1,  date '2026-01-01', timestamptz '2026-01-07 18:00+06'),
  (9,  date '2026-03-01', timestamptz '2026-03-07 18:00+06'),
  (10, date '2026-03-08', timestamptz '2026-03-14 18:00+06')
) as g (number, start_date, deadline)
where s.number = 8;

insert into teams (name, short_name, slug)
values
  ('The Destroyers FC',      'TDFC', 'the-destroyers-fc'),
  ('Scarlet Shield XI',      'SSXI', 'scarlet-shield-xi'),
  ('Wretchedly Terrible FC', 'WTFC', 'wretchedly-terrible-fc'),
  ('Blaze Dominion FC',      'BDFC', 'blaze-dominion-fc'),
  ('Beast Era FC',           'BEA',  'beast-era-fc')
on conflict (name) do nothing;

insert into players (team_id, name, position)
select t.id, p.name, p.position::player_position
from teams t
cross join (values
  ('Declan Rice',           'MF'),
  ('Luis Suárez',           'FW'),
  ('Gianfranco Zola',       'FW'),
  ('Karl-Heinz Rummenigge', 'FW'),
  ('Johan Cruyff',          'FW'),
  ('Hristo Stoichkov',      'FW'),
  ('Cristiano Ronaldo',     'FW'),
  ('Lionel Messi',          'FW'),
  ('Kylian Mbappé',         'FW'),
  ('Michael Olise',         'MF'),
  ('Javier Zanetti',        'DF')
) as p (name, position)
where t.name = 'NR Elite';

insert into roster_memberships (season_id, team_id, player_id, name, position, jersey_no)
select s.id, p.team_id, p.id, p.name, p.position, p.jersey_no
from players p
cross join seasons s
where s.number = 8;
