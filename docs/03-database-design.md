# VFA Platform — Database Design

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.
> Target: PostgreSQL (Supabase). Single active season, no historical archive.

## 1. Design Principles
- **Single season:** no `season` table; a season reset clears competition data (after an optional export/backup). One live dataset at a time.
- **Format-flexible competitions:** four fixed competitions, each with a `format` and admin-authored structure (stages, groups, brackets).
- **Standings are derived** from played matches, never hand-edited.
- **Player stats are limited** to goals and assists, entered per match and aggregated into competition leaderboards.
- **Players are data**, not users. Only managers/admins have accounts.
- Enum-like fields use Postgres enums or `text` + check constraints.

## 2. Entity-Relationship Overview

```
auth.users (Supabase)
     │ 1:1
     ▼
  profiles ─────────────┐
     │ (role)           │ 1:1 (role=manager)
     │                  ▼
     │              managers ──1:1── teams ──1:N── players
     │                                  │
     │                                  │ N:M via competition_teams
     ▼                                  ▼
   news                          competitions ──1:N── stages ──1:N── groups
                                        │                 │            │
                                        │                 │            └─1:N─ group_teams
                                        └──────1:N─────── matches ─────────────┐
                                                            │                  │
                                                     match_legs         player_match_stats
                                                            │
                                    competition_weeks ──1:N─┘ (matches.week_id)
```

## 3. Tables

### 3.1 `profiles`
Extends Supabase `auth.users`. One row per account.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | = `auth.users.id` |
| `role` | enum(`admin`,`manager`) | drives RLS |
| `display_name` | text | |
| `avatar_url` | text null | |
| `created_at` | timestamptz | default now() |

### 3.2 `managers`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `profile_id` | uuid FK → profiles.id, unique | 1:1 with account |
| `name` | text | display name |
| `nickname` | text null | |
| `bio` | text null | |
| `socials` | jsonb null | {twitter, youtube, discord...} |
| `photo_url` | text null | |
| `created_at` | timestamptz | |

### 3.3 `teams`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `name` | text | unique |
| `short_name` | text | e.g. 3-letter code |
| `slug` | text | unique, for URLs |
| `logo_url` | text null | |
| `manager_id` | uuid FK → managers.id, **unique nullable** | 1 team : 1 manager |
| `bio` | text null | manager-editable |
| `socials` | jsonb null | manager-editable |
| `founded` | date null | |
| `created_at` | timestamptz | |

> **Constraint:** `manager_id` unique enforces one-manager-one-team. Managers may `UPDATE` only `bio`, `socials`, `logo_url` on their own row (column-level RLS).

### 3.4 `players` (in-game footballers)
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `team_id` | uuid FK → teams.id | roster membership |
| `name` | text | |
| `position` | enum(`GK`,`DF`,`MF`,`FW`) | |
| `jersey_no` | int null | |
| `rating` | int null | in-game rating |
| `photo_url` | text null | |
| `created_at` | timestamptz | |

### 3.5 `competitions`
The four fixed VFA competitions for the current season.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `code` | enum(`VPL`,`VCL`,`VCC`,`VSS`) | |
| `name` | text | |
| `slug` | text unique | |
| `format` | enum(`round_robin`,`swiss_ko`,`groups_ko`,`knockout`) | VPL=round_robin; VCL=swiss_ko or groups_ko; VCC/VSS=knockout |
| `status` | enum(`draft`,`active`,`completed`) | |
| `tie_breakers` | jsonb | ordered list, e.g. `["points","gd","gf","h2h"]` |
| `config` | jsonb null | misc settings (ET/penalties toggles, etc.) |
| `champion_team_id` | uuid FK → teams.id null | **current-season** champion pointer (set when completed; used for homepage highlight). Cleared on season reset. **Not** a trophy/history archive. |
| `created_at` | timestamptz | |

### 3.6 `competition_teams`
Which teams participate in a competition (admin-selected).

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `competition_id` | uuid FK → competitions.id | |
| `team_id` | uuid FK → teams.id | |
| `seed` | int null | optional seeding/pot |
| unique(`competition_id`,`team_id`) | | |

### 3.7 `stages`
A phase within a competition (league stage, group stage, or a knockout round).

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `competition_id` | uuid FK → competitions.id | |
| `name` | text | "League Stage", "Round of 16", "Final"... |
| `type` | enum(`league`,`group`,`knockout`) | |
| `order` | int | display/progression order |
| `created_at` | timestamptz | |

### 3.8 `groups`
Groups within a group-stage (VCL Option 2).

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `stage_id` | uuid FK → stages.id | |
| `name` | text | "Group A" |
| `order` | int | |

### 3.9 `group_teams`
| Column | Type | Notes |
|---|---|---|
| `group_id` | uuid FK → groups.id | |
| `team_id` | uuid FK → teams.id | |
| PK(`group_id`,`team_id`) | | |

### 3.10 `competition_weeks`
Unified weekly schedule spanning all competitions (Weekly Deadline Management).

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `number` | int | week number (Week 1, 2, 3...) |
| `name` | text null | optional label |
| `start_date` | date | |
| `deadline` | timestamptz | week deadline |
| `status` | enum(`open`,`completed`) | admin marks completed |
| `created_at` | timestamptz | |

> A week is competition-agnostic: matches from VPL/VCL/VCC/VSS can all be assigned to the same week via `matches.week_id`.

### 3.11 `rounds`
Matchdays within a league/group stage (used by auto-generated round-robin).

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `stage_id` | uuid FK → stages.id | |
| `number` | int | matchday number |
| `label` | text null | |

