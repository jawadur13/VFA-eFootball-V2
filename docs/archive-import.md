# Bringing the old seasons in

> **Closed record — the import ran on 24 August 2026:** 603 matches and 13
> honours across Seasons 01–07. The part that still applies is **§6, what to
> keep from now on** — everything a new season needs so the archive stays one
> shape. Open work is in [next.md](./next.md).
>
> What VFA has for its finished seasons, what the site can do with it, and what
> every season from here on has to keep.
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

| Page         | With results + champions | Notes                                                 |
| ------------ | ------------------------ | ----------------------------------------------------- |
| Results      | ✅ every match           | each match also gets its own page                     |
| Standings    | ✅ full tables           | derived from the results                              |
| Overview     | ✅ champion, runner-up   |                                                       |
| Competitions | ⚠️ partly                | see the table below — cups get results, not brackets  |
| `/honours`   | ✅                       | and the "most titles" table starts accumulating       |
| Club pages   | ✅                       | old matches, honours strip                            |
| Home page    | ✅                       | the champions shelf appears once one season is closed |
| **Stats**    | ❌ **empty**             | no player data exists for those seasons               |

### What each competition can and cannot show

The four competitions do not come out the same, because a league needs only
results and a cup needs to know its shape.

|                      | VPL (league)                  | VCL / VCC / VSS (cups)                              |
| -------------------- | ----------------------------- | --------------------------------------------------- |
| Results              | ✅                            | ✅                                                  |
| League table         | ✅ **built from the results** | — a cup has no table                                |
| Group tables         | —                             | ❌ you do not know which matches were group matches |
| Bracket              | —                             | ❌ you do not know the rounds                       |
| Champion / runner-up | ✅                            | ✅                                                  |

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

| #   | Table               | What it is                                   | Where it comes from                                                                                                                     |
| --- | ------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `seasons`           | number, name, slug, start/end dates          | you                                                                                                                                     |
| 2   | `teams`             | every club that played                       | mostly exist; departed clubs need creating and can be marked retired                                                                    |
| 3   | `competitions`      | which of VPL/VCL/VCC/VSS ran, and the format | you                                                                                                                                     |
| 4   | `stages`            | one per competition                          | VPL: a `league` stage, which produces the table. Cups: a single `knockout` stage holding every match, which correctly produces no table |
| 5   | `rounds`            | matchday 1, 2, 3 …                           | **skip it** — you do not know them, and §5 explains why it no longer matters                                                            |
| 6   | `competition_teams` | who took part                                | you                                                                                                                                     |
| 7   | `matches`           | both clubs, both scores, `status: 'played'`  | you                                                                                                                                     |
| 8   | `season_awards`     | champion, runner-up                          | you                                                                                                                                     |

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
(a.gameweekNumber ?? Infinity) - (b.gameweekNumber ?? Infinity);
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

season · competitions · stages · groups · rounds · matches ·
standings · gameweeks · competition_teams · **player_match_stats** ·
roster_memberships · season_team_snapshots · season_awards ·
**player_awards** (player of the week and of the tournament, added with the
awards themselves — export `version: 3`)

`match_legs` was the fifteenth until migration 0025 made every leg an ordinary
match. The legs are inside `matches` now, so `version: 4` drops the table
rather than exporting each leg twice.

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

|                             | Old seasons | New seasons | Does it matter?                                          |
| --------------------------- | ----------- | ----------- | -------------------------------------------------------- |
| Results                     | ✅          | ✅          | consistent                                               |
| Standings                   | ✅ derived  | ✅ derived  | consistent                                               |
| Champion / runner-up        | ✅          | ✅          | consistent                                               |
| Top scorer / assists        | ❌ gone     | ✅          | **the one real gap**                                     |
| Gameweeks                   | none        | ✅          | fine — import order carries it, see §5                   |
| Rounds / bracket            | none        | ✅          | cups show results without a bracket                      |
| Squads at the time          | partial     | ✅          | not displayed either way — see [next.md §2.2](./next.md) |
| Crest / manager at the time | ❌          | ✅ snapshot | a renamed club will show its current crest on old pages  |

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
   This reads _and writes_ everything in that project, so treat it as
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
4. **A dry run.** The importer reports what it _would_ create — how many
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

