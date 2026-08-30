# 03 · Database design

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> PostgreSQL 17 on Supabase. The migrations in `supabase/migrations/` are the
> authority; this describes them.

## 1 · Principles

1. **Derived data is derived.** Standings, ranks, aggregates, winners and
   bracket advancement are computed by triggers and functions. No client writes
   them — `authenticated` has no INSERT/UPDATE/DELETE on `standings` at all.
2. **Numbers are never stored.** Rule numbering and standings ranks are
   computed from position and results, so a reorder or a corrected score cannot
   leave a stale value behind.
3. **History is protected by the schema, not by care.** `player_match_stats`
   references players `ON DELETE RESTRICT`, so deleting a player who ever scored
   is impossible rather than merely discouraged.
4. **Constraints over conventions.** One active season, one current Gameweek,
   one owner — each is a partial unique index, not a rule someone remembers.

## 2 · The migrations

| File                                   | Contains                                                              |
| -------------------------------------- | --------------------------------------------------------------------- |
| `0001_schema.sql`                      | Every table, enum, index and constraint                               |
| `0002_engine.sql`                      | Standings, tie-breaks, aggregates, bracket advancement and retraction |
| `0003_rls.sql`                         | `has_capability()`, the policies, the column guards, the season lock  |
| `0004_views.sql`                       | `player_competition_stats`, `player_season_stats`                     |
| `0005_storage.sql`                     | The `media` bucket and its per-folder write rules                     |
| `0006_seed.sql`                        | Season 09 and its four competitions                                   |
| `0007_drop_player_rating.sql`          | Removes `players.rating`                                              |
| `0008_level_teams.sql`                 | `stage_level_rows()`, and the ranking pass rebuilt on it              |
| `0009_seed_rulebook.sql`               | The rulebook, moved out of a React component                          |
| `0010_match_write_capabilities.sql`    | The match column guard, extended to insert and delete                 |
| `0011_standings_adjust_capability.sql` | The `standings.adjust` capability, alone in its own file              |
| `0012_points_adjustments.sql`          | Points rulings, and the engine ranking on the adjusted total          |
| `0018_player_identity.sql`             | `players.search_key`, `find_players()`, memberships by Gameweek       |
| `0019_season_09_clubs.sql`             | Two clubs renamed, five added — Season 9's twelve                     |
| `0020_captaincy.sql`                   | `players.captain_rank`, and a manager's own shirt numbers             |

Applied by `npm run db:migrate`, which connects directly over `SUPABASE_DB_URL`
— no Docker, no CLI login. Each file runs in its own transaction and is recorded
in `schema_migrations`.

## 3 · The tables

**Accounts** — `profiles` (role, `is_owner`, `is_super_admin`),
`admin_capabilities`.

**People and clubs** — `managers`, `teams`, `players`. All three carry
`status: active | retired`; none is ever deleted. `players.team_id` is nullable,
so a player can be unassigned without losing their record.

`players` also carries the three facts that are true of somebody _now_ rather
than in a given season: `position`, `jersey_no` and `captain_rank`. The last is
a rank, not a flag — 1 captain, 2 vice captain, 3–5 after them — so one column
holds all five and the order with them, behind a unique index on
`(team_id, captain_rank)`. There is deliberately **no** unique index on
`(team_id, jersey_no)`: two players may wear the same number and it saves, with
the squad screen saying so. A draft is a night of fast typing, and a form that
refuses the second number 10 loses the player rather than the clash.

**Seasons and competitions** — `seasons` (explicit `number`, `closed_at`,
`rulebook_snapshot`), `competitions` (unique per season by both `code` and
`slug`, so the live season keeps the canonical URL), `competition_teams`,
`stages`, `groups`, `group_teams`, `rounds`.

**Play** — `gameweeks` (season-scoped, `is_current` behind a partial unique
index), `matches` (including `motm_player_id`, the man of the match, and
`penalty_winner_team_id` for a shootout whose score is lost),
`player_match_stats`.

**A leg is a match; a tie is a pairing.** A two-legged tie is a `matches` row
with `is_two_legged`, and each leg is a `matches` row of its own carrying
`tie_id` and `leg` — its own Gameweek, its own score, its own man of the match
and its own goalscorers. The tie holds only what is derived: the aggregate, the
winner, the away-goals or supermatch ruling, and the advancement. That gives one
rule for everything that lists football — **a game is any match that is not a
tie node** (`src/lib/tie.ts`) — and the bracket uses the opposite.

