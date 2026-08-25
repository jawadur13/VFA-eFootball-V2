# Player of the Week — the plan

> The other half of [reminders §5](./reminders.md), **built on 26 August 2026**,
> and with it a second award nobody had asked for yet: player of the
> tournament, one per competition. Your answers are in §7.
>
> **সপ্তাহের সেরা খেলোয়াড়ের পরিকল্পনা।** ম্যান অব দ্য ম্যাচ হয়ে গেছে; এটা
> গেমউইক-ভিত্তিক পুরস্কার। শেষে পাঁচটা প্রশ্ন আছে — উত্তরগুলোই ঠিক করবে এটা
> কেমন হবে।

---

## 1 · What "week" means here

A Gameweek. There are no kickoff dates on this site — a match belongs to a
Gameweek and nothing finer (D1) — so the round is the only unit of time there
is, and it is the one the Matchday page already runs on.

One award per Gameweek, across all four competitions. A Gameweek that holds a
league round and a cup tie has one player of the week between them, which is
both simpler and truer to how it is talked about.

## 2 · The decision everything else follows from

**Is it chosen, or computed?**

|                                               | What it means                                                                                                                             | Cost                                         |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Computed**                                  | A formula — most goals plus assists in the Gameweek, ties broken somehow                                                                  | No admin work at all, and no judgment either |
| **Chosen**                                    | You pick, as you do man of the match                                                                                                      | A few seconds a round                        |
| **Chosen, with the evidence in front of you** | The screen lists that Gameweek's top scorers, top assisters and men of the match, with their numbers; you pick one, or search for anybody | The same few seconds                         |

**My recommendation: the third.** A computed award is arithmetic, and the stats
page already publishes that arithmetic — nobody needs it announced. The reason
this award is worth having is that it is a judgment, and a goalkeeper who kept
a clean sheet in a final can win it. But a blank picker over four hundred
players is a worse tool than one that says "these five did the most this
round".

## 3 · Where it would live

Two shapes, and the difference is mostly about permissions.

**A column on `gameweeks`** — `potw_player_id`, exactly like man of the match
on `matches`. Cheapest, and proven twice this week.

The catch: a Gameweek row is owned by `gameweeks.manage`, so anyone who can
create Gameweeks could set the award unless a column guard is written to stop
them — the same kind of trigger that keeps a results admin out of fixture
columns.

**A `gameweek_awards` table** — `(gameweek_id, kind, player_id, note)`. Its own
row-level policy keyed to whichever capability should own it, with no column
guard to write. Room for a second kind later — goal of the week, manager of the
month — without another migration, and a place for a sentence of context.

**My recommendation: the table.** Not for the extensibility, which is
speculative, but because the permission story is one policy instead of one more
trigger branch, and this project has been bitten once this week by adding a
branch to that trigger.

## 4 · The rules the database should hold

Man of the match put its two rules in the database rather than only in the form
above it. The same three apply here:

1. **The player's club must have played in that Gameweek.** The realistic
   mistake is picking somebody whose club was not involved; a trigger can
   settle it, the way the man of the match trigger checks the two clubs.
2. **The Gameweek must have a played match in it.** An award for a round nobody
   has played yet is not an award.
3. **A closed season is read-only.** One line — `enforce_season_lock` already
   understands a `gameweek_id`.

Who may set it: `results.enter`, the same capability as man of the match, on
the grounds that whoever records the round's results is who watched it.

## 5 · Where it would show

- **Matchday** — the round being played is the natural home. The award appears
  once it is chosen, so mid-round the page simply does not mention it.
- **Schedule** — each Gameweek in the calendar carries its winner, which turns
  that page into the list of past winners without inventing a page for it.
- **A player's page** — a count beside "Man of the match", all seasons, exactly
  as you decided for that one.
- **Not the honours board.** That stays what it is: what a club won over a
  season.

## 6 · What it takes

Comparable to man of the match, plus the candidates list:

|           |                                                                        |
| --------- | ---------------------------------------------------------------------- |
| Migration | Table, policy, season lock, the two rules above                        |
| Server    | The award for a Gameweek, the count for a player, and the candidates   |
| Admin     | A picker on `/admin/gameweeks`, with each Gameweek's numbers beside it |
| Public    | Matchday block, Schedule column, player tile                           |
| Checks    | Two engine-check rules, one permission case, audit wording             |

---

## 7 · What you answered, and what was built

|     | Question              | Your answer                                                                                                          |
| --- | --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1   | Chosen or computed?   | **No automatic anything** — the admin picks. The screen still lists who did most, as evidence rather than a verdict. |
| 2   | Room for more kinds?  | This is enough for now — so one table, two kinds, and adding a third later is a row in an enum.                      |
| 3   | A note with it?       | My call: yes, optional, 140 characters. It is what turns "Bernardo Silva" into "Bernardo Silva · 2G · 2A".           |
| 4   | Where should it show? | Everywhere — Matchday, the calendar, the competition page, the honours board, and counted on the player.             |
| 5   | Who picks?            | Whoever can enter match results, the same as man of the match.                                                       |

### And a second award

**Player of the tournament**, one per competition — four a season. It is the
same act as player of the week and shares its table, its permission and its
admin screen; only the parent differs, which a check constraint enforces.

It appears on the competition's own page as soon as it is chosen, and on the
honours board beside the champion once the season closes — the honours board
only ever shows closed seasons, which is why it is both places rather than one.

### Where it all lives

- **`/admin/awards`** — its own page, because the Gameweeks page belongs to
  `gameweeks.manage` and these belong to whoever enters results. Every Gameweek
  with a played match, every competition, each with its five most productive
  players offered as buttons and every player in the picker behind them.
- **`player_awards`** — one table, one row per Gameweek and per competition,
  with the winner's name and club recorded as they were at the time.
- **`scripts/seed-awards.mjs`** — demo picks for Season 09 so the pages are not
  empty. Top scorer of the stretch, ties broken by assists.

Four rules are the database's, not the form's: the club must have played in
that Gameweek or been in that competition, a Gameweek or competition can have
only one winner, an award must hang off the parent its kind names, and a closed
season is read-only. All four are in `npm run db:engine-check`.
