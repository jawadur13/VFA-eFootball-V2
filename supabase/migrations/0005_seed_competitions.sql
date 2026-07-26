-- VFA Platform — Migration 5: seed the four fixed competitions.
-- The VFA always runs exactly these four competitions per season. They are
-- seeded once here (idempotent) so admins configure rather than create them.
-- Defaults reflect docs/references/tournaments; admins may change format/config.

insert into competitions (code, name, slug, format, status, tie_breakers, config)
values
  ('VPL', 'VFA Premier League', 'vfa-premier-league', 'round_robin', 'draft',
   '["points","gd","gf","h2h"]'::jsonb, '{}'::jsonb),
  ('VCL', 'VFA Champions League', 'vfa-champions-league', 'swiss_ko', 'draft',
   '["points","gd","gf","h2h"]'::jsonb, '{"away_goals": false, "two_legged_ko": true}'::jsonb),
  ('VCC', 'VFA Crown Cup', 'vfa-crown-cup', 'knockout', 'draft',
   '["points","gd","gf","h2h"]'::jsonb, '{"away_goals": false, "two_legged_ko": false}'::jsonb),
  ('VSS', 'VFA Super Shield', 'vfa-super-shield', 'knockout', 'draft',
   '["points","gd","gf","h2h"]'::jsonb, '{"away_goals": false, "two_legged_ko": false}'::jsonb)
on conflict (slug) do nothing;
