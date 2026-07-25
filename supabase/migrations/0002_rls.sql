-- VFA Platform — Migration 2: Row-Level Security
-- RLS is the authoritative permission boundary (docs/02-roles-permissions.md).
-- Public read for published content; writes are admin-only except a manager may
-- edit branding (bio/socials/logo_url) on their own team.

-- ---------------------------------------------------------------------------
-- Helper functions (security definer to avoid RLS recursion on profiles)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role = 'admin'
  );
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

-- ---------------------------------------------------------------------------
-- Enable RLS on every table
-- ---------------------------------------------------------------------------
alter table profiles           enable row level security;
alter table managers           enable row level security;
alter table teams              enable row level security;
alter table players            enable row level security;
alter table competitions       enable row level security;
alter table competition_teams  enable row level security;
alter table stages             enable row level security;
alter table groups             enable row level security;
alter table group_teams        enable row level security;
alter table competition_weeks  enable row level security;
alter table rounds             enable row level security;
alter table matches            enable row level security;
alter table match_legs         enable row level security;
alter table player_match_stats enable row level security;
alter table standings          enable row level security;
alter table news               enable row level security;

-- ---------------------------------------------------------------------------
-- profiles: own row read/update; admin full
-- ---------------------------------------------------------------------------
create policy profiles_select_own_or_admin on profiles
  for select using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin_all on profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Public-readable reference tables (anon + authenticated), admin full write
-- ---------------------------------------------------------------------------
-- managers: public read, self-update of own profile fields, admin full
create policy managers_public_read on managers
  for select using (true);
create policy managers_update_own on managers
  for update using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy managers_admin_all on managers
  for all using (public.is_admin()) with check (public.is_admin());

-- teams: public read; manager updates own team (columns enforced by trigger); admin full
create policy teams_public_read on teams
  for select using (true);
create policy teams_update_own on teams
  for update using (manager_id = public.current_manager_id())
  with check (manager_id = public.current_manager_id());
create policy teams_admin_all on teams
  for all using (public.is_admin()) with check (public.is_admin());

-- Generic: public read + admin-only write for the remaining tables
create policy players_public_read on players for select using (true);
create policy players_admin_all   on players for all using (public.is_admin()) with check (public.is_admin());

create policy competitions_public_read on competitions for select using (true);
create policy competitions_admin_all   on competitions for all using (public.is_admin()) with check (public.is_admin());

create policy competition_teams_public_read on competition_teams for select using (true);
create policy competition_teams_admin_all   on competition_teams for all using (public.is_admin()) with check (public.is_admin());

create policy stages_public_read on stages for select using (true);
create policy stages_admin_all   on stages for all using (public.is_admin()) with check (public.is_admin());

create policy groups_public_read on groups for select using (true);
create policy groups_admin_all   on groups for all using (public.is_admin()) with check (public.is_admin());

create policy group_teams_public_read on group_teams for select using (true);
create policy group_teams_admin_all   on group_teams for all using (public.is_admin()) with check (public.is_admin());

create policy competition_weeks_public_read on competition_weeks for select using (true);
create policy competition_weeks_admin_all   on competition_weeks for all using (public.is_admin()) with check (public.is_admin());

create policy rounds_public_read on rounds for select using (true);
create policy rounds_admin_all   on rounds for all using (public.is_admin()) with check (public.is_admin());

create policy matches_public_read on matches for select using (true);
create policy matches_admin_all   on matches for all using (public.is_admin()) with check (public.is_admin());

create policy match_legs_public_read on match_legs for select using (true);
create policy match_legs_admin_all   on match_legs for all using (public.is_admin()) with check (public.is_admin());

create policy player_match_stats_public_read on player_match_stats for select using (true);
create policy player_match_stats_admin_all   on player_match_stats for all using (public.is_admin()) with check (public.is_admin());

-- standings: public read; writes only via system/admin (recompute runs as definer)
create policy standings_public_read on standings for select using (true);
create policy standings_admin_all   on standings for all using (public.is_admin()) with check (public.is_admin());

-- news: public reads PUBLISHED only; admin full (incl. drafts)
create policy news_public_read_published on news
  for select using (status = 'published' or public.is_admin());
create policy news_admin_all on news
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Column-level guard: managers may change ONLY bio/socials/logo_url on teams
-- (RLS gates the row; this trigger gates which columns a non-admin may alter.)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_team_manager_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new; -- admins may change anything
  end if;

  -- Non-admins (managers) must not change protected columns.
  if new.name        is distinct from old.name
     or new.short_name is distinct from old.short_name
     or new.slug       is distinct from old.slug
     or new.manager_id is distinct from old.manager_id
     or new.founded    is distinct from old.founded then
    raise exception 'Managers may only edit bio, socials, and logo_url';
  end if;

  return new;
end;
$$;

create trigger teams_manager_column_guard
  before update on teams
  for each row execute function public.enforce_team_manager_columns();
