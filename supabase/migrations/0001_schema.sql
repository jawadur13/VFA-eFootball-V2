-- VFA Platform — 0001 · schema baseline
--
-- One coherent schema for the rebuild. Supersedes the pre-rebuild migrations
-- 0001–0008 (kept in git history). Decisions D1–D50 live in
-- docs/audit/06-decisions-and-revised-plan.md; the specs are docs/audit/07, 08, 11.
--
-- Shape of the model:
--   seasons ─1:N─ competitions ─1:N─ stages ─1:N─ groups / rounds
--                      │                 └─1:N─ matches ─1:N─ match_legs
--                      └─1:N─ competition_teams        └─1:N─ player_match_stats
--   seasons ─1:N─ gameweeks ─1:N─ matches (gameweek_id)
--   teams ─1:N─ players            (rosters, current)
--   seasons ─1:N─ roster_memberships (roster history, D43)
--
-- Everything competition-scoped reaches its season through competition_id, so
-- only `competitions` and `gameweeks` carry season_id.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type user_role          as enum ('admin', 'manager');
create type entity_status      as enum ('active', 'retired');   -- teams/players/managers (D30/D34)
create type player_position    as enum ('GK', 'DF', 'MF', 'FW');
create type season_status      as enum ('upcoming', 'active', 'completed');
create type competition_code   as enum ('VPL', 'VCL', 'VCC', 'VSS');
create type competition_format as enum ('round_robin', 'swiss_ko', 'groups_ko', 'knockout');
create type competition_status as enum ('draft', 'active', 'completed');
create type stage_type         as enum ('league', 'group', 'swiss', 'knockout');
create type gameweek_status    as enum ('active', 'completed');
create type match_status       as enum ('scheduled', 'live', 'played', 'postponed', 'bye');
create type news_status        as enum ('draft', 'published');
create type rule_style         as enum ('numbered', 'bullet', 'plain');
create type award_kind         as enum ('champion', 'runner_up', 'top_scorer', 'top_assister');

-- Per-admin capabilities (D31/D35). season.close is owner + super admin only;
-- season.reopen is owner only. Both are enforced in has_capability().
create type admin_capability as enum (
  'teams.manage',
  'players.manage',
  'managers.manage',
  'competitions.manage',
  'fixtures.manage',
  'results.enter',
  'gameweeks.manage',
  'standings.resolve',
  'news.manage',
  'rules.manage',
  'season.manage',
  'season.close',
  'season.reopen',
  'admins.manage'
);

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------
create table profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  role           user_role not null,
  display_name   text not null,
  avatar_url     text,
  -- Tier above capabilities (D35): owner holds everything and cannot be demoted;
  -- super admins hold everything except season.reopen.
  is_owner       boolean not null default false,
  is_super_admin boolean not null default false,
  created_at     timestamptz not null default now()
);

-- Exactly one owner.
create unique index profiles_single_owner on profiles ((is_owner)) where is_owner;

create table admin_capabilities (
  profile_id uuid not null references profiles (id) on delete cascade,
  capability admin_capability not null,
  granted_by uuid references profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (profile_id, capability)
);