| Old            | This project         | Notes                                                                                                 |
| -------------- | -------------------- | ----------------------------------------------------------------------------------------------------- |
| `seasons`      | `seasons`            |                                                                                                       |
| `tournaments`  | `competitions`       | one per season, mapped onto VPL/VCL/VCC/VSS                                                           |
| `teams`        | `teams`              | matched by name to clubs that already exist                                                           |
| `matches`      | `matches` + `stages` | a stage has to be invented per competition — VPL a `league` stage, the cups one `knockout` stage each |
| `hall_of_fame` | `season_awards`      | champions and runners-up                                                                              |

**And it settles the open question: there is no players table and no scorers
table**, so the old seasons have no leaderboard and cannot be given one. That
is now certain rather than assumed, and §3 is what the site will show for
them.

What still has to be read before any of this is written down as a plan is the
_columns_ — whether `matches` names its clubs by id or by text, whether
`tournaments` says which of the four it is, whether `hall_of_fame` separates
champion from runner-up or stores a position. That is what
`legacy-inspect.mjs` is for.

### What it cannot recover

Whatever the old project did not store. If it has no goalscorer table then the
old seasons have no leaderboard, exactly as §3 describes — reading from a
database rather than a spreadsheet does not create data that was never kept.

Worth checking first, though: if the old project _does_ have scorers, that is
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

| Old table      | Columns                                                                                        | Becomes                        |
| -------------- | ---------------------------------------------------------------------------------------------- | ------------------------------ |
| `seasons`      | `id, name`                                                                                     | `seasons`                      |
| `tournaments`  | `id, name`                                                                                     | `competitions`, one per season |
| `teams`        | `id, name`                                                                                     | `teams`                        |
| `matches`      | `id, created_at, season_id, tournament_id, home_team_id, away_team_id, home_goals, away_goals` | `matches` + an invented stage  |
| `hall_of_fame` | `id, season_id, tournament_id, champion_id, runner_up_id`                                      | `season_awards`                |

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

| Season   | Matches | Titles |                                                                                |
| -------- | ------- | ------ | ------------------------------------------------------------------------------ |
| Season 1 | 40      | 1      |                                                                                |
| Season 2 | **0**   | 1      | a Premier League champion is recorded, with no matches behind it               |
| Season 3 | 27      | 2      | a Premier League champion is recorded, but only Champions League matches exist |
| Season 4 | 98      | 3      |                                                                                |
| Season 5 | 167     | 2      |                                                                                |
| Season 6 | 209     | 2      |                                                                                |
| Season 7 | 62      | 2      |                                                                                |

- **Crown Cup: 0 matches, ever.** Four seasons of it are missing entirely, or
  it was never played.
- **Super Shield: 3 matches**, all in Season 4.
- **Season 8 is in neither database.** The old project ends at Season 7 and
  this one starts at Season 09.

> **Corrected 28 August 2026.** Every answer recorded below about "Season 09"
> was given when I believed it was the next real season. It was not: Season 8
> is the season being played, and Season 9 never existed. The demo season was
> cleared on 28 August. The record stays as it was written — it is what was
> asked and answered at the time — but nothing in it describes the season the
> league is actually in. See [next.md](./next.md) §1.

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

---

## 11 · The plan for Seasons 1–7

Settled by Jawadur on 2026-08-25:

- **Season 09 as it stands is demo data and stays.** It is what he is testing
  against. The real Season 9 starts later, and the demo is cleared then — not
  now, and not by me.
- **Season 8 is still being played**, on another site, and will be handed over
  before Season 9 begins. Not part of this import.
- **The Crown Cup has never been played.** It starts in Season 9. Its zero
  matches are not missing data.
- **The honours that exist are all the honours there were.** Nothing is absent
  from `hall_of_fame`.
- **Seasons 2 and 3 are missing match results permanently** — those records no
  longer exist anywhere.

So the job is Seasons 1 to 7, alongside the demo season, touching neither it
nor the old database.

### What gets written

Into **this** database only. The old project is read and never written.

**1 · Clubs — 24 new rows**

None of the 24 exists here; the eight that do are demo clubs. Each gets a name,
a slug and `status: 'active'`. All 24 slugs come out distinct, including
`Reybon'$ XI` → `reybon-xi`.

Whether any of them should be `retired` is a question I cannot answer from the
data — see the decisions below.

**2 · Seasons — 7 new rows**

`number` 1–7, `status: 'completed'`, `closed_at` set.

`started_on` and `ended_on` stay **null**. The only dates in the old project
are `created_at` on the matches — 2026-02-27 to 2026-05-10 — and those are
when rows were typed into the old site, not when seasons were played. A
fabricated date is worse than none.