`match_legs` was a child table until migration 0025 and is gone. It cost three
things at once: a club's record was short by the games it had played (Dream Fail
Team read 30 of 33, and `/records` said 772 where 778 had been played), a 6–6
aggregate arrived as a draw for both clubs when each had won one leg, and half a
cup sat in the wrong Gameweek because the tie carried one between two legs
played a week apart. `player_match_stats` points at `matches`, so a goal scored
in leg 1 could only ever have been filed against the tie.

**Derived** — `standings` (carrying `points` earned, an `adjustment`, and a
generated `total_points`), plus two tables of admin decisions that live outside
it **because a recompute deletes and re-inserts every standings row**:
`standings_overrides` (the order of clubs that are level) and
`standings_adjustments` (points docked or awarded, one row per ruling, with the
reason).

**Archive** — `roster_memberships` (a live log with `joined_on` / `left_on`, not
a photograph), `season_team_snapshots`, `season_awards`.

`season_team_snapshots` is the club as it stood in one season — its name, crest
and manager — and it is also **where manager history lives**. `teams.manager_id`
answers only "who runs this club now", and must: four RLS and storage policies
read `manager_id = current_manager_id()` to decide who may edit a club, upload
its crest and name its captain, so it is unique and a manager on two clubs would
mean write access to both. One person can therefore hold a live club and appear
against a retired one — Tashil Tazim runs The Hate Central FC and ran Chatgaiya
FC in Seasons 1, 3 and 4 — without the two records fighting over one column.

It is written when a season closes, and was back-filled for the seventeen
retired clubs by
[`backfill-manager-history.mjs`](../scripts/backfill-manager-history.mjs).

**Awards an admin gives** — `player_awards`, one table for player of the week
and player of the tournament: one parent apiece, a check constraint keeping the
parent and the kind in step, and the winner's name recorded as it was. Separate
from `season_awards` because closing a season deletes and rebuilds that table
from the results, which would take a hand-picked award with it.

**Content** — `news`, `rule_nodes` (the live draft tree), `rule_publications`
(the whole document, serialised).

**Accountability** — `audit_log`, append-only and not writable by
`authenticated` at all.

## 4 · The engine

In `0002_engine.sql` and `0008_level_teams.sql`:

- `recompute_stage_standings(stage)` rebuilds a table from played matches, then
  ranks it.
- `stage_level_rows(stage)` computes points, goal difference, goals for and
  head-to-head **once**, and both the ranking pass and the admin's tie-break
  screen read it — so the screen and the table can never disagree about who is
  level.
- `rank_stage_standings(stage)` applies total points → GD → GF → head-to-head →
  override → name, and prunes any override whose teams are no longer level.
- `apply_stage_adjustments(stage)` folds the rulings back in after each rebuild,
  so a deduction outlives every later result.
- `trg_match_resolve` derives the winner, and for a two-legged tie writes the
  aggregate back to the parent match.
- `trg_match_advance` moves the winner into the next round **and retracts it**
  when a result is changed or cleared.

## 5 · The guards

- **`enforce_season_lock()`** — on every table that belongs to a season, raises
  if that season is `completed`. This is what makes a closed season read-only in
  fact rather than in the UI.
- **`enforce_season_transition()`** — closing needs `season.close`, reopening
  needs `season.reopen`.
- **`enforce_match_column_capabilities()`** — the fixture / result / Gameweek
  column split, on insert, update and delete.
- **`enforce_team_manager_columns()`** — a manager edits branding and nothing
  else.
- **`is_internal_write()`** — a transaction-local flag set by the engine's own
  triggers, so bracket advancement can change fixture columns on behalf of a
  results-only admin without opening that door to anyone else.

## 6 · What is verified, and how

`npm run db:engine-check` exercises the derived logic inside one rolled-back
transaction: standings, head-to-head, the manual override and its auto-discard,
points adjustments surviving a later result, two-legged aggregates, away goals,
and bracket advancement **and retraction**. 20 assertions, no data left behind.

`npm run db:season-close-check` replays the close sequence against the real
project and asserts the lock in both directions.
