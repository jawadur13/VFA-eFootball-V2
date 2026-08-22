# 7 · Spec — Multi-Season Archive (D12)

> Part of the [audit pack](./README.md). Current as of round 3
> ([12-followup-questions.md](./12-followup-questions.md)): seasons are numbered and
> **start at 09** (D14/D38), archives live under `/seasons/…` (D15), champions,
> runners-up and player awards are tracked (D39), squad membership is logged
> **continuously** (D43), identity is snapshotted at close (D40), closed seasons are
> locked with an owner-only reopen (D18/D37), players are **retired rather than
> deleted** (D34), and there are no career/all-time stats (D29).
>
> **This reverses two locked decisions** in `docs/00`/`docs/01`/`docs/03`
> ("single active season, no archive" and "no trophy/champion record"). Those docs
> must be rewritten when this lands.

---

## 1 · Principle

> A **season** is the container. Everything competition-scoped already hangs off
> `competitions`, so a season pointer on `competitions` (plus Gameweeks) makes the
> whole history queryable without touching the other twelve tables.

A season is no longer *deleted* at the end — it is **closed, snapshotted and
frozen**, and a new one is created beside it. Teams, players and managers stay
global and carry across seasons.

---

## 2 · Schema

### 2.1 Seasons

```sql
create type season_status as enum ('upcoming', 'active', 'completed');

create table seasons (
  id         uuid primary key default gen_random_uuid(),
  number     int  not null unique,        -- 9, 10, 11 … and later 1-8 back-filled
  name       text not null,               -- "Season 09"   (D14 — never year-based)
  slug       text not null unique,        -- "season-09"
  status     season_status not null default 'upcoming',
  started_on date,
  ended_on   date,
  closed_at  timestamptz,                 -- set when locked (D18)
  created_at timestamptz not null default now()
);

-- Exactly one active season at a time.
create unique index seasons_single_active
  on seasons ((status = 'active')) where status = 'active';
```

**Numbering (D38 / D46).** VFA is on **Season 09**, so the first season on the
platform is seeded with `number = 9` — but **back-filling Seasons 1–8 is out of
scope for now** (D46): build the system clean, decide about history later.

The only thing that carries forward from that decision is a small one: season
creation takes an **explicit number**, never "previous + 1", so earlier seasons can
be inserted later without a schema change.

### 2.2 Season pointers

```sql
alter table competitions add column season_id uuid not null
  references seasons (id) on delete cascade;
alter table competitions drop constraint competitions_slug_key;
alter table competitions add constraint competitions_season_code_key unique (season_id, code);
alter table competitions add constraint competitions_season_slug_key unique (season_id, slug);

alter table competition_weeks add column season_id uuid not null
  references seasons (id) on delete cascade;
alter table competition_weeks add constraint weeks_season_number_key unique (season_id, number);

-- D26 · exactly one "current" Gameweek per season, set explicitly by an admin.
alter table competition_weeks add column is_current boolean not null default false;
create unique index weeks_single_current
  on competition_weeks (season_id) where is_current;
```

Nothing else changes: `stages`, `groups`, `group_teams`, `rounds`, `matches`,
`match_legs`, `player_match_stats`, `standings` and `competition_teams` all reach a
season through `competition_id` (or `stage_id → competition_id`).

### 2.3 Archive mechanisms (D17, D40, D43)

Team names are editable, managers can be handed over, and rosters change — so an
archived season rendered from *live* rows would show the wrong club names, the
wrong manager and the wrong squad. Two mechanisms, written at different times:

```sql
-- Written CONTINUOUSLY, on every squad change (D43 — your Q50 answer).
create table roster_memberships (
  id         uuid primary key default gen_random_uuid(),
  season_id  uuid not null references seasons (id) on delete cascade,
  team_id    uuid not null references teams (id),
  player_id  uuid not null references players (id),
  name       text not null,               -- the player's name at the time
  position   player_position not null,
  jersey_no  int,
  joined_on  date not null default current_date,
  left_on    date,                        -- null = still in the squad
  unique (season_id, team_id, player_id, joined_on)
);

-- Written ONCE, at season close.
create table season_team_snapshots (
  season_id    uuid not null references seasons (id) on delete cascade,
  team_id      uuid not null references teams (id),
  name         text not null,             -- the club's name that season
  short_name   text not null,
  logo_url     text,
  manager_id   uuid references managers (id),
  manager_name text,                      -- the manager's name that season
  primary key (season_id, team_id)
);
```