create table managers (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles (id) on delete cascade,
  name       text not null,
  nickname   text,
  bio        text,
  socials    jsonb,
  photo_url  text,
  -- Managers are never deleted (D30); a departed manager is retired and keeps
  -- their login and profile page (D44).
  status     entity_status not null default 'active',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Clubs & players
-- ---------------------------------------------------------------------------
create table teams (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  short_name text not null,
  slug       text not null unique,
  logo_url   text,
  manager_id uuid unique references managers (id) on delete set null,
  bio        text,
  socials    jsonb,
  founded    date,
  -- Teams are never deleted (D30): a club that leaves the league is retired,
  -- disappears from participant pickers, and stays visible in the archive.
  status     entity_status not null default 'active',
  created_at timestamptz not null default now()
);

create table players (
  id         uuid primary key default gen_random_uuid(),
  -- Nullable (D34): "Clear roster" unassigns players instead of deleting them,
  -- so archived seasons keep their goals and assists.
  team_id    uuid references teams (id) on delete set null,
  name       text not null,
  position   player_position not null,
  jersey_no  int,
  rating     int,
  photo_url  text,
  status     entity_status not null default 'active',
  created_at timestamptz not null default now(),
  constraint players_jersey_range check (jersey_no is null or jersey_no between 1 and 99),
  constraint players_rating_range check (rating is null or rating between 1 and 120)
);

create index players_team_idx on players (team_id) where team_id is not null;

-- ---------------------------------------------------------------------------
-- Seasons (D12/D14/D38) — the archive container
-- ---------------------------------------------------------------------------
create table seasons (
  id                uuid primary key default gen_random_uuid(),
  -- Explicit, never "previous + 1": VFA starts on the platform at 9 and may
  -- back-fill 1–8 later (D38/D46).
  number            int  not null unique,
  name              text not null,          -- "Season 09"
  slug              text not null unique,   -- "season-09"
  status            season_status not null default 'upcoming',
  started_on        date,
  ended_on          date,
  closed_at         timestamptz,            -- set when the season is locked (D18)
  -- The rulebook as published when the season closed (spec 08 §7).
  rulebook_snapshot jsonb,
  created_at        timestamptz not null default now()
);

create unique index seasons_single_active
  on seasons ((status = 'active')) where status = 'active';

-- ---------------------------------------------------------------------------
-- Competitions & structure
-- ---------------------------------------------------------------------------
create table competitions (
  id               uuid primary key default gen_random_uuid(),
  season_id        uuid not null references seasons (id) on delete cascade,
  code             competition_code not null,
  name             text not null,
  slug             text not null,
  format           competition_format not null,
  status           competition_status not null default 'draft',
  -- { away_goals: bool, two_legged_ko: bool }
  config           jsonb not null default '{}'::jsonb,
  champion_team_id uuid references teams (id) on delete set null,
  created_at       timestamptz not null default now(),
  -- Slugs are unique per season, so the live season keeps the canonical URL
  -- (/competitions/vfa-premier-league) while archives live under /seasons/... (D15).
  unique (season_id, code),
  unique (season_id, slug)
);

create index competitions_season_idx on competitions (season_id);

create table competition_teams (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  team_id        uuid not null references teams (id) on delete cascade,
  seed           int,
  unique (competition_id, team_id)
);

create table stages (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  name           text not null,
  type           stage_type not null,
  "order"        int not null default 1,
  created_at     timestamptz not null default now()
);

create index stages_competition_idx on stages (competition_id);

create table groups (
  id       uuid primary key default gen_random_uuid(),
  stage_id uuid not null references stages (id) on delete cascade,
  name     text not null,
  "order"  int not null default 1,
  unique (stage_id, name)
);

create table group_teams (
  group_id uuid not null references groups (id) on delete cascade,
  team_id  uuid not null references teams (id) on delete cascade,
  primary key (group_id, team_id)
);

create table rounds (
  id       uuid primary key default gen_random_uuid(),
  stage_id uuid not null references stages (id) on delete cascade,
  number   int not null,
  label    text,
  unique (stage_id, number)
);

-- ---------------------------------------------------------------------------
-- Gameweeks (D1/D26) — competition-agnostic, season-scoped
-- ---------------------------------------------------------------------------
create table gameweeks (
  id         uuid primary key default gen_random_uuid(),
  season_id  uuid not null references seasons (id) on delete cascade,
  number     int not null,
  name       text,
  start_date date not null,
  deadline   timestamptz not null,
  status     gameweek_status not null default 'active',
  -- "Current" is an explicit admin choice, not derived from dates (D26/D32).
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (season_id, number),
  constraint gameweeks_deadline_after_start
    check (deadline >= (start_date::timestamp at time zone 'UTC'))
);

create unique index gameweeks_single_current
  on gameweeks (season_id) where is_current;

-- ---------------------------------------------------------------------------
-- Matches
-- ---------------------------------------------------------------------------
create table matches (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  stage_id       uuid not null references stages (id) on delete cascade,
  group_id       uuid references groups (id) on delete set null,
  round_id       uuid references rounds (id) on delete set null,
  gameweek_id    uuid references gameweeks (id) on delete set null,
  bracket_slot   text,
  -- Nullable: knockout ties hold TBD slots until the feeding matches resolve,
  -- and a BYE row has a resting home team and no opponent.
  home_team_id   uuid references teams (id) on delete restrict,
  away_team_id   uuid references teams (id) on delete restrict,
  status         match_status not null default 'scheduled',
  is_two_legged  boolean not null default false,
  -- For a two-legged tie these are DERIVED from match_legs by trg_match_resolve
  -- and must not be written by hand (defect B1).
  home_score     int,
  away_score     int,
  extra_time     boolean not null default false,
  penalties      boolean not null default false,
  home_pens      int,
  away_pens      int,
  winner_team_id uuid references teams (id) on delete set null,
  next_match_id  uuid references matches (id) on delete set null,
  next_slot      text,
  created_at     timestamptz not null default now(),
  constraint matches_distinct_teams check (home_team_id is distinct from away_team_id
                                           or home_team_id is null),
  constraint matches_next_slot_valid check (next_slot is null or next_slot in ('home', 'away')),
  -- A tie feeding itself would make the advancement trigger recurse forever.
  constraint matches_next_not_self check (next_match_id is null or next_match_id <> id),
  constraint matches_scores_non_negative check (
    (home_score is null or home_score >= 0) and (away_score is null or away_score >= 0)
    and (home_pens is null or home_pens >= 0) and (away_pens is null or away_pens >= 0)
  )
);

create index matches_competition_idx on matches (competition_id);
create index matches_stage_idx       on matches (stage_id);
create index matches_gameweek_idx    on matches (gameweek_id);
create index matches_round_idx       on matches (round_id);
create index matches_next_match_idx  on matches (next_match_id) where next_match_id is not null;

create table match_legs (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references matches (id) on delete cascade,
  leg          int not null,
  home_team_id uuid not null references teams (id) on delete restrict,
  away_team_id uuid not null references teams (id) on delete restrict,
  home_score   int,
  away_score   int,
  played_at    timestamptz,
  unique (match_id, leg),
  constraint match_legs_leg_range check (leg between 1 and 2),
  constraint match_legs_scores_non_negative check (
    (home_score is null or home_score >= 0) and (away_score is null or away_score >= 0)
  )
);

-- ---------------------------------------------------------------------------
-- Player stats (D4 — goals and assists only, no line-ups)
-- ---------------------------------------------------------------------------
create table player_match_stats (
  id             uuid primary key default gen_random_uuid(),
  match_id       uuid not null references matches (id) on delete cascade,
  competition_id uuid not null references competitions (id) on delete cascade,
  team_id        uuid not null references teams (id) on delete restrict,
  -- RESTRICT, not CASCADE (D34): deleting a player must never erase their goals
  -- from a closed season. Retire players instead; the app only offers a hard
  -- delete when a player has no stats at all.
  player_id      uuid not null references players (id) on delete restrict,
  goals          int not null default 0,
  assists        int not null default 0,
  unique (match_id, player_id),
  constraint player_stats_non_negative check (goals >= 0 and assists >= 0)
);

create index player_match_stats_comp_idx   on player_match_stats (competition_id);
create index player_match_stats_player_idx on player_match_stats (player_id);

-- ---------------------------------------------------------------------------
-- Standings — derived, rebuilt on every result change
-- ---------------------------------------------------------------------------
create table standings (
  id            uuid primary key default gen_random_uuid(),
  stage_id      uuid not null references stages (id) on delete cascade,
  group_id      uuid references groups (id) on delete cascade,
  team_id       uuid not null references teams (id) on delete cascade,
  played        int not null default 0,
  won           int not null default 0,
  drawn         int not null default 0,
  lost          int not null default 0,
  goals_for     int not null default 0,
  goals_against int not null default 0,
  goal_diff     int generated always as (goals_for - goals_against) stored,
  points        int not null default 0,
  rank          int,
  -- NULLS NOT DISTINCT so a single league table (group_id is null) cannot get
  -- duplicate rows for the same team.
  unique nulls not distinct (stage_id, group_id, team_id)
);

-- Admin-decided order for teams that remain exactly level after
-- points → GD → GF → head-to-head (D5/D19). A separate table so it survives the
-- delete+insert of a standings recompute; stale rows are pruned automatically (D20).
create table standings_overrides (
  id         uuid primary key default gen_random_uuid(),
  stage_id   uuid not null references stages (id) on delete cascade,
  group_id   uuid references groups (id) on delete cascade,
  team_id    uuid not null references teams (id) on delete cascade,
  position   int not null,
  set_by     uuid references profiles (id) on delete set null,
  set_at     timestamptz not null default now(),
  unique nulls not distinct (stage_id, group_id, team_id)
);

-- ---------------------------------------------------------------------------
-- Archive (D17/D39/D40/D43)
-- ---------------------------------------------------------------------------
-- Written continuously as squads change, NOT snapshotted at close, so a player
-- who joined in Gameweek 3 and left in Gameweek 9 is archived correctly.
create table roster_memberships (
  id        uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons (id) on delete cascade,
  team_id   uuid not null references teams (id) on delete cascade,
  player_id uuid not null references players (id) on delete restrict,
  name      text not null,                    -- the player's name at the time
  position  player_position not null,
  jersey_no int,
  joined_on date not null default current_date,
  left_on   date,
  constraint roster_memberships_dates check (left_on is null or left_on >= joined_on)
);

create index roster_memberships_season_team_idx on roster_memberships (season_id, team_id);
create index roster_memberships_player_idx      on roster_memberships (player_id);
-- A player can only hold one open membership per team per season.
create unique index roster_memberships_open_unique
  on roster_memberships (season_id, team_id, player_id) where left_on is null;

-- Written once, when the season closes: club identity as it was that season.
create table season_team_snapshots (
  season_id    uuid not null references seasons (id) on delete cascade,
  team_id      uuid not null references teams (id) on delete cascade,
  name         text not null,
  short_name   text not null,
  logo_url     text,
  manager_id   uuid references managers (id) on delete set null,
  manager_name text,
  primary key (season_id, team_id)
);

-- Honours (D39): champion, runner-up, and player awards. competition_id is null
-- for the combined season-wide award. Ties are stored as multiple rows.
create table season_awards (
  id             uuid primary key default gen_random_uuid(),
  season_id      uuid not null references seasons (id) on delete cascade,
  competition_id uuid references competitions (id) on delete cascade,
  kind           award_kind not null,
  team_id        uuid references teams (id) on delete set null,
  player_id      uuid references players (id) on delete set null,
  subject_name   text not null,     -- team or player name at the time
  value          int,               -- goals / assists for player awards
  constraint season_awards_subject check (num_nonnulls(team_id, player_id) = 1)
);

create index season_awards_season_idx on season_awards (season_id);
create unique index season_awards_unique
  on season_awards (season_id, coalesce(competition_id, '00000000-0000-0000-0000-000000000000'::uuid),
                    kind, coalesce(team_id, player_id));

-- ---------------------------------------------------------------------------
-- Content
-- ---------------------------------------------------------------------------
create table news (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  slug         text not null unique,
  body         text not null,          -- markdown (D25/D41)
  excerpt      text,
  cover_url    text,
  author_id    uuid references profiles (id) on delete set null,
  status       news_status not null default 'draft',
  published_at timestamptz,
  created_at   timestamptz not null default now()
);

create index news_published_idx on news (published_at desc) where status = 'published';

-- Rulebook tree (D8/D22/D23). Numbers are NEVER stored — they are derived from
-- position + depth at read time (spec 08 §3).
create table rule_nodes (
  id         uuid primary key default gen_random_uuid(),
  parent_id  uuid references rule_nodes (id) on delete cascade,
  position   int not null,
  depth      int not null,             -- 0 = top level … 3 = deepest (max 1.2.3.4)
  style      rule_style not null default 'numbered',
  heading    text,
  body       text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rule_nodes_depth_range check (depth between 0 and 3)
);

create index rule_nodes_parent_idx on rule_nodes (parent_id, position);

-- Draft → Preview → Publish (D24): rule_nodes is the live draft, the public
-- /rules page renders the latest publication.
create table rule_publications (
  id           uuid primary key default gen_random_uuid(),
  content      jsonb not null,
  published_at timestamptz not null default now(),
  published_by uuid references profiles (id) on delete set null
);

create index rule_publications_latest_idx on rule_publications (published_at desc);

-- ---------------------------------------------------------------------------
-- Audit log (D42)
-- ---------------------------------------------------------------------------
create table audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references profiles (id) on delete set null,
  actor_name text not null,
  action     text not null,            -- e.g. 'match.result.save', 'season.close'
  entity     text not null,            -- table or domain object
  entity_id  text,
  before     jsonb,
  after      jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_created_idx on audit_log (created_at desc);
create index audit_log_entity_idx  on audit_log (entity, entity_id);
