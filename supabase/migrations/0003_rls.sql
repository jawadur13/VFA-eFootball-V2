-- VFA Platform — 0003 · row-level security, capabilities, guards, grants
--
-- RLS is the authoritative permission boundary (docs/02); the app layer is
-- convenience. Three tiers (D31/D35): owner > super admin > admin-with-capabilities.
--
-- Also here:
--   * the manager column guard (branding-only edits on their own team)
--   * the matches column split (fixtures.manage vs results.enter vs gameweeks.manage)
--   * the closed-season write lock (D18)
--   * explicit GRANTs — new Supabase projects do not auto-expose tables, and RLS
--     policies filter rows but do not grant table privileges (audit defect A4).

-- ---------------------------------------------------------------------------
-- Capability helpers (security definer to avoid recursion on profiles)
-- ---------------------------------------------------------------------------
create or replace function public.has_capability(cap admin_capability)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from profiles p
    where p.id = auth.uid()
      and (
        p.is_owner
        -- Super admins hold everything except reopening a closed season.
        or (p.is_super_admin and cap <> 'season.reopen')
        or exists (
          select 1 from admin_capabilities ac
          where ac.profile_id = p.id and ac.capability = cap
        )
      )
  );
$$;

-- "Is this caller an admin at all" — used for read paths such as news drafts.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and (p.is_owner or p.is_super_admin
           or exists (select 1 from admin_capabilities ac where ac.profile_id = p.id))
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from profiles p where p.id = auth.uid() and p.is_owner);
$$;

create or replace function public.current_manager_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select m.id from managers m where m.profile_id = auth.uid();
$$;

-- The service role (server-side admin client) bypasses RLS but still hits the
-- column guards below, so they need an explicit escape hatch.
create or replace function public.is_service_role()
returns boolean
language sql
stable
as $$
  select coalesce(current_setting('role', true) = 'service_role', false);
$$;

-- ---------------------------------------------------------------------------
-- Closed-season lock (D18) — enforced in the database, not just the UI
-- ---------------------------------------------------------------------------
-- Resolves the season of the row being written. TG_ARGV[0] names the column,
-- TG_ARGV[1] says what it points at.
create or replace function public.enforce_season_lock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  row_data jsonb;
  ref_id uuid;
  v_season_id uuid;
  v_status season_status;
begin
  if public.is_service_role() or public.is_internal_write() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
  else
    row_data := to_jsonb(new);
  end if;

  ref_id := (row_data ->> tg_argv[0])::uuid;
  if ref_id is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  v_season_id := case tg_argv[1]
    when 'season'      then ref_id
    when 'competition' then (select c.season_id from competitions c where c.id = ref_id)
    when 'stage'       then (select c.season_id from competitions c
                               join stages s on s.competition_id = c.id where s.id = ref_id)
    when 'group'       then (select c.season_id from competitions c
                               join stages s on s.competition_id = c.id
                               join groups g on g.stage_id = s.id where g.id = ref_id)
    when 'match'       then (select c.season_id from competitions c
                               join matches m on m.competition_id = c.id where m.id = ref_id)
    when 'gameweek'    then (select g.season_id from gameweeks g where g.id = ref_id)
  end;

  select status into v_status from seasons where id = v_season_id;

  if v_status = 'completed' then
    raise exception
      'Season is closed and read-only. The owner must reopen it before making changes.'
      using errcode = 'check_violation';
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger competitions_season_lock       before insert or update or delete on competitions       for each row execute function public.enforce_season_lock('season_id', 'season');
create trigger competition_teams_season_lock  before insert or update or delete on competition_teams  for each row execute function public.enforce_season_lock('competition_id', 'competition');
create trigger stages_season_lock             before insert or update or delete on stages             for each row execute function public.enforce_season_lock('competition_id', 'competition');
create trigger groups_season_lock             before insert or update or delete on groups             for each row execute function public.enforce_season_lock('stage_id', 'stage');
create trigger group_teams_season_lock        before insert or update or delete on group_teams        for each row execute function public.enforce_season_lock('group_id', 'group');
create trigger rounds_season_lock             before insert or update or delete on rounds             for each row execute function public.enforce_season_lock('stage_id', 'stage');
create trigger gameweeks_season_lock          before insert or update or delete on gameweeks          for each row execute function public.enforce_season_lock('season_id', 'season');
create trigger matches_season_lock            before insert or update or delete on matches            for each row execute function public.enforce_season_lock('competition_id', 'competition');
create trigger match_legs_season_lock         before insert or update or delete on match_legs         for each row execute function public.enforce_season_lock('match_id', 'match');
create trigger player_match_stats_season_lock before insert or update or delete on player_match_stats for each row execute function public.enforce_season_lock('competition_id', 'competition');
create trigger standings_overrides_season_lock before insert or update or delete on standings_overrides for each row execute function public.enforce_season_lock('stage_id', 'stage');

