# Bringing the old seasons in

> What VFA has for its finished seasons, what the site can do with it, and what
> every season from here on has to keep so the archive stays one shape.
>
> **পুরনো সিজনগুলো তোলার নথি।** আপনার কাছে যা আছে তা দিয়ে কী দেখানো যাবে, আর
> নতুন সিজনে কী কী রাখলে পুরনোগুলোর সাথে মিল থাকবে।

---

## 1 · What exists

Jawadur has, for the seasons already played:

- **every match result** — as a raw list: two clubs and a score
- **every season's champion and runner-up**

and does **not** have:

- top scorers or assists — those were not kept, and are gone
- **Gameweeks** — none were recorded
- **which round a cup match belonged to** — for VCL, VCC and VSS nobody now
  knows which results were group matches and which were knockout, or which
  knockout round any of them was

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
| Competitions | ⚠️ partly | see the table below — cups get results, not brackets |
| `/honours` | ✅ | and the "most titles" table starts accumulating |
| Club pages | ✅ | old matches, honours strip |
| Home page | ✅ | the champions shelf appears once one season is closed |
| **Stats** | ❌ **empty** | no player data exists for those seasons |

### What each competition can and cannot show

The four competitions do not come out the same, because a league needs only
results and a cup needs to know its shape.

| | VPL (league) | VCL / VCC / VSS (cups) |
|---|---|---|
| Results | ✅ | ✅ |
| League table | ✅ **built from the results** | — a cup has no table |
| Group tables | — | ❌ you do not know which matches were group matches |
| Bracket | — | ❌ you do not know the rounds |
| Champion / runner-up | ✅ | ✅ |

So the honest shape of an imported cup is **a list of results and a champion**,
which is most of what anyone looks up anyway. The engine already refuses to
invent the rest: `recompute_stage_standings` deletes and returns for a
knockout stage rather than producing a table that would mean nothing.

Practically, that means each old cup goes in as **one knockout stage holding
every match**, with no rounds and no bracket wiring. Nothing on the page will
claim to know more than you do.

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
| 4 | `stages` | one per competition | VPL: a `league` stage, which produces the table. Cups: a single `knockout` stage holding every match, which correctly produces no table |
| 5 | `rounds` | matchday 1, 2, 3 … | **skip it** — you do not know them, and §5 explains why it no longer matters |
| 6 | `competition_teams` | who took part | you |
| 7 | `matches` | both clubs, both scores, `status: 'played'` | you |
| 8 | `season_awards` | champion, runner-up | you |

`standings` is **not** on this list. Do not import it — it is written by the
engine and importing it would only create something to contradict.

---

## 5 · Ordering, and a bug this found

A match has no date. Nothing in VFA schedules by date — you confirmed that — so
matches are ordered by Gameweek, then competition, then round.

An imported season has none of those. My first draft of this document said
"give every match a round"; you cannot, because you do not know them. So the
question became what happens when every rule ties.

**The answer was: nothing sensible, because of a bug.** The comparison read

```ts
(a.gameweekNumber ?? Infinity) - (b.gameweekNumber ?? Infinity)
```

and `Infinity - Infinity` is **NaN**, not 0. NaN is `!== 0`, so the function
returned NaN and every rule below it — competition, round, club name — never
ran at all. Two matches with no Gameweek is not a corner case here: it is
every match of every season you want to import.

Fixed, with seven tests over it. The order now falls through to **the order the
rows were written**, so an imported season comes back in the order you gave it.
Which means:

> **Import each season's matches in the order they were played**, and the
> archive will read in that order. Nothing else is needed — no Gameweeks, no
> rounds, no dates.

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
| Gameweeks | none | ✅ | fine — import order carries it, see §5 |
| Rounds / bracket | none | ✅ | cups show results without a bracket |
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

---

## 9 · Importing straight from the old Supabase project

Yes — if the old data still lives in a Supabase project, it can be read from
there and written into this one. That is a better starting point than a
spreadsheet, because the shape is already relational and nothing has to be
re-typed.

### The old project is being deleted — so dump it first

