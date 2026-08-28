# Players, seasons and the draft

> Every season VFA rebuilds every squad from scratch. This is how the database
> should hold that: one permanent player, many season contracts, and a draft
> that takes minutes instead of an evening.
>
> **প্রতি সিজনে সব স্কোয়াড নতুন করে হয়। প্লেয়ার একজনই থাকবে, তার সিজনভিত্তিক
> ক্লাব আলাদা করে রাখা হবে, আর ড্রাফট করতে সন্ধ্যা নয় — কয়েক মিনিট লাগবে।**
>
> **Built on 27 August 2026**, all seven phases. §10 is the plan it was built
> from, §11 is the walk-through, and §12–13 are your answers. What changed
> against the plan is noted at the end of §10.

---

## 1 · The problem, stated exactly

- Every season, every club drafts a **new squad from nothing**. Continuity
  between seasons is the exception, not the rule.
- Clubs join and leave between seasons — 8 clubs one season, 16 the next.
- Squads have no fixed size. Usually 28–30, rarely below 24, and one club once
  had 40.
- eFootball keeps releasing new cards, so the pool of players grows and shifts.
- A season therefore starts with several hundred player-to-club decisions.

What must survive all of that: **one player is one player** — the same person
across every season they ever played, whatever eFootball card they were, with
one profile, one career record, and a clear list of which club they were at
when.

## 2 · What the database already gets right

Worth saying first, because it means the answer is mostly workflow, not a
rebuild.

| Table                | Holds                                                                                                               | Answers                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `players`            | The person. One row, forever.                                                                                       | Who is this?                              |
| `roster_memberships` | season × club × player, with `joined_on` / `left_on`, and the name, position and shirt number **as they were then** | Which club were they at, in which season? |
| `player_match_stats` | goals and assists per match, carrying `team_id`                                                                     | What did they do, and who for?            |

Three things fall out of that shape for free:

- A **career record** is `player_match_stats` grouped by player. A **season
  record** is the same, filtered through the match to its season. Neither needs
  a new column.
- A player who changes club keeps every goal they ever scored, credited to the
  club they scored it for, because the club is on the stat row and not inferred
  from where they are now.
- A club leaving the league takes nothing with it. Its matches, its results and
  its players' records all stay.

`roster_memberships` is already written as it happens — an assignment opens a
row, a release closes it. That is the hard half, and it is done.

## 3 · The part that is broken, and makes duplicates inevitable

Releasing a player today does two things:

```
players.team_id → null          correct
players.status  → 'retired'     this is the bug
```

`/admin/players` lists only `status = 'active'`, and **nothing anywhere sets a
player back to active** — there is a reinstate action for managers, none for
players.

So the moment a squad is cleared at the end of a season, those players vanish
from the admin panel permanently. Next season the only way to put a name into a
squad is to type it again — which creates a **second row for the same person**
and splits their career in half. Not a risk: the current workflow produces it
by design.

Releasing a player means "not at a club right now". The word for that is **free
agent** — your answer in §12.1 — and `retired` should mean what it means for
clubs and managers: gone from the league, deliberately, with a way back.

## 4 · The model: identity, contract, performance

Three ideas that must never collapse into one another:

**Identity** — `players`. The person. Created once, never deleted, never
removed by a release. `team_id` on it means "where they are right now"; `null`
is a normal, visible state.

**Contract** — `roster_memberships`. One row per season per club per player,
with the dates they were there. The only honest answer to "who was in this
squad in Season 6".

**Performance** — `player_match_stats`, and the awards. Attached to the match,
so it is fixed in time and cannot be rewritten by a later transfer.

Everything the eight requirements ask for is a query over those three.

## 5 · How the system knows a player already exists

You asked the sharpest version of the question: at draft time, with hundreds of
names, **how does anyone know whether this player already has a profile?**

They should not have to know. Remembering four hundred names is not something a
person can do, so it has to stop being something a person does.

Since one footballer is one player here — whatever card they are — **the name
is the identity**, which makes this tractable.

### 5.1 · A key the database enforces

A generated column holding the name reduced to letters and digits, lower-cased,
accents stripped: `erling haaland`, `ERLING-HAALAND` and `Èrling Haaländ` all
become `erlinghaaland`. A unique index on it.