-- Closing a season is itself an update to `seasons`, so that table is guarded by
-- capability rather than by the lock: only the owner may move a completed season
-- back to active (D35/D37).
create or replace function public.enforce_season_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_service_role() then
    return new;
  end if;

  if old.status = 'completed' and new.status <> 'completed'
     and not public.has_capability('season.reopen') then
    raise exception 'Only the owner may reopen a closed season';
  end if;

  if old.status <> 'completed' and new.status = 'completed'
     and not public.has_capability('season.close') then
    raise exception 'Only the owner or a super admin may close a season';
  end if;

  return new;
end;
$$;

create trigger seasons_transition_guard
  before update on seasons
  for each row execute function public.enforce_season_transition();

-- ---------------------------------------------------------------------------
-- Column guards
-- ---------------------------------------------------------------------------
-- Managers may edit only bio / socials / logo_url on their own team.
create or replace function public.enforce_team_manager_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_service_role() or public.has_capability('teams.manage') then
    return new;
  end if;

  if new.name       is distinct from old.name
     or new.short_name is distinct from old.short_name
     or new.slug       is distinct from old.slug
     or new.manager_id is distinct from old.manager_id
     or new.founded    is distinct from old.founded
     or new.status     is distinct from old.status then
    raise exception 'Managers may only edit bio, socials, and logo_url';
  end if;

  return new;
end;
$$;

create trigger teams_manager_column_guard
  before update on teams
  for each row execute function public.enforce_team_manager_columns();

-- `matches` is written by three different capabilities, and RLS is row-level,
-- so the split is enforced per column (spec 11 §2.2).
create or replace function public.enforce_match_column_capabilities()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  touches_fixture  boolean;
  touches_result   boolean;
  touches_gameweek boolean;
begin
  -- Trigger cascades (bracket advancement) legitimately change fixture columns
  -- on behalf of a results-only admin.
  if public.is_service_role() or public.is_internal_write() then
    return new;
  end if;

  touches_fixture :=
       new.home_team_id  is distinct from old.home_team_id
    or new.away_team_id  is distinct from old.away_team_id
    or new.stage_id      is distinct from old.stage_id
    or new.group_id      is distinct from old.group_id
    or new.round_id      is distinct from old.round_id
    or new.bracket_slot  is distinct from old.bracket_slot
    or new.next_match_id is distinct from old.next_match_id
    or new.next_slot     is distinct from old.next_slot
    or new.is_two_legged is distinct from old.is_two_legged;

  touches_result :=
       new.status     is distinct from old.status
    or new.home_score is distinct from old.home_score
    or new.away_score is distinct from old.away_score
    or new.extra_time is distinct from old.extra_time
    or new.penalties  is distinct from old.penalties
    or new.home_pens  is distinct from old.home_pens
    or new.away_pens  is distinct from old.away_pens;

  touches_gameweek := new.gameweek_id is distinct from old.gameweek_id;

  if touches_fixture and not public.has_capability('fixtures.manage') then
    raise exception 'You do not have permission to change fixtures';
  end if;
  if touches_result and not public.has_capability('results.enter') then
    raise exception 'You do not have permission to enter results';
  end if;
  if touches_gameweek and not public.has_capability('gameweeks.manage') then
    raise exception 'You do not have permission to assign Gameweeks';
  end if;

  return new;
