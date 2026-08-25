# Player of the Week — the plan

> The other half of [reminders §5](./reminders.md). Man of the match is built;
> this is the round-level award beside it. Nothing here is built yet — five
> questions at the end decide the shape of it.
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

## 7 · Questions

> **1 · Chosen or computed?** My recommendation is chosen, with the Gameweek's
> top performers listed to pick from.
>
> **আপনার উত্তর:**
> <!-- -->

> **2 · One award per Gameweek, or room for more kinds later?** This decides a
> column versus a small table. I lean table, for the permissions reason in §3.
>
> **আপনার উত্তর:**
> <!-- -->

> **3 · A note with it?** "Three goals and an assist against Blaze Dominion" —
> one optional sentence, shown under the name.
>
> **আপনার উত্তর:**
> <!-- -->

> **4 · Where should it appear?** Matchday and Schedule and the player's page is
> my suggestion. The homepage is the other candidate — it is the first thing
> anyone sees, but it is also already full.
>
> **আপনার উত্তর:**
> <!-- -->

> **5 · Who picks it, and when?** Man of the match is whoever enters the result.
> If player of the week should be someone else's call — yours only, say — that
> is a different capability and worth saying now rather than later.
>
> **আপনার উত্তর:**
> <!-- -->
