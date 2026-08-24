# Bringing the old seasons in

> What VFA has for its finished seasons, what the site can do with it, and what
> every season from here on has to keep so the archive stays one shape.
>
> **পুরনো সিজনগুলো তোলার নথি।** আপনার কাছে যা আছে তা দিয়ে কী দেখানো যাবে, আর
> নতুন সিজনে কী কী রাখলে পুরনোগুলোর সাথে মিল থাকবে।

---

## 1 · What exists

Jawadur has, for the seasons already played:

- **every match result**
- **every season's champion and runner-up**

and does **not** have:

- top scorers or assists — those were not kept, and are gone

That last one is worth stating plainly because it decides the shape of
everything below: **a result can be re-entered from anywhere; who scored
cannot be reconstructed from it.**

---

## 2 · The good news: tables are derived, not entered

You do not need the old league tables. Enter the results and Postgres builds
them: `recompute_stage_standings` fires on every match write and produces
played, won, drawn, lost, goals for, goals against, goal difference, points and
rank — plus the form guide.

This is better than importing the tables you have, not merely easier. A
hand-kept table can disagree with the results it came from; a derived one
cannot. If an old table and the imported results ever disagree, the results are
what happened and the table was wrong.

Tie-breaks work the same way — head-to-head, goal difference, goals scored are
all applied by the engine. Where two clubs finish genuinely level, an admin
records the order, exactly as for a live season.

---

## 3 · What each old season will show

| Page | With results + champions | Notes |
|---|---|---|
| Results | ✅ every match | each match also gets its own page |
| Standings | ✅ full tables | derived from the results |
| Overview | ✅ champion, runner-up | |
| Competitions | ✅ | stages, groups, brackets where they applied |
| `/honours` | ✅ | and the "most titles" table starts accumulating |
| Club pages | ✅ | old matches, honours strip |
| Home page | ✅ | the champions shelf appears once one season is closed |
| **Stats** | ❌ **empty** | no player data exists for those seasons |

The Stats page now says so in as many words — "Goals and assists were not
recorded for this season" — rather than "No goals recorded yet", which would
claim a season that was played had no goals in it. That distinction is a real
check (`seasonHasPlayerStats`) and not a guess: it asks whether the season has
a single `player_match_stats` row.

---

## 4 · What an import needs, per season

Minimum, in this order — each row depends on the ones above it.

| # | Table | What it is | Where it comes from |
|---|---|---|---|
| 1 | `seasons` | number, name, slug, start/end dates | you |
| 2 | `teams` | every club that played | mostly exist; departed clubs need creating and can be marked retired |
| 3 | `competitions` | which of VPL/VCL/VCC/VSS ran, and the format | you |
| 4 | `stages` | at least one per competition | a league needs one "League Stage"; a cup needs its knockout stage |
| 5 | `rounds` | matchday 1, 2, 3 … | **see §5 — this is the one people skip and regret** |
| 6 | `competition_teams` | who took part | you |
| 7 | `matches` | both clubs, both scores, `status: 'played'` | you |
| 8 | `season_awards` | champion, runner-up | you |

`standings` is **not** on this list. Do not import it — it is written by the
engine and importing it would only create something to contradict.

---

## 5 · The one trap: ordering

A match has no date. Nothing in VFA schedules by date — you confirmed that —
so the archive orders matches by **Gameweek, then competition, then round**.

An imported match with none of those falls through to the last resort, which
is alphabetical by home club. A season's Results page would then read as a
jumble: Arsenal's matches, then Bayern's, then Chelsea's, with no sense of a
season progressing.

So give every imported match **a round** (or a Gameweek). One `rounds` row per
matchday per stage is cheap, and it is the difference between an archive that
reads like a season and one that reads like a spreadsheet sorted by accident.

---

## 6 · What to keep from now on

The season export already covers everything. `/admin/seasons` → Export writes
one JSON holding fourteen tables:

season · competitions · stages · groups · rounds · matches · match_legs ·
standings · gameweeks · competition_teams · **player_match_stats** ·
roster_memberships · season_team_snapshots · season_awards

plus clubs, players and managers for context, because the rest is unreadable
without them.

**So the answer to "what should I keep" is: run the export when a season
closes, and keep the file.** Nothing else is needed.

But one habit matters more than the file, and it is the reason this document
exists:

> ### Enter goals and assists as the results go in
>
> Everything else in that export can be reconstructed from the results if it
> is ever lost. Who scored cannot. That is exactly what happened to the old
> seasons, and it is the only permanent hole in the archive.

Two minutes per match at entry time is the whole cost. The match page, the
Golden Boot race on the home page, every player's page, and the top-scorer
awards written at season close all come from it.

---

## 7 · Consistency between old and new

Where old seasons will differ from new ones, and whether it matters:

| | Old seasons | New seasons | Does it matter? |
|---|---|---|---|
| Results | ✅ | ✅ | consistent |
| Standings | ✅ derived | ✅ derived | consistent |
| Champion / runner-up | ✅ | ✅ | consistent |
| Top scorer / assists | ❌ gone | ✅ | **the one real gap** |
| Gameweeks | probably none | ✅ | fine — rounds are enough for ordering |
| Squads at the time | partial | ✅ | not displayed either way — see [reminders.md §2](./reminders.md) |
| Crest / manager at the time | ❌ | ✅ snapshot | a renamed club will show its current crest on old pages |

Only two are worth a decision:

1. **Top scorers for old seasons.** They cannot be recovered. The honest
   options are to leave the gap explained (what the site does now) or, if
   partial records exist somewhere, import what there is and accept that some
   seasons have a leaderboard and some do not. My advice: leave it. A partly
   filled leaderboard invites the question "is this the real top scorer or
   just the ones we happened to write down", and there is no good answer.

2. **Crests and names at the time.** New seasons snapshot them at close; old
   ones cannot. If a club has been renamed since, its old season pages will
   show today's name and crest — except in the honours, where the name is
   stored as text at the moment of closing and stays correct. Worth knowing
   before someone reports it as a bug.

---

## 8 · How to actually do the import

Not built yet. When you are ready, the shape that fits this project is the one
the rulebook already uses: a script under `scripts/` that reads a file you
prepare and writes through the same rules the admin panel does, so nothing can
enter the database in a state the app could not have produced.

What I would need from you to write it: one finished season in whatever format
you have it — a spreadsheet, a text file, a Discord export, anything — and I
will shape the importer around that rather than asking you to reshape your data
around the importer.

> **Your answer / আপনার উত্তর:**
> <!-- কোন ফরম্যাটে ডেটা আছে? কয়টা সিজন? -->