end;
$$;

create trigger matches_column_capabilities
  before update on matches
  for each row execute function public.enforce_match_column_capabilities();

-- ---------------------------------------------------------------------------
-- Enable RLS
-- ---------------------------------------------------------------------------
alter table profiles              enable row level security;
alter table admin_capabilities    enable row level security;
alter table managers              enable row level security;
alter table teams                 enable row level security;
alter table players               enable row level security;
alter table seasons               enable row level security;
alter table competitions          enable row level security;
alter table competition_teams     enable row level security;
alter table stages                enable row level security;
alter table groups                enable row level security;
alter table group_teams           enable row level security;
alter table gameweeks             enable row level security;
alter table rounds                enable row level security;
alter table matches               enable row level security;
alter table match_legs            enable row level security;
alter table player_match_stats    enable row level security;
alter table standings             enable row level security;
alter table standings_overrides   enable row level security;
alter table roster_memberships    enable row level security;
alter table season_team_snapshots enable row level security;
alter table season_awards         enable row level security;
alter table news                  enable row level security;
alter table rule_nodes            enable row level security;
alter table rule_publications     enable row level security;
alter table audit_log             enable row level security;

-- ---------------------------------------------------------------------------
-- Accounts & permissions
-- ---------------------------------------------------------------------------
create policy profiles_select_own_or_admin on profiles
  for select using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_manage on profiles
  for all using (public.has_capability('managers.manage') or public.has_capability('admins.manage'))
  with check (public.has_capability('managers.manage') or public.has_capability('admins.manage'));

create policy admin_capabilities_read on admin_capabilities
  for select using (profile_id = auth.uid() or public.has_capability('admins.manage'));
create policy admin_capabilities_manage on admin_capabilities
  for all using (public.has_capability('admins.manage'))
  with check (public.has_capability('admins.manage'));

-- ---------------------------------------------------------------------------
-- Public-readable tables, writes gated per capability
-- ---------------------------------------------------------------------------
create policy managers_public_read on managers for select using (true);
create policy managers_update_own  on managers
  for update using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy managers_manage      on managers
  for all using (public.has_capability('managers.manage'))
  with check (public.has_capability('managers.manage'));

create policy teams_public_read on teams for select using (true);
create policy teams_update_own  on teams
  for update using (manager_id = public.current_manager_id())
  with check (manager_id = public.current_manager_id());
create policy teams_manage      on teams
  for all using (public.has_capability('teams.manage'))
  with check (public.has_capability('teams.manage'));

create policy players_public_read on players for select using (true);
create policy players_manage      on players
  for all using (public.has_capability('players.manage'))
  with check (public.has_capability('players.manage'));

create policy seasons_public_read on seasons for select using (true);
create policy seasons_manage      on seasons
  for all using (public.has_capability('season.manage'))
  with check (public.has_capability('season.manage'));

create policy competitions_public_read on competitions for select using (true);
create policy competitions_manage      on competitions
  for all using (public.has_capability('competitions.manage'))
  with check (public.has_capability('competitions.manage'));

create policy competition_teams_public_read on competition_teams for select using (true);
create policy competition_teams_manage      on competition_teams
  for all using (public.has_capability('competitions.manage'))
  with check (public.has_capability('competitions.manage'));

create policy stages_public_read on stages for select using (true);
create policy stages_manage      on stages
  for all using (public.has_capability('competitions.manage'))
  with check (public.has_capability('competitions.manage'));

create policy groups_public_read on groups for select using (true);
create policy groups_manage      on groups
  for all using (public.has_capability('competitions.manage'))
  with check (public.has_capability('competitions.manage'));