(Folding an accent cannot add a letter, so `Håland` and `Haaland` stay two
different keys — that is what §5.2 is for.)

An exact duplicate stops being a mistake anyone can make — in the admin panel,
from a script, or through an import.

### 5.2 · Fuzzy matching, for what a key cannot catch

A key catches `Erling Haaland` twice. It does not catch `E. Haaland`, `Erling
Braut Haaland`, or a slip like `Halaand`.

Postgres does, with `pg_trgm` — trigram similarity, an index for it, and a
score between 0 and 1. **All three extensions this needs — `pg_trgm`,
`unaccent`, `fuzzystrmatch` — are available in your Supabase project and not
yet installed.** Turning them on is one line of one migration.

That turns "does this player exist" from a question with no answer into a query
that returns _Erling Haaland — 0.72_.

### 5.3 · Search first, create second — the part that actually solves it

The two mechanisms above are useless if the screen still offers an empty "Add
player" form as the first thing you see, because a form asks you to remember.

So the flow inverts. **The only route to creating a player runs through a
search that shows what already exists.** You type `haal`, and before any form
appears:

```
Erling Haaland      free agent · Seasons 06–07 · 24 goals, 6 assists
Alfie Haaland       Blaze Dominion FC · Season 07 · 1 goal
                    ─────────────────────────────
                    + Create a new player called "haal"
```

Create is the **last row of the results**, not a button in the corner. Each
result carries enough to recognise a person — which clubs, which seasons, what
they did — because "is this the same Haaland?" is a question about a career,
not about a spelling.

If you take the create option anyway while something similar exists, one
confirmation stands in the way: _"Erling Haaland already exists — Seasons
06–07, 24 goals. Is this a different person?"_

### 5.4 · Two real footballers with the same name

Your answer in §12.2: putting the club in the name — `Danilo (Juventus)` — is
not acceptable, because that name is what shows on the site, in a bracket,
where it does not belong.

So the name stays clean and the difference goes somewhere the public never
sees: an optional **`disambiguator`**, admin-only, that is part of the unique
key and nothing else.

| `name` | `disambiguator` | Public sees | Admin sees         |
| ------ | --------------- | ----------- | ------------------ |
| Danilo | `Juventus`      | Danilo      | Danilo · Juventus  |
| Danilo | `Palmeiras`     | Danilo      | Danilo · Palmeiras |

Empty for every player but the handful that need it. The unique key becomes
name + disambiguator, so a second Danilo can exist — but only by someone
deliberately writing down why they are a different person, which a typo never
does.

In practice the search results already show clubs and seasons, so you would
tell them apart before reading the field at all.

### 5.5 · Merge, for the ones that get through

Some will, especially any made before this exists. So there is a repair: pick
two players, choose which survives, and every match stat, roster row, award and
man-of-the-match moves onto the survivor before the other is deleted. Fully
audited, and the numbers still add up afterwards because nothing is thrown
away.

**Right now there are no duplicates at all** — 185 players, none repeated even
loosely. That is the argument for doing this before the first real draft rather
than after it: today it is prevention; after a season of auctions it is
archaeology.

## 6 · Mid-season transfers

**Yes — the model supports them, and they show on the player's profile.** This
is the case that proves the shape is right, so it is worth spelling out.

A transfer in the middle of a season is two writes, both of which the code
already makes:

1. **Close the old membership** — `left_on` is set on the row for the club they
   are leaving.
2. **Open a new one** — a fresh `roster_memberships` row for the club they
   join, with its own `joined_on`.

Nothing is overwritten. The season then holds **two membership rows** for that
player, which is exactly what happened.

And because `player_match_stats` carries `team_id` on every row, the goals
split on their own: eight for Astral Warriors in the first five Gameweeks and
three for Blaze Dominion after it are eleven for the season, credited two ways,
with no rule needed to divide them.

So a player page can say:

```
Season 08    Astral Warriors      GW 1–5      6 played, 8 goals
             Blaze Dominion FC    GW 6–12    11 played, 3 goals
```

**One thing needs deciding, and it is a real gap.** `joined_on` and `left_on`
are calendar dates, but this site has no calendar — a match belongs to a
Gameweek and nothing finer (D1). Today a transfer records _"joined on 26
August"_, and the page above would have to guess which Gameweek that was.