### 3.12 `matches`
The central fixture record. Supports single or two-legged ties.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `competition_id` | uuid FK → competitions.id | denormalized for fast queries |
| `stage_id` | uuid FK → stages.id | |
| `group_id` | uuid FK → groups.id null | for group matches |
| `round_id` | uuid FK → rounds.id null | for league/group matchdays |
| `week_id` | uuid FK → competition_weeks.id null | assigned competition week (reassignable) |
| `bracket_slot` | text null | knockout position, e.g. "QF1", "SF2" |
| `home_team_id` | uuid FK → teams.id | |
| `away_team_id` | uuid FK → teams.id | |
| `scheduled_at` | timestamptz null | |
| `status` | enum(`scheduled`,`live`,`played`,`postponed`,`bye`) | |
| `is_two_legged` | bool | default false |
| `home_score` | int null | single-leg / leg aggregate summary |
| `away_score` | int null | |
| `extra_time` | bool | default false |
| `penalties` | bool | default false |
| `home_pens` | int null | |
| `away_pens` | int null | |
| `winner_team_id` | uuid FK → teams.id null | resolves knockout progression |
| `next_match_id` | uuid FK → matches.id null | where the winner advances (bracket wiring) |
| `created_at` | timestamptz | |

### 3.13 `match_legs`
Individual legs for two-legged ties. A single-leg match may skip this table or use one row.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `match_id` | uuid FK → matches.id | |
| `leg` | int | 1 or 2 |
| `home_team_id` | uuid FK → teams.id | (reversed on leg 2) |
| `away_team_id` | uuid FK → teams.id | |
| `home_score` | int null | |
| `away_score` | int null | |
| `played_at` | timestamptz null | |

> **Aggregate resolution:** `matches.winner_team_id` computed from summed legs (+ away-goals/penalties rules per `competitions.config`).

### 3.14 `player_match_stats`
Per-player contribution record for a played match. Used to calculate competition-level player stats.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `match_id` | uuid FK → matches.id | |
| `competition_id` | uuid FK → competitions.id | denormalized for fast leaderboard queries |
| `team_id` | uuid FK → teams.id | |
| `player_id` | uuid FK → players.id | |
| `goals` | int | default 0 |
| `assists` | int | default 0 |
| unique(`match_id`,`player_id`) | | one row per player per match |

> Derived leaderboard metrics:
> - **Top scorers** = `sum(goals)`
> - **Top assisters** = `sum(assists)`
> - **Goal involvement** = `sum(goals + assists)`
>
> These can be aggregated in two ways:
> - **Per competition**: group by `competition_id` + `player_id`
> - **Overall combined**: group by `player_id` across all competitions, with optional filters (competition, team)

### 3.15 `standings`
Per-team standing within a league stage or group. Recomputed from played matches.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `stage_id` | uuid FK → stages.id | |
| `group_id` | uuid FK → groups.id null | null for single league table |
| `team_id` | uuid FK → teams.id | |
| `played` | int | |
| `won` | int | |
| `drawn` | int | |
| `lost` | int | |
| `goals_for` | int | |
| `goals_against` | int | |
| `goal_diff` | int | generated: gf - ga |
| `points` | int | |
| `rank` | int null | after tie-breakers applied |
| unique(`stage_id`,`group_id`,`team_id`) | | |

> Implemented as a **recompute function** triggered on match result save (or a materialized view). Head-to-head tie-breaking resolved in the ranking function.

### 3.16 `news`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `title` | text | |
| `slug` | text unique | |
| `body` | text | markdown/rich text |
| `excerpt` | text null | |
| `cover_url` | text null | |
| `author_id` | uuid FK → profiles.id | |
| `status` | enum(`draft`,`published`) | |
| `published_at` | timestamptz null | |
| `created_at` | timestamptz | |

## 4. Standings Computation Logic
On every match result save for a `league`/`group` stage:
1. Recompute played/W/D/L/GF/GA/points for both teams in that stage/group.
2. Apply ordered `tie_breakers` (default: points → GD → GF → head-to-head → admin rule) to assign `rank`.
3. Knockout stages do not produce standings; progression uses `winner_team_id` + `next_match_id`.

## 5. Player Stats Computation Logic
- Admin enters player goals/assists after a played match is saved.
- Competition leaderboards aggregate `player_match_stats` by `competition_id` and `player_id`.
- Overall leaderboards aggregate `player_match_stats` by `player_id` across all competitions, with filter support.
- Stats are competition-scoped and reset when competition/season data is reset.
- Validation rule: a player's recorded stats must belong to one of the two teams in the match.

## 6. Season Reset
"Reset season" = admin action that clears competition-scoped data
(`competitions`, `stages`, `groups`, `group_teams`, `rounds`, `matches`,
`match_legs`, `player_match_stats`, `standings`, `competition_teams`, `competition_weeks`) while
**preserving** teams, players, managers, and accounts.

**Confirmed behavior:**
- Teams, players, and managers **persist** across the reset.
- Rosters (players) can be **added / edited / deleted at the start of a new season**.
- Before clearing data, admin can **export/download the ending season's data** as a backup.
- **No** trophy/champion snapshot is stored by the platform for now (kept externally by the admin; may be added later).

## 7. Resolved Decisions
- ✅ Teams/players **persist** across a season reset; editable at the start of each new season.
- ✅ Away-goals rule for two-legged ties is **configurable** via `competitions.config`.
- ✅ Player stats are limited to **goals + assists**, with derived competition leaderboards.
- ✅ Admin can **export/download season data** before reset.
- ✅ **No** trophy/champion history in the platform for now (out of scope).

## 8. Open Questions / TODO
- [ ] Transfer system data model (Phase 2) — to be designed once requirements are defined.
