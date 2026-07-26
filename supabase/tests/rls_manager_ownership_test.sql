-- VFA Platform — RLS ownership test (M4 acceptance)
-- Proves a manager can edit ONLY their own team's branding and cannot touch
-- another team, nor protected columns. Runs under pgTAP via `supabase test db`.
--
-- Strategy: seed two managers (A, B) each owning a team, then impersonate
-- manager A by switching to the `authenticated` role with A's uid in the JWT
-- claims (which auth.uid() reads). Every assertion targets the real policies
-- from 0002_rls.sql — nothing is mocked.

begin;
select plan(6);

-- --- Fixtures -------------------------------------------------------------
-- auth.users rows are the FK target for profiles.id.
insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'mgr-a@vfa.test'),
  ('00000000-0000-0000-0000-00000000000b', 'mgr-b@vfa.test');

insert into profiles (id, role, display_name)
values
  ('00000000-0000-0000-0000-00000000000a', 'manager', 'Manager A'),
  ('00000000-0000-0000-0000-00000000000b', 'manager', 'Manager B');

insert into managers (id, profile_id, name)
values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'Manager A'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'Manager B');

insert into teams (id, name, short_name, slug, manager_id)
values
  ('00000000-0000-0000-0000-0000000000a2', 'Team A', 'TMA', 'team-a', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2', 'Team B', 'TMB', 'team-b', '00000000-0000-0000-0000-0000000000b1');

-- --- Impersonate manager A (authenticated role + JWT claims) --------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

-- 1. Sanity: auth.uid() resolves to manager A's profile.
select is(
  auth.uid(),
  '00000000-0000-0000-0000-00000000000a'::uuid,
  'session identity resolves to manager A'
);

-- 2. Manager A CAN update branding on their OWN team.
update teams set bio = 'Owned by A' where id = '00000000-0000-0000-0000-0000000000a2';
select is(
  (select bio from teams where id = '00000000-0000-0000-0000-0000000000a2'),
  'Owned by A',
  'manager may edit branding on their own team'
);

-- 3. Manager A CANNOT update another team — RLS filters the row, so the
--    UPDATE affects zero rows (no error, but no change).
update teams set bio = 'Hijacked' where id = '00000000-0000-0000-0000-0000000000b2';
select is(
  (select bio from teams where id = '00000000-0000-0000-0000-0000000000b2'),
  null,
  'manager cannot edit another team (RLS blocks the row)'
);

-- 4. Manager A CANNOT change a protected column on their own team — the
--    column guard trigger raises.
select throws_ok(
  $$ update teams set name = 'Renamed' where id = '00000000-0000-0000-0000-0000000000a2' $$,
  'Managers may only edit bio, socials, and logo_url',
  'column guard blocks editing protected fields'
);

-- 5. Manager A CAN update the allowed columns (logo_url + socials) on their
--    own team — confirms the guard permits legitimate branding edits.
update teams
  set logo_url = 'https://cdn.vfa.test/a.png',
      socials  = '{"twitter":"@teamA"}'::jsonb
  where id = '00000000-0000-0000-0000-0000000000a2';
select is(
  (select logo_url from teams where id = '00000000-0000-0000-0000-0000000000a2'),
  'https://cdn.vfa.test/a.png',
  'manager may edit logo_url and socials on their own team'
);

-- 6. Manager A CANNOT insert players (admin-only write).
select throws_ok(
  $$ insert into players (team_id, name, position)
     values ('00000000-0000-0000-0000-0000000000a2', 'Ghost', 'FW') $$,
  '42501',
  'manager cannot write to admin-only tables (players)'
);

select * from finish();
rollback;