I would record the Gameweek too: two nullable columns, `joined_gameweek_id` and
`left_gameweek_id`, filled from the current Gameweek when the move is made. The
dates stay for ordering; the Gameweek is what gets shown. See §13.1.

## 7 · The draft, which is where the time actually goes

Sixteen clubs of thirty is nearly five hundred decisions. No schema makes that
pleasant if each one is a form. Two screens fix it.

### 7.1 · Squad builder — one club at a time

The pool on the left, the club's squad on the right, one search box across the
pool, and a single click to move a player either way. Every click writes what
the current form writes — `players.team_id`, and a `roster_memberships` row
opened or closed — so nothing about the history changes; only the number of
keystrokes does.

Roughly ninety seconds per club instead of twenty minutes.

### 7.2 · Paste the auction sheet

An auction produces a list, not a set of intentions. So: paste it, and the
screen shows three groups **before writing anything**:

|               |                                                                                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Matched**   | Names resolving to exactly one existing player. Assign them all.                                                                                |
| **Ambiguous** | Names matching more than one player closely. One dropdown each.                                                                                 |
| **New**       | Names nothing matches. Create them — with a warning where one is a letter away from someone who exists, because that is what a typo looks like. |

Nothing is written until you press the button, and what it will do is on screen
before you do.

**The format** — your §12.3. The parser should be forgiving rather than strict,
because the list comes from wherever the auction happened:

- **One player per line** is the only rule that matters.
- A line may be just a name: `Erling Haaland`
- Or carry more, separated by comma, tab or `|`, **in any order**:
  `Erling Haaland, FW, 9` · `9, Erling Haaland, FW` · `Erling Haaland | 9`
- A field of two or three letters matching GK / DF / MF / FW is read as a
  position; a field that is only digits from 1 to 99 is a shirt number; the
  longest remaining field is the name.
- Blank lines, list numbering (`1.`, `12)`) and stray quotes are ignored.

That covers a paste from Google Sheets (which arrives tab-separated), from
Excel, from a Discord message, and from a list typed by hand. The screen shows
those rules and a worked example beside the box, and the preview proves it read
your list the way you meant before anything is saved.

## 8 · Starting a season

One action, not five hundred: **release every squad**. For each club, close the
open memberships and null the `team_id`. No retirement, no deletion, no lost
history. Every player becomes a free agent, and the draft fills the clubs
again.

It belongs beside season close, and it should say plainly what it is about to
do — _"This will release 412 players from 8 clubs. Their records are kept."_

## 9 · Squad sizes, and what the screens should say

Your §12.4: club counts change every season, there is no squad limit, the
practical minimum is about 24, the average is 28–30, and 40 has happened.

So **no limits are enforced anywhere**. A squad of 12 is allowed to exist,
because the middle of a draft is exactly when a squad has 12 players and being
refused would be absurd.

The screens count instead: `28 players` beside each club in the draft, and a
quiet note — not a warning — under any club below 24 once the season has
started. Information, not permission.

## 10 · The implementation plan

Seven phases. The first three are worth doing whether or not the rest happens;
4 to 6 turn the start of a season into a screen; 7 is the payoff.

### Phase 1 · A released player is a free agent

**Migration** none.

**Code**

- `clearRoster` and `releasePlayer` stop writing `status: 'retired'`. They null
  `team_id` and close the membership, nothing else.
- `/admin/players` stops filtering `status = 'active'`, and gains a **Squad**
  filter: _Any · Free agents · At a club · Retired_.
- A `reinstate` action, matching the one managers already have, for a player
  retired on purpose.
- All 185 players are `active` today, so there is nothing to repair.

**Size** small. **Risk** none — it removes a filter and stops writing a column.

### Phase 2 · Identity the database enforces

**Migration 0018**

- `create extension if not exists unaccent`, and `pg_trgm`.
- An immutable wrapper around `unaccent()`, because the built-in is only STABLE
  and a generated column needs IMMUTABLE. Four lines, a known pattern.
- `players.disambiguator text` — optional, admin-only (§5.4).
- `players.search_key` — generated: name and disambiguator, lower-cased,
  accents stripped, everything but letters and digits removed.