Jawadur is not keeping the old database. That changes the order of work more
than anything else in this document.

**`npm run legacy:dump` before anything else, and before deleting that
project.** It copies every readable row into `legacy-data/*.json` with no
mapping, no cleaning and no interpretation — whatever the rows are is what
lands on disk. An import can be got wrong and run again; a source that has
been deleted cannot, and a bug in a transformation written today would be
found after the only copy was gone.

It writes a `manifest.json` beside the data saying where it came from and
when, because a folder of JSON with no such note is a puzzle for whoever opens
it next.

**Keep that folder.** Commit it, or put it somewhere backed up. It is seasons
of VFA history and it will shortly be the only copy.

The dump exits non-zero if any table could not be read, and says so, precisely
so that "it looked fine" is never the reason a project got deleted early.

### How to hand over access, safely

Credentials go in **`.env.legacy`**, not `.env.local` — a borrowed key for a
database that is about to be deleted has no business sitting beside the ones
this project runs on. Both are covered by the `.env*` rule in `.gitignore`:

```
LEGACY_SUPABASE_URL=https://<old-project-ref>.supabase.co
LEGACY_SUPABASE_KEY=<key>
```

Anything typed into a chat window stays in that conversation's record. For a
project that is being deleted anyway the window of risk is short, but rotating
the key once the dump is done still costs nothing.

**Which key.** In order of preference:

1. **The publishable / anon key**, if the old project's tables are readable
   with it. Least power: it can only do what a visitor to that site could.
   Try this first — `legacy-inspect.mjs` will say plainly if it is refused.
2. **The `service_role` key**, if row-level security blocks the anon key.
   This reads *and writes* everything in that project, so treat it as
   temporary: add it, let the import run, remove the line, and rotate the key
   in the Supabase dashboard afterwards. Nothing here ever writes to the old
   project, but the key itself does not know that.

**If you would rather share no key at all**, export the tables from the
Supabase dashboard — SQL editor, or Table editor → Export CSV — and drop the
files in the project. The importer can read files just as well; it only
changes where the reading happens.

### What happens then

1. **`npm run legacy:dump`** — every row onto disk, before anything else.
2. **`npm run legacy:inspect`** — connects, lists what it can read,
   counts the rows, prints one of each so the columns are visible. It writes
   nothing to either database. PostgREST has no catalogue to ask, so it
   guesses the usual table names and reports the misses; `--table <name>`
   covers anything it did not guess.
3. **I write the mapping.** Old columns → this schema, decided against what
   step 1 actually found rather than against what either of us assumes is
   there.
4. **A dry run.** The importer reports what it *would* create — how many
   seasons, clubs, matches, awards, and every club name it could not match to
   an existing one — and writes nothing.
5. **The real run**, once the dry run reads correctly.
6. **Only then**, delete the old project.

### What will need your decisions, not mine

- **Club names that do not match.** An old "Man City" against today's
  "Manchester City" is one club; an old club that no longer exists needs
  creating and marking retired. Only you know which is which, so the dry run
  lists them and asks.
- **Which competition an old tournament was.** If the old project names them
  differently, the mapping to VPL/VCL/VCC/VSS is yours to confirm.
- **Seasons that overlap.** If Season 8 exists in both, we decide whether to
  import, skip, or merge before anything is written.

### What the old project holds

Jawadur's Table Editor lists five tables:

```
hall_of_fame · matches · seasons · teams · tournaments
```

They map onto this schema almost one to one, which is the good case:

| Old | This project | Notes |
|---|---|---|
| `seasons` | `seasons` | |
| `tournaments` | `competitions` | one per season, mapped onto VPL/VCL/VCC/VSS |
| `teams` | `teams` | matched by name to clubs that already exist |
| `matches` | `matches` + `stages` | a stage has to be invented per competition — VPL a `league` stage, the cups one `knockout` stage each |
| `hall_of_fame` | `season_awards` | champions and runners-up |

**And it settles the open question: there is no players table and no scorers
table**, so the old seasons have no leaderboard and cannot be given one. That
is now certain rather than assumed, and §3 is what the site will show for
them.