`roster_memberships` is a **live log, not a photograph**: a player signed in
Gameweek 3 and released in Gameweek 9 appears with both dates, so the archived
squad is accurate rather than "whoever happened to be there at the end". It is
written by the same admin actions that add or remove a player from a team, so
there is no separate bookkeeping step.

Both tables store `name` inline, so the archive stays readable even after a rename
— and together with §6 they make the archive independent of live rows.

### 2.4 Stat views (D29)

| View | Grain | Powers |
|---|---|---|
| `player_competition_stats` | player × competition | competition leaderboards |
| `player_season_stats` | player × season | the season stats page + archived seasons |

**No `player_career_stats`, no `/records` page** — rosters churn too much between
seasons for all-time totals to mean anything (your Q36 answer).

### 2.5 Honours & awards (D16, D39)

You asked for all of it: champion, runner-up, team trophy lists and player awards.
Store them denormalised at close so they survive roster churn and renames:

```sql
create type award_kind as enum ('champion', 'runner_up', 'top_scorer', 'top_assister');

create table season_awards (
  id             uuid primary key default gen_random_uuid(),
  season_id      uuid not null references seasons (id) on delete cascade,
  competition_id uuid references competitions (id) on delete cascade,  -- null = combined season award
  kind           award_kind not null,
  team_id        uuid references teams (id),
  player_id      uuid references players (id),
  subject_name   text not null,   -- team or player name at the time
  value          int,             -- goals / assists for player awards
  unique (season_id, competition_id, kind, coalesce(player_id, team_id))
);
```

