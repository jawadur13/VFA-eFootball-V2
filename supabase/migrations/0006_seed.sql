-- VFA Platform — 0006 · seed the first season
--
-- VFA is on Season 09 (D38), so the platform starts there. Seasons 1–8 can be
-- back-filled later (D46) — season numbers are explicit, never "previous + 1".
--
-- The four competitions always exist; a season may simply run fewer of them (D50).
-- Admins configure them, they are never created by hand.

insert into seasons (number, name, slug, status, started_on)
values (9, 'Season 09', 'season-09', 'active', current_date)
on conflict (number) do nothing;

insert into competitions (season_id, code, name, slug, format, status, config)
select s.id, v.code::competition_code, v.name, v.slug,
       v.format::competition_format, 'draft', v.config::jsonb
from seasons s
cross join (values
  ('VPL', 'VFA Premier League',   'vfa-premier-league',   'round_robin',
   '{"away_goals": false, "two_legged_ko": false}'),
  ('VCL', 'VFA Champions League', 'vfa-champions-league', 'swiss_ko',
   '{"away_goals": false, "two_legged_ko": true}'),
  ('VCC', 'VFA Crown Cup',        'vfa-crown-cup',        'knockout',
   '{"away_goals": false, "two_legged_ko": false}'),
  ('VSS', 'VFA Super Shield',     'vfa-super-shield',     'knockout',
   '{"away_goals": false, "two_legged_ko": false}')
) as v(code, name, slug, format, config)
where s.number = 9
on conflict (season_id, code) do nothing;