**3 · Competitions — one per tournament that has anything that season**

| Old name             | Code | Format        | Stage created                               |
| -------------------- | ---- | ------------- | ------------------------------------------- |
| VFA Premier League   | VPL  | `round_robin` | one `league` stage → **produces the table** |
| VFA Champions League | VCL  | `swiss_ko`    | one `knockout` stage → **no table**         |
| VFA Super Shield     | VSS  | `knockout`    | one `knockout` stage → no table             |
| VFA Crown Cup        | VCC  | —             | **not created** — never played              |

The Champions League choice is the one worth explaining. It clearly had a
group or league phase and a knockout phase — 53 matches in Season 6 — but
nothing records which match was which. One table over all of them would add
group results and knockout results together and call it a standings table,
which would be wrong in a way nobody could see. A `knockout` stage produces no
table at all, and the engine enforces that itself.

So an archived VCL season shows **its results and its champion**, and does not
pretend to a table it cannot honestly build.

**4 · Participants** — worked out from who actually appears in that
competition's matches.

**5 · Matches — 603 rows**

`status: 'played'`, both scores, no Gameweek, no round.

`created_at` is **carried across from the old row** rather than defaulted to
now. That is what makes the archive read in the right order: §5's ordering
falls through to write order, and copying the timestamps reproduces the
original sequence exactly rather than approximately.

**6 · Honours — 13 rows**

Champion and runner-up per season and competition, with the club's name
written as text at import time, the way a season close does it.

Seasons 2 and 3 get their competition and their honour even though the matches
are gone — an award has to hang on a competition row. Those seasons will show
a champion and an empty or partial results list, which is the truth about them.

### What the site will show afterwards

- `/seasons` — 7 archived seasons and the demo one
- Each: **Results** ✓, **Standings** ✓ for the Premier League only, **Overview**
  with champion and runner-up ✓, **Stats** showing the "not recorded" line
- `/honours` — 13 titles, and the "most titles" table starts working
- The home page's champions shelf — Season 7, the most recent closed season
- `/teams` — 32 clubs until the demo eight are cleared

### How it will run

1. **`--dry-run` first, and by default.** It reports every row it would write
   and changes nothing.
2. **One season at a time is possible** (`--season 4`), so a mistake is small.
3. **Idempotent.** Re-running skips what is already there rather than
   duplicating it, keyed on season number and old match id.
4. **Reversible.** `--undo --season 4` removes exactly what that season's
   import created. Nothing else is ever deleted.
5. **The audit log records it**, like every other admin write.
6. It runs against **this** project's service key, which is what gets past the
   season lock — the lock exempts the service role, which is the same door
   `season-close-check` uses.

### What I need decided before writing a line

1. **Season naming.** The old names are "Season 6"; this project uses
   "Season 09" with a zero. Should the archive read **Season 01 … Season 07**
   to match, or keep **Season 1 … Season 7** as they were?

   > <!-- আপনার উত্তর: -->

2. **The 24 clubs — all active?** They will all appear in `/teams` as current
   clubs. Any that no longer exist should be `retired` instead, which keeps
   their pages and their history but marks them departed. I cannot tell which
   from the data. All active is the safe default and retiring later is one
   click each.

   > <!-- আপনার উত্তর: সব active, নাকি কিছু retired? -->

3. **Season 2, which has a champion and no matches at all.** Import it as a
   season with one competition, no results and a title? Or leave Season 2 out
   until the results turn up?

   > <!-- আপনার উত্তর: -->

Answer those three and I will write the importer, run the dry run, and show
you what it would do before anything is written.

---

## 12 · Done — Seasons 1 to 7 are in

Run on 2026-08-25 against the answers in §11: names zero-padded to
**Season 01…07**, all 24 clubs **active** (retire any of them from the Teams
list once you know which), and **Season 02 imported with its title and no
matches**, since those results are gone for good.

|         |                                          |
| ------- | ---------------------------------------- |
| Clubs   | 24 new, 32 in total with the demo eight  |
| Seasons | 7, all `completed` and locked            |
| Matches | 603                                      |
| Honours | 26 rows — 13 champions and 13 runners-up |

Short names had to be invented; the old project has none. They follow the
football habit of using a club's own word rather than its suffix — Astral
Warriors is AST, FC Narsingdi Blasters is NAR, The Destroyers FC is DES — and
Chaos FC is CHS because Chatgaiya already took CHA. All 24 are distinct, none
is used as a key, and every one can be changed in the admin panel.