- **Champion / runner-up** are computed at close (league: ranks 1 and 2; knockout:
  the final's winner and **losing finalist**) and confirmed by the admin in the
  close dialog.
- **Top scorer / top assister** come from `player_match_stats`, **per competition
  *and* as one combined season list** (`competition_id` nullable for the combined
  row). Ties are stored as **multiple rows — joint winners**, never forced to one.
- `competitions.champion_team_id` stays as the fast pointer for the homepage.

Surfaces: `/honours` (per season × competition, plus a most-titles table), a trophy
row on each team profile, and honours on player profiles. Visible from day one
(D45), even while only one season exists.

---

## 3 · Season lifecycle

| Action | What happens | Guard |
|---|---|---|
| **Create season** | `seasons` row (`upcoming`, explicit number — D38) + four competitions in `draft` under it. | `season.manage` |
| **Activate** | `upcoming → active`. | Previous active must be closed; partial index enforces one. |
| **Close** (D18) | 1. Confirm champions + runners-up. 2. Write `season_awards`, `season_team_snapshots`, and close open `roster_memberships`. 3. Snapshot the published rulebook. 4. Competitions → `completed`, season → `completed`, `closed_at = now()`. 5. **Lock**: a trigger rejects every write to that season's rows. | **Owner or super admin only** (D35) + multi-step confirmation |
| **Reopen** (D37) | Season → `active`, lock released, written to the audit log. | **Owner only.** Not visible to anyone else. |
| **Export** | JSON export taking a `season_id` — any season, open or closed. | `season.manage` |
| **Delete season** | Hard delete, cascades. For mistakes only. | Owner only, typed confirmation |

`reset_season()` is deleted. `/admin/season` becomes **`/admin/seasons`**.

### 3.1 The close dialog (D18 — "show multiple warning about it")

Closing is near-irreversible, so make it deliberately hard:

1. **Pre-flight report** — unplayed matches per competition, competitions without a
   champion, Gameweeks still marked active. A checklist, not a blocker (deadlines
   are informational, D6).
2. **Champion + runner-up confirmation** — computed per competition, each requiring
   an explicit click.
3. **Consequences panel** — "results, standings, stats, brackets and Gameweeks for
   Season 09 become read-only. Only the owner can reopen this."
4. **Typed confirmation** — type `CLOSE SEASON 09`.
5. **Forced export offer** — "Download the season export first", one click,
   defaulted on.

### 3.2b Reopen (D37)

The one escape hatch: **owner only**, hidden from every other account, requires
typing the season name, and writes an audit-log entry (`season.reopen`). Reopening
releases the lock and returns the season to `active`; closing it again re-runs the
snapshot step so the archive reflects the corrections.

### 3.2 The lock (D18)

Enforced in the database, not just the UI — a `before insert/update/delete` trigger
on `matches`, `match_legs`, `player_match_stats`, `standings`, `rounds`, `stages`,
`groups`, `group_teams`, `competition_teams` and `competition_weeks` that raises if
the row's season is `completed`. Anything less and a stray server action can
rewrite history.

---

## 4 · URL scheme (D15)

```
/competitions/vfa-premier-league          → ACTIVE season (canonical, unchanged)
/standings /fixtures /results /stats      → ACTIVE season
/schedule                                 → ACTIVE season's Gameweeks
/honours                                  → trophies across all seasons

/seasons                                  → archive index
/seasons/season-09                        → season overview (4 competitions, champions, top scorers)
/seasons/season-09/competitions/vfa-premier-league
/seasons/season-09/standings | /results | /stats
```

- Archived pages are self-canonical and enter `sitemap.ts`.
- The live season never carries a season segment, so links shared today keep
  working next season.
- A season switcher appears on standings, results and stats.
- Archived seasons show **results, standings, stats, brackets, squads** — not
  "fixtures" (all played) and not Gameweek deadlines as live information.

---

## 5 · UI work

| Surface | Change |
|---|---|
| Public nav | "Seasons" (archive) + "Honours" — both visible from day one (D45). |
| Homepage | Current season only, plus a "Season 09 champions" strip once one is closed. |
| Standings / Results / Stats | Season switcher, default = active. |
| Competition hub | Season badge; link to the same competition in other seasons. |
| Team profile | Trophies (D39); per-season results/stats; **archived squads come from `roster_memberships`**, the live squad from `players`. |
| Player profile | Per-season breakdown (no career totals — D29). |
| Admin | `/admin/seasons` (create · activate · close · export · delete, plus owner-only reopen) and a **season indicator in the admin shell** so it is never ambiguous which season is being edited. Editing a closed season is impossible, and the UI says so. |

---

## 6 · Player lifecycle — decided (D34) ✅

Deleting a player would have erased their goals and assists from every closed
season, because `player_match_stats.player_id` is `on delete cascade`
([0001_schema.sql:209](../../supabase/migrations/0001_schema.sql#L209)). Resolved as
**retire *and* snapshot** — the reasoning and the alternative you asked about are in
[12 Q41](./12-followup-questions.md).

```sql
alter table players alter column team_id drop not null;      -- unassigned players
alter table players add column status player_status not null default 'active';
-- 'active' | 'retired'

alter table player_match_stats
  drop constraint player_match_stats_player_id_fkey,
  add  constraint player_match_stats_player_id_fkey
       foreign key (player_id) references players (id) on delete restrict;
```

Admin UX after the change:

| Action | Meaning | Availability |
|---|---|---|
| **Remove from squad** | `team_id = null`, `status = 'retired'`, `roster_memberships.left_on = today` | always |
| **Clear roster** (bulk) | the same for a whole team, one click at season start | always |
| **Delete player** | real deletion | **only** when the player has no recorded stats (a fresh typo) |

Retired players never appear in admin pickers, so the day-to-day experience is
identical to deleting them — but Season 09's leaderboard still works in Season 15.

Teams and managers are never deleted (D30). They get `status = active | retired`,
so they vanish from participant pickers while staying visible on archived pages,
and a team-less manager keeps their login (D44).

---

## 7 · Migration approach

The database is being recreated anyway, so this is greenfield:

1. **Squash `0001`–`0008` plus every R1 fix and this spec into one reviewed
   baseline** for the new project. Nine migrations where three contradict each
   other (`0003` is fully superseded by `0004`) is not worth carrying forward; the
   old files stay in git history.
2. Seed **Season 09 (active)** + its four competitions, replacing
   `0005_seed_competitions.sql`.
3. Regenerate `src/lib/database.types.ts`.
4. Point the data-access layer (R1-0) at the new schema — one folder, not 39 files.

---

## 8 · Definition of done

- [ ] Two seasons in dev: Season 09 `completed` with results, Season 10 `active`.
- [ ] `/seasons/season-09/standings` shows the frozen table; live URLs show Season 10.
- [ ] Closing a season writes awards + snapshots, closes open roster memberships,
      snapshots the rulebook, and makes every write to that season fail **at the database**.
- [ ] Only the owner sees "Reopen season", and using it is written to the audit log.
- [ ] Clearing every roster in Season 10 leaves Season 09's leaderboards untouched.
- [ ] An archived team page shows that season's name, manager and squad — including
      a player who joined in Gameweek 3 and left in Gameweek 9.
- [ ] `/honours` lists champions, runners-up, player awards and a most-titles table,
      and works when only one season exists.
- [ ] A back-filled season with **only** a champion and a final table renders without
      empty "Fixtures"/"Gameweeks" sections.
- [ ] Export works for any season; import is not required.