- `unique index` on `search_key`.
- A GIN trigram index on `name`, for the fuzzy search.

**Code**

- The create action catches the unique violation and answers with the player
  who already holds that key, instead of a database error.
- `findPlayers(query)` — ranked matches: exact key first, then trigram
  similarity above a threshold, each carrying club, seasons and totals.

**Size** small. **Risk** the migration would fail loudly if two players already
collided. They do not — checked.

### Phase 3 · Search before create, and merge

**Code**

- The player dialog becomes a search box: results as in §5.3, **Create a new
  player** as the last row, and a confirmation when something similar exists.
- `mergePlayers(keep, merge)` — moves `roster_memberships`, `player_awards`,
  `matches.motm_player_id`, `season_awards.player_id`, then
  `player_match_stats`, then deletes the loser.
  - **The one hard case:** `player_match_stats` is unique on
    `(match_id, player_id)`. Where both rows exist for the same match — the
    same person entered twice — goals and assists are **added together** and
    one row kept. That is the only arithmetic a merge does, and it needs a
    test of its own.
- A merge screen on `/admin/players`, and an audit entry naming both players.

**Size** medium. **Risk** merge is destructive, so it sits behind a
confirmation that names what is about to move, and every step is audited.

### Phase 4 · Squad builder

**Code** — a screen at `/admin/teams/[id]/squad`: pool on the left, squad on
the right, search over the pool, one click to move. Position required on
assignment, shirt number optional (§12.5), both editable afterwards.

**Size** medium.

### Phase 5 · Paste the auction sheet

**Code**

- `parseSquadList(text)` — a pure module with tests, implementing §7.2. Pure
  because a parser is exactly the thing that should be testable without a
  database.
- A preview screen: Matched / Ambiguous / New, each editable before applying.
- Apply writes in one pass, audited as a single action with a count.

**Size** medium. **This is the piece that removes the most work.**

### Phase 6 · Release every squad

**Code** — one action beside season close, with a confirmation naming the
numbers, audited.

**Size** small.

### Phase 7 · The career on the player's page

**Code**

- `getPlayerCareer(playerId)` — season by season from `roster_memberships`
  joined to `player_match_stats`, plus the awards.
- A section on `/players/[id]`: a row per season per club, career line beneath.
- A club's squad for a **closed** season read from `roster_memberships` rather
  than from `players.team_id`, which is what makes an archived squad correct.

**Size** medium. **Why last:** it is the reason all of the above matters, and
it reads best once there is a season of clean data to show.

### What changed while building it

- **The season rollover lives on `/admin/players`**, not beside season close.
  That is where the count of signed players already is, and where you are
  standing when a draft begins.
- **The merge does its arithmetic in a pure module** (`lib/merge-stats.ts`),
  because the one case that adds numbers together — the same person entered
  twice in one match — deserved a test rather than a careful read. Five of
  them, including one that proves no goal is lost.
- **The squad import parser is its own module** for the same reason, with
  eleven tests covering every shape a list arrives in.
- **The club page's History tab now opens for a club with only this season**,
  because a squad on record is history even when every match is current.

### Not in this plan, deliberately

- **No squad-size rules.** §9.
- **No card or variant field.** One footballer is one player.
- **No separate pool table.** `players` is the pool; a free agent is a player
  with no club.
- **No silent matching.** The import always shows what it intends to do first.
  An import that guesses wrong quietly is worse than typing.

## 11 · What it looks like when it is done

Season 10 is about to start. Sixteen clubs this time, up from eight.

**1.** You open `/admin/seasons` and press **Release all squads**. It says
"This will release 412 players from 8 clubs. Their records are kept." You
confirm. Every player is now a free agent, every club shows an empty squad,
nothing has been deleted, and every past season still reads exactly as it did.

**2.** The auction happens. You end up with sixteen lists, from wherever it
happened — a spreadsheet column, a Discord message, a typed list.

**3.** You open the first club, press **Paste a squad**, and paste 30 lines. In
a second:

```
Matched 26      Erling Haaland · Rodri · Bernardo Silva · …
                all played before, all free agents

Ambiguous 1     "Danilo"  ->  Danilo · Juventus   (Seasons 06–08, 12 goals)
                              Danilo · Palmeiras  (Season 07, 2 goals)

New 3           Kenan Yildiz · Arda Guler · Lamine Yamal
                ! "Lamine Yamal" is close to "Lamine Yamal Jr" — check
```