### The tables built themselves

Nothing about a league table was imported. Season 01's Premier League came out
of the engine from 40 results:

```
 #  Club                     P   W  D  L   GF  GA  Pts
 1  Chatgaiya FC            10   8  0  2   25   7   24
 2  Ginger FC               10   6  3  1   21  12   21
 3  FC Narsingdi Blasters   10   5  3  2   17  10   18
 …
```

### One thing worth a look

**Season 01's champion is not the club at the top of its table.** The honours
say FC Narsingdi Blasters; the table, built from the results, has Chatgaiya FC
first on 24 points and Narsingdi third on 18.

Both are shown, because both are what the data says. Seasons 04 to 07 all
agree, so this is Season 01 alone. Two likely explanations:

- the league was decided by a final or a playoff rather than by the table
- Season 01's results are incomplete — clubs have played 8 or 10 matches, not
  the same number, so it is not a finished round-robin either way

Nothing to fix in the import: it carried faithfully what was there. But if you
remember which it was, that is worth knowing before someone reads the page and
reports it as a bug.

**Answered on 2026-08-25, and fixed — see §13.** Season 01 was a league _and_
a knockout: a round-robin, then two semi-finals, a final and a third-place
match. The import had put the playoff into the league table.

### A note for the next import

Writing straight to the database is the only way past the season lock, and it
goes around the cache the public pages read through — so the site kept serving
what it had cached until the dev server was restarted. The importer says so now
when it commits. Not a defect, but the kind of thing that costs an hour if
nobody writes it down.

---

## 13 · Season 01 was a league and a knockout

Jawadur identified the last four matches from the results page: two
semi-finals, the final, and a third-place play-off. The old database recorded
them in the same flat list as the league, so the import put them in the table.

Two things gave it away before he said so, and both now make sense:

- clubs had played **8 or 10** matches rather than the same number
- the champion sat **third** in its own table

### The fix

The four matches moved into a knockout stage of the same competition. No
result changed — same scores, same clubs, same home and away, same timestamps.
Only which stage they belong to.

The table was not edited. Moving a match fires the recompute trigger for the
stage it left, so `standings` rebuilt itself:

```
 #  Club                     P   W  D  L   GF  GA  GD  Pts
 1  Chatgaiya FC             8   7  0  1   21   6  15   21
 2  Ginger FC                8   5  2  1   17  12   5   17
 3  FC Narsingdi Blasters    8   4  2  2   16  10   6   14
 4  Wretchedly Terrible FC   8   3  3  2   26  14  12   12
 …
 9  Matriskx FC              8   0  0  8    1  33 -32    0
```

Every club now has eight matches, and **the four semi-finalists are exactly the
top four** — which is the confirmation that the format was read correctly, and
was not something either of us arranged.

The champion is no longer a contradiction: FC Narsingdi Blasters finished third
in the league and won the final 0–1. Both facts are on the site, and they agree.

### The shootout whose score is gone

The semi-final finished FC Narsingdi Blasters 0–0 Ginger FC, and Narsingdi
played the final — so they won the shootout. The score of it was never recorded
and cannot be recovered.

The engine derives every winner and refuses a hand-set one: _"The winner is
always derived; a hand-set value is never trusted."_ That rule is right, and it
had one gap this walked into. Both ways out without changing it were bad —
inventing a score puts a fabrication on a page that reads as a record, and
leaving it alone throws away something known because something else is not.

So **migration 0013** adds `matches.penalty_winner_team_id`: who won the
shootout, consulted **only** where penalties were played and the score is
absent. Deliberately the last branch in the resolver, so a recorded score
always decides it first and the two can never disagree. A constraint keeps it
to one of the two clubs actually playing.

Five assertions in `engine-check` hold it in place, including the two that
matter most: that a recorded score outranks a named winner, and that a club not
in the match is refused. 25/25.

### If this happens again

`scripts/fix-season-01.mjs` is written for this one season and finds its four
matches by club and score rather than by position, so it cannot quietly move
the wrong ones. Season 8, when it arrives, may have its own shape — that is a
conversation, not a script to re-run.

Seasons 04 to 07 were checked for the same pattern and do not have it: their
last matches are ordinary league fixtures between assorted clubs, and their
champions already agreed with their tables.