What still has to be read before any of this is written down as a plan is the
*columns* — whether `matches` names its clubs by id or by text, whether
`tournaments` says which of the four it is, whether `hall_of_fame` separates
champion from runner-up or stores a position. That is what
`legacy-inspect.mjs` is for.

### What it cannot recover

Whatever the old project did not store. If it has no goalscorer table then the
old seasons have no leaderboard, exactly as §3 describes — reading from a
database rather than a spreadsheet does not create data that was never kept.

Worth checking first, though: if the old project *does* have scorers, that is
the one gap in this whole document closing itself, and the answer changes.

> **Your answer / আপনার উত্তর:**
> <!-- পুরনো Supabase প্রজেক্টে কী কী টেবিল আছে জানেন? scorer ডেটা আছে কি? -->

---

## 10 · What the old project actually holds

Read on 2026-08-25 with the anon key. Nothing was written to it, and nothing
will be. **651 rows are already dumped to `legacy-data/`** — that folder is the
copy that survives the project being deleted.

### The schema

Five tables, all keyed by integer id, every reference resolving inside the
dump. It maps onto this project almost exactly:

| Old table | Columns | Becomes |
|---|---|---|
| `seasons` | `id, name` | `seasons` |
| `tournaments` | `id, name` | `competitions`, one per season |
| `teams` | `id, name` | `teams` |
| `matches` | `id, created_at, season_id, tournament_id, home_team_id, away_team_id, home_goals, away_goals` | `matches` + an invented stage |
| `hall_of_fame` | `id, season_id, tournament_id, champion_id, runner_up_id` | `season_awards` |

The four tournaments are the four that still run: Premier League, Champions
League, Crown Cup, Super Shield.

### The data is clean

Checked, not assumed:

- 603 matches, **no null scores**
- **no match references a club that is missing** from the teams table
- **no club plays itself**
- every `hall_of_fame` row has both a champion and a runner-up
- match `id` order is the same as `created_at` order — so importing in id
  order reproduces the order they were entered, which §5 makes the order they
  are displayed in

### What is thin, and needs a decision

| Season | Matches | Titles | |
|---|---|---|---|
| Season 1 | 40 | 1 | |
| Season 2 | **0** | 1 | a Premier League champion is recorded, with no matches behind it |
| Season 3 | 27 | 2 | a Premier League champion is recorded, but only Champions League matches exist |
| Season 4 | 98 | 3 | |
| Season 5 | 167 | 2 | |
| Season 6 | 209 | 2 | |
| Season 7 | 62 | 2 | |

- **Crown Cup: 0 matches, ever.** Four seasons of it are missing entirely, or
  it was never played.
- **Super Shield: 3 matches**, all in Season 4.
- **Season 8 is in neither database.** The old project ends at Season 7 and
  this one starts at Season 09.

None of that blocks an import. A season with a champion and no matches still
shows its champion; a competition with no matches simply is not created for
that season. But it is better to know now than to discover it on the site.

### The thing that needs deciding first

**The live database is demo data.** Its eight clubs are Bayern Munich, FC
Barcelona, Inter Milan, Juventus, Liverpool, Manchester City, Paris
Saint-Germain and Real Madrid — none of which is a VFA club. The real ones are
the 24 in the old project: Astral Warriors, Blaze Dominion FC, VAR Team,
Lieutenant FC, Apex Aces and the rest.

So **not one of the 24 old clubs matches anything in the live database**, and
the live Season 09 — 64 matches, 185 players, 6 Gameweeks — is placeholder
too.

That makes this a question about the live database rather than about the
import, and it is not mine to answer:

> **Is the current Season 09 real, or is it test data to be cleared before the
> real history goes in?**
>
> **আপনার উত্তর:**
> <!-- -->

If it is test data, the clean order is: clear it, import the 24 real clubs,
then import Seasons 1–7, then set up the real current season. If any of it is
real, nothing is deleted and the import adds alongside it.

Nothing will be removed from either database until you answer that.