You pick the right Danilo, glance at the warning, press Apply. Thirty players
are in the squad and three new profiles exist. Ninety seconds.

**4.** Sixteen clubs later the draft is done — about half an hour, and not one
duplicate is possible, because nothing was typed into an empty form.

**5.** Mid-season, a player moves. You open the new club's squad and add him;
the old membership closes itself. His page then reads:

```
Season 09    Blaze Dominion FC    GW 1–6      7 played, 4 goals
             Astral Warriors      GW 7–      5 played, 6 goals
Season 08    Astral Warriors                18 played, 22 goals · 3 MOTM
Season 07    Scarlet Shield XI             16 played, 9 goals
Career                                     46 played, 41 goals
```

**6.** A club leaves the league at the end of the season. Nothing happens to
any of this. Their matches, their results and every player's record stay
exactly where they are.

## 12 · Your answers

> **1 · Is a released player a free agent, or gone?**
>
> **আপনার উত্তর: free agent**

> **2 · Two different real footballers with the same name.**
>
> **আপনার উত্তর: no team name shown on bracket , think of another solution**
>
> Answered in §5.4 — the club goes in an admin-only `disambiguator` field and
> the public name stays `Danilo`.

> **3 · What does the auction actually produce?**
>
> **আপনার উত্তর: i can give you any format, tell me what will be best for you ,
> and can you support multiple formats?, also in admin panel there must be a
> clear instruction how he need to import player in which format**
>
> Answered in §7.2 — one player per line is the only rule; position, number and
> order are optional and detected. The screen carries the instructions and a
> worked example, and the preview proves it read your list correctly before
> anything is written.

> **4 · How big is a squad, and how many clubs?**
>
> **আপনার উত্তর: n exact number , it changes every season, sometime 8 club,
> sometime 16, also no player limit, minimum is 24 per club, (but you dont need
> to block squad with less then 24 players) and no maximum limit avereage is
> 28-30 per club in last seasons max we seen 40 player in a club**
>
> Answered in §9 — no limits anywhere, counts on screen, a quiet note under 24
> once a season has started.

> **5 · Shirt number and position.**
>
> **আপনার উত্তর: shirt number is optional(can be edited), position must for a
> player (can be edited)**
>
> Taken as read in Phase 4.

## 13 · What I still need from you

> **1 · Mid-season transfers: Gameweek or date?** §6. A move records a calendar
> date today, but the site's only unit of time is the Gameweek, so a page would
> have to guess which round a date belonged to. I would add
> `joined_gameweek_id` / `left_gameweek_id` and show _"GW 1–6"_. Two nullable
> columns, and it makes a transfer readable. Worth it?
>
> **আপনার উত্তর: gameweek is the unit of time. not date**
> <!-- -->

> **2 · Squad builder, paste import, or both?** Phases 4 and 5 overlap: the
> builder is better for adjusting a squad, the import for filling one from an
> auction. Both, import first, is my recommendation. If only one, which?
>
> **আপনার উত্তর: both**
> <!-- -->

> **3 · What happens to a player nobody drafts?** They stay a free agent
> forever, which costs nothing and keeps their record. But the pool grows every
> season — after five seasons it may hold a thousand names no club has picked
> in years. Should the admin list hide free agents who have not played in the
> last few seasons by default, or always show everyone?
>
> **আপনার উত্তর: keep all, we never remove any player from the pool**
> <!-- -->

> **4 · Should the import create clubs too?** If Season 10 has sixteen clubs and
> eight are new, you would otherwise create eight clubs by hand before
> drafting. Same screen, same idea — worth including?
>
> **আপনার উত্তর: create club manually first (not recommended to create club in auction )**
> <!-- -->

> **5 · Where should the merge tool live?** My instinct is `/admin/players`
> behind a "Merge duplicates" button that lists likely pairs by similarity, so
> you do not have to hunt for them. Or should it only ever run on two players
> you picked deliberately?
>
> **আপনার উত্তর: its show suggestions, and admin merge manually. also admin can merge players manually.**
> <!-- -->
