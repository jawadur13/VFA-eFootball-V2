-- VFA Platform — Migration 1: schema (enums + tables)
-- Source of truth: docs/03-database-design.md
-- Single active season; standings/leaderboards are derived, never hand-edited.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type user_role        as enum ('admin', 'manager');
create type player_position  as enum ('GK', 'DF', 'MF', 'FW');
create type competition_code as enum ('VPL', 'VCL', 'VCC', 'VSS');
create type competition_format as enum ('round_robin', 'swiss_ko', 'groups_ko', 'knockout');
create type competition_status as enum ('draft', 'active', 'completed');
create type stage_type       as enum ('league', 'group', 'knockout');
create type week_status      as enum ('open', 'completed');
create type match_status     as enum ('scheduled', 'live', 'played', 'postponed', 'bye');
create type news_status      as enum ('draft', 'published');

-- ---------------------------------------------------------------------------
-- 3.1 profiles — extends auth.users
-- ---------------------------------------------------------------------------
create table profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         user_role not null,
  display_name text not null,
  avatar_url   text,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3.2 managers
-- ---------------------------------------------------------------------------
create table managers (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles (id) on delete cascade,
  name       text not null,
  nickname   text,
  bio        text,
  socials    jsonb,
  photo_url  text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3.3 teams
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
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3.4 players — in-game footballers (data, not users)
-- ---------------------------------------------------------------------------
create table players (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references teams (id) on delete cascade,
  name       text not null,
  position   player_position not null,
  jersey_no  int,
  rating     int,
  photo_url  text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3.5 competitions
-- ---------------------------------------------------------------------------
create table competitions (
  id               uuid primary key default gen_random_uuid(),
  code             competition_code not null,
  name             text not null,
  slug             text not null unique,
  format           competition_format not null,
  status           competition_status not null default 'draft',
  tie_breakers     jsonb not null default '["points","gd","gf","h2h"]'::jsonb,
  config           jsonb,
  champion_team_id uuid references teams (id) on delete set null,
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3.6 competition_teams
-- ---------------------------------------------------------------------------
create table competition_teams (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  team_id        uuid not null references teams (id) on delete cascade,
  seed           int,
  unique (competition_id, team_id)
);

-- ---------------------------------------------------------------------------
-- 3.7 stages
-- ---------------------------------------------------------------------------
create table stages (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  name           text not null,
  type           stage_type not null,
  "order"        int not null,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3.8 groups
-- ---------------------------------------------------------------------------
create table groups (
  id       uuid primary key default gen_random_uuid(),
  stage_id uuid not null references stages (id) on delete cascade,
  name     text not null,
  "order"  int not null
);

-- ---------------------------------------------------------------------------
-- 3.9 group_teams
-- ---------------------------------------------------------------------------
create table group_teams (
  group_id uuid not null references groups (id) on delete cascade,
  team_id  uuid not null references teams (id) on delete cascade,
  primary key (group_id, team_id)
);

-- ---------------------------------------------------------------------------
-- 3.10 competition_weeks — unified weekly schedule across competitions
-- ---------------------------------------------------------------------------
create table competition_weeks (
  id         uuid primary key default gen_random_uuid(),
  number     int not null,
  name       text,
  start_date date not null,
  deadline   timestamptz not null,
  status     week_status not null default 'open',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3.11 rounds — matchdays within a league/group stage
-- ---------------------------------------------------------------------------
create table rounds (
  id       uuid primary key default gen_random_uuid(),
  stage_id uuid not null references stages (id) on delete cascade,
  number   int not null,
  label    text
);

-- ---------------------------------------------------------------------------
-- 3.12 matches — central fixture record
-- ---------------------------------------------------------------------------
create table matches (
  id             uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions (id) on delete cascade,
  stage_id       uuid not null references stages (id) on delete cascade,
  group_id       uuid references groups (id) on delete set null,
  round_id       uuid references rounds (id) on delete set null,
  week_id        uuid references competition_weeks (id) on delete set null,
  bracket_slot   text,
  home_team_id   uuid not null references teams (id),
  away_team_id   uuid not null references teams (id),
  scheduled_at   timestamptz,
  status         match_status not null default 'scheduled',
  is_two_legged  bool not null default false,
  home_score     int,
  away_score     int,
  extra_time     bool not null default false,
  penalties      bool not null default false,
  home_pens      int,
  away_pens      int,
  winner_team_id uuid references teams (id) on delete set null,
  next_match_id  uuid references matches (id) on delete set null,
  created_at     timestamptz not null default now(),
  constraint matches_distinct_teams check (home_team_id <> away_team_id)
);

create index matches_competition_idx on matches (competition_id);
create index matches_stage_idx       on matches (stage_id);
create index matches_week_idx        on matches (week_id);

-- ---------------------------------------------------------------------------
-- 3.13 match_legs — legs for two-legged ties
-- ---------------------------------------------------------------------------
create table match_legs (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references matches (id) on delete cascade,
  leg          int not null,
  home_team_id uuid not null references teams (id),
  away_team_id uuid not null references teams (id),
  home_score   int,
  away_score   int,
  played_at    timestamptz,
  unique (match_id, leg)
);

-- ---------------------------------------------------------------------------
-- 3.14 player_match_stats — per-player goals/assists per match
-- ---------------------------------------------------------------------------
create table player_match_stats (
  id             uuid primary key default gen_random_uuid(),
  match_id       uuid not null references matches (id) on delete cascade,
  competition_id uuid not null references competitions (id) on delete cascade,
  team_id        uuid not null references teams (id) on delete cascade,
  player_id      uuid not null references players (id) on delete cascade,
  goals          int not null default 0,
  assists        int not null default 0,
  unique (match_id, player_id),
  constraint player_stats_non_negative check (goals >= 0 and assists >= 0)
);

create index player_match_stats_comp_idx   on player_match_stats (competition_id);
create index player_match_stats_player_idx on player_match_stats (player_id);

-- ---------------------------------------------------------------------------
-- 3.15 standings — derived; recomputed from played matches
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
  unique (stage_id, group_id, team_id)
);

-- ---------------------------------------------------------------------------
-- 3.16 news
-- ---------------------------------------------------------------------------
create table news (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  slug         text not null unique,
  body         text not null,
  excerpt      text,
  cover_url    text,
  author_id    uuid not null references profiles (id) on delete cascade,
  status       news_status not null default 'draft',
  published_at timestamptz,
  created_at   timestamptz not null default now()
);