create policy group_teams_public_read on group_teams for select using (true);
create policy group_teams_manage      on group_teams
  for all using (public.has_capability('competitions.manage'))
  with check (public.has_capability('competitions.manage'));

create policy rounds_public_read on rounds for select using (true);
create policy rounds_manage      on rounds
  for all using (public.has_capability('fixtures.manage'))
  with check (public.has_capability('fixtures.manage'));

create policy gameweeks_public_read on gameweeks for select using (true);
create policy gameweeks_manage      on gameweeks
  for all using (public.has_capability('gameweeks.manage'))
  with check (public.has_capability('gameweeks.manage'));

-- Row access for matches is granted to any of the three writing capabilities;
-- which COLUMNS each may touch is enforced by matches_column_capabilities.
create policy matches_public_read on matches for select using (true);
create policy matches_write on matches
  for all using (
    public.has_capability('fixtures.manage')
    or public.has_capability('results.enter')
    or public.has_capability('gameweeks.manage')
  )
  with check (
    public.has_capability('fixtures.manage')
    or public.has_capability('results.enter')
    or public.has_capability('gameweeks.manage')
  );

create policy match_legs_public_read on match_legs for select using (true);
create policy match_legs_write      on match_legs
  for all using (public.has_capability('results.enter'))
  with check (public.has_capability('results.enter'));

create policy player_match_stats_public_read on player_match_stats for select using (true);
create policy player_match_stats_write      on player_match_stats
  for all using (public.has_capability('results.enter'))
  with check (public.has_capability('results.enter'));

-- Standings are system-computed: public read, and no client writes at all.
-- recompute_stage_standings() is security definer, so the triggers still work.
create policy standings_public_read on standings for select using (true);

create policy standings_overrides_public_read on standings_overrides for select using (true);
create policy standings_overrides_write on standings_overrides
  for all using (public.has_capability('standings.resolve'))
  with check (public.has_capability('standings.resolve'));

-- Archive tables: public read, written by the season-close flow.
create policy roster_memberships_public_read on roster_memberships for select using (true);
create policy roster_memberships_write on roster_memberships
  for all using (public.has_capability('players.manage'))
  with check (public.has_capability('players.manage'));

create policy season_team_snapshots_public_read on season_team_snapshots for select using (true);
create policy season_team_snapshots_write on season_team_snapshots
  for all using (public.has_capability('season.close'))
  with check (public.has_capability('season.close'));

create policy season_awards_public_read on season_awards for select using (true);
create policy season_awards_write on season_awards
  for all using (public.has_capability('season.close'))
  with check (public.has_capability('season.close'));

-- ---------------------------------------------------------------------------
-- Content
-- ---------------------------------------------------------------------------
create policy news_public_read_published on news
  for select using (status = 'published' or public.is_admin());
create policy news_manage on news
  for all using (public.has_capability('news.manage'))
  with check (public.has_capability('news.manage'));

-- The public reads the latest publication, never the live draft tree (D24).
create policy rule_nodes_admin_read on rule_nodes
  for select using (public.is_admin());
create policy rule_nodes_manage on rule_nodes
  for all using (public.has_capability('rules.manage'))
  with check (public.has_capability('rules.manage'));

create policy rule_publications_public_read on rule_publications for select using (true);
create policy rule_publications_write on rule_publications
  for all using (public.has_capability('rules.manage'))
  with check (public.has_capability('rules.manage'));

-- Audit log: readable by admin managers, never mutable from a client.
create policy audit_log_read on audit_log
  for select using (public.has_capability('admins.manage'));

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
-- RLS filters rows; it does not grant table privileges, and new Supabase
-- projects no longer auto-expose the public schema (audit defect A4).
grant usage on schema public to anon, authenticated;

grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;

-- The audit log is append-only from server actions and never client-writable.
revoke insert, update, delete on audit_log from authenticated;
revoke insert, update, delete on standings from authenticated;

alter default privileges in schema public
  grant select on tables to anon, authenticated;
alter default privileges in schema public
  grant insert, update, delete on tables to authenticated;
