# 01 · Requirements

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> Describes what the platform does today. The reasoning behind each choice is in
> [`docs/audit/06-decisions-and-revised-plan.md`](./audit/06-decisions-and-revised-plan.md) (D1–D50).

## 1 · The competitions

Four, always present in every season, though a season may run fewer:

| Code    | Name                 | Format                                 |
| ------- | -------------------- | -------------------------------------- |
| **VPL** | VFA Premier League   | Double round-robin, fixtures generated |
| **VCL** | VFA Champions League | Swiss or groups, then a knockout       |
| **VCC** | VFA Crown Cup        | Single-elimination bracket             |
| **VSS** | VFA Super Shield     | Knockout                               |

A competition is made of **stages** (`league`, `group`, `swiss`, `knockout`),
and a knockout stage of **rounds**. Groups sit under a group stage.

## 2 · Matches

- A match belongs to one competition and one stage, and optionally to a group, a
  round and a **Gameweek**.
- **Gameweeks are season-scoped and competition-agnostic** (D1/D26): one
  numbered week covers every competition at once, with a single deadline.
  Exactly one is current, and an admin says which — it is never derived from
  dates (D32).
- A deadline is **informational** (D6). A late result is still recorded; a match
  may be marked postponed at the admins' discretion.
- Knockout ties may be **two-legged** (D3). The aggregate, the away-goals rule
  where enabled, and penalties are all applied by the database — the winner is
  never typed in.
- A fixture with no Gameweek is unpublished and stays off the public fixtures
  page; a **played** match is always visible (D36).

## 3 · Results and statistics

- Admins enter the score. Everything else follows: winner, standings, rank,
  bracket advancement, and its **retraction** if the result is corrected.
- Player statistics are **goals and assists only** (D4) — no line-ups, no
  appearances. A player can only be credited in a match one of their clubs
  played.
- Leaderboards exist per competition and combined across the season, as top
  scorers, top assisters and goal involvement (D49).

## 4 · Standings

Ranked by points → goal difference → goals scored → head-to-head among the
teams that are level → **the admins' decision** → club name, which is stable.

The manual decision (D19–D21) applies only while the teams remain exactly
level, and the engine discards it automatically the moment a result separates
them. Nothing marks it on the public table.

An admin holding `standings.adjust` may also **dock or award points** by ruling
(rulebook §15.2). The Pts column shows the adjusted total with an asterisk and
the reason is printed under the table — a table whose points do not follow from
its own results reads as a bug unless it says why. Rulings are stored apart from
the derived standings, so they survive every later result.

## 5 · Seasons

- Seasons are **kept, not reset** (D12/D14). Clubs, players and managers carry
  across; only competition data belongs to a season.
- Numbers are explicit, never "previous + 1", so VFA can start at 9 and
  back-fill 1–8 later (D38/D46).
- Exactly one season is active at a time.
- **Closing** a season writes its honours and squad snapshots, stores the
  published rulebook against it, and then locks it: the database refuses every
  write to that season's competitions, matches, legs, stats, Gameweeks and
  overrides (D18).
- **Reopening** is the owner's alone (D37), and is written to the audit log.

## 6 · Honours

Champion, runner-up, top scorer and most assists — per competition, plus a
season-wide Golden Boot and assists award (D16/D39/D49). Ties are stored as
joint winners, never forced to one. Names are recorded as they were at the time,
so a rename or a transfer never rewrites history.

## 7 · People and clubs

- Clubs, players and managers are **never deleted** (D30/D34). A club that
  leaves is made inactive: it is not offered when a new season is built, and stays visible in
  the archive. A player who leaves is unassigned and retired, keeping every goal
  they ever scored.
- A player may be hard-deleted **only** when they have no recorded statistics —
  a fresh typo, nothing more.
- A manager without a club keeps their login and their profile page (D44).
- Squad membership is logged continuously (D43), so an archived squad shows who
  was actually there in Gameweek 5, not whoever happened to remain at the end.

## 8 · Content

- **News** is markdown, written in the shared editor, with internal links to
  clubs, players, competitions, articles and rule points (D25/D41).
- **The rulebook** is a tree, numbered by position rather than by hand, edited
  as a draft and published as a whole document (D8/D22/D23/D24). Every point has
  a permanent anchor, so a rule can be cited in a dispute.

## 9 · Administration

- Three tiers — owner, super admin, admin — and fifteen capabilities. See
  [02-roles-permissions.md](./02-roles-permissions.md).
- Every change is recorded in an append-only audit log (D42).
- Images are uploaded rather than linked (D2/D33), with type and size limits
  enforced by the storage bucket itself.
- A season can be exported as JSON at any time (D12).
