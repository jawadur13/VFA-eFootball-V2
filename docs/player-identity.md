# Players, seasons and the draft

> Every season VFA rebuilds every squad from scratch. This is how the database
> should hold that: one permanent player, many season contracts, and a draft
> that takes minutes instead of an evening.
>
> **প্রতি সিজনে সব স্কোয়াড নতুন করে হয়। প্লেয়ার একজনই থাকবে, তার সিজনভিত্তিক
> ক্লাব আলাদা করে রাখা হবে, আর ড্রাফট করতে সন্ধ্যা নয় — কয়েক মিনিট লাগবে।**
>
> Nothing here is built. §10 is what I would build, in order; §11 is what I
> need from you first.

---

## 1 · The problem, stated exactly

- Every season, every club drafts a **new squad from nothing**. Continuity
  between seasons is the exception, not the rule.
- Clubs join and leave the league between seasons.
- eFootball keeps releasing new cards, so the pool of possible players grows
  and shifts.
- A season therefore starts with several hundred player-to-club decisions.

What must survive all of that: **one player is one player** — the same person
across every season they ever played, with one profile, one career record, and
a clear list of which club they were at when.

## 2 · What the database already gets right

This is worth saying first, because it means the answer is mostly workflow, not
a rebuild.

| Table                | Holds                                                                                                               | Answers                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `players`            | The person. One row, forever.                                                                                       | Who is this?                              |
| `roster_memberships` | season × club × player, with `joined_on` / `left_on`, and the name, position and shirt number **as they were then** | Which club were they at, in which season? |
| `player_match_stats` | goals and assists per match, carrying `team_id`                                                                     | What did they do, and who for?            |

Three consequences fall out of that shape for free:

- A **career record** is `player_match_stats` grouped by player. A
  **season record** is the same, filtered by season through the match. Neither
  needs a new column.
- A player who moves between clubs keeps every goal they ever scored, credited
  to the club they scored it for, because the club is on the stat row and not
  inferred from where they are now.
- A club leaving the league takes nothing with it. Its matches, its results and
  its players' records all stay.

`roster_memberships` is already written as it happens — an assignment opens a
row, a release closes it. That is the hard half, and it is done.

## 3 · The part that is broken, and makes duplicates inevitable

Releasing a player today does two things:

```
players.team_id → null          ✅ correct
players.status  → 'retired'     ❌ this is the bug
```

`/admin/players` lists only `status = 'active'`, and **nothing anywhere sets a
player back to active** — there is no reinstate action for players, only for
managers.

So the moment a squad is cleared at the end of a season, those players vanish
from the admin panel permanently. Next season, the only way to put a name into
a squad is to type it in again — which creates a **second row for the same
person**, splitting their career in half. Not a risk: the current workflow
produces it by design.

**This is the first thing to fix, and it is a small fix.** Releasing a player
means "not at a club right now". The word for that is **free agent**, not
retired. `retired` should mean what it means for clubs and managers: gone from
the league, deliberately, and reversible only on purpose.

## 4 · The model: identity, contract, performance

Three ideas that must never be collapsed into one another:

**Identity** — `players`. The card. Created once, never deleted, never removed
by a release. `team_id` on it is a convenience meaning "where they are right
now"; `null` is a normal, visible state, not an error.

**Contract** — `roster_memberships`. One row per season per club per player.
This is the only honest answer to "who was in this squad in Season 6", and it
is already recorded.

**Performance** — `player_match_stats`, and now the awards. Attached to the
match, so it is fixed in time and cannot be rewritten by a later transfer.

Everything the eight requirements ask for is a query over those three.

## 5 · Duplicate prevention

Three layers, weakest first:

**A search key the database enforces.** A generated column holding the name
stripped to letters and digits, lower-cased, accents removed — `Erling
Håland`, `erling haaland` and `Erling  Haaland` all collapse to
`erlinghaaland` — with a unique index on it. Typing the same name twice becomes
impossible rather than merely discouraged.

**A variant field, so real cards are not blocked.** eFootball has several cards
for the same footballer. Those are genuinely different players in a draft, so
the key is name **plus** variant: `Haaland` and `Haaland · Epic` both exist,
deliberately, and the second cannot be created by accident because you have to
type the variant to get it.

**An answer at the point of entry.** When someone adds a player whose key
already exists, the form should not say "duplicate name" — it should say
_"Erling Haaland already exists, at Manchester City / as a free agent"_ with a
button to assign that player to this club instead. The fastest way to prevent a
duplicate is to make using the original quicker than creating a copy.

## 6 · The draft, which is where the time actually goes

Sixteen clubs of twenty-five is four hundred decisions. No amount of schema
makes that pleasant if each one is a form. Two screens fix it:

### 6.1 · Squad builder — one club at a time

The pool on the left, the club's squad on the right, one search box across the
whole pool, and a single click to move a player either way. Every click writes
the same two things the current form does — `players.team_id`, and a
`roster_memberships` row opened or closed — so nothing about the history
changes; only the number of keystrokes does.

Roughly ninety seconds per club instead of twenty minutes.

### 6.2 · Paste the auction sheet

An auction produces a list, not a set of intentions. So: paste it — one name
per line, optionally `Name, Position, Number` — and the screen shows three
groups before writing anything:

|               |                                                                                                                                                |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Matched**   | Names that resolve to exactly one existing player. Assign them all.                                                                            |
| **Ambiguous** | Names matching more than one card. Pick which, one dropdown each.                                                                              |
| **New**       | Names nothing matches. Create them — with a warning if one is one letter away from an existing player, because that is what a typo looks like. |

Nothing is written until you press the button, and what it will do is on screen
before you do. This is the single biggest saving available, and it is the
answer to requirement 8.

## 7 · Starting a season

One action, not four hundred: **release every squad**. For each club, close the
open memberships and null the `team_id`. That is the whole rollover — no
retirement, no deletion, no lost history. Every player becomes a free agent,
and the draft fills the clubs again.

It belongs next to season close, and it should say plainly what it is about to
do — "This will release 412 players from 16 clubs. Their records are kept."

## 8 · Career and season statistics

No new tables. What is missing is the reading, and there are three pieces:

- **On a player's page** — a season-by-season table: season, club, played,
  goals, assists, and the awards they won. Their club per season comes from
  `roster_memberships`, their numbers from `player_match_stats`.
- **A career total** beside it, which is the same query without the grouping.
- **A club's squad for an archived season** — `roster_memberships` again, which
  is why it records the name and number as they were.

This is [next.md §2.2](./next.md), and it is worth doing at the same time as
the rest of this: the reason to keep identity clean is to be able to show a
career, and the reason to show a career is that it makes the identity worth
keeping.

## 9 · New eFootball cards

No separate pool table. **`players` is the pool.** A card nobody has drafted is
a player with no club — a free agent — and adding one is adding a player, which
the draft screen already does as part of its "New" group.

If you ever want to load a batch of cards ahead of an auction, that is the same
paste-a-list screen with no club selected.

## 10 · What I would build, in order

|     |                                                                                                                                               | Size   | Why here                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------- |
| 1   | **Release stops retiring.** A released player is a free agent; the admin list shows them; `retired` becomes a deliberate act with a way back. | small  | Nothing else is safe until this is true — today's workflow manufactures duplicates. |
| 2   | **The search key and its unique index**, plus the variant field and the "already exists, use them instead" answer in the form.                | small  | Closes the door before the draft opens it wider.                                    |
| 3   | **Squad builder.**                                                                                                                            | medium | Makes a draft possible in an evening.                                               |
| 4   | **Paste the auction sheet.**                                                                                                                  | medium | Makes it possible in twenty minutes.                                                |
| 5   | **Release every squad**, as one season-rollover action.                                                                                       | small  | The other half of the draft.                                                        |
| 6   | **Career and season history on the player page.**                                                                                             | medium | The payoff for all of the above.                                                    |

1 and 2 are worth doing whether or not the rest happens. 3 to 5 are what turn
the start of a season from a chore into a screen. 6 is why anyone cares.

## 11 · What I need from you

> **1 · Is a released player a free agent, or gone?** My assumption: a released
> player stays in the league's pool as a free agent, and `retired` is something
> you choose for a card you will never use again. Correct?
>
> **আপনার উত্তর: free agent **
> <!-- -->

> **2 · Two different real footballers with the same name.** Rare, but it
> happens — two Danilos, two Rodrigos. The unique key in §5.1 refuses the
> second, and the way out is to make the name itself distinguish them
> (`Danilo (Juventus)`), which takes a deliberate act rather than a slip. Is
> that enough, or have you hit this often enough to want a field for it?
>
> **আপনার উত্তর: no team name shown on bracket , think of another solution**
> <!-- -->
>
> _Already answered:_ one footballer is one player whatever their eFootball
> card, so the name is the identity and no card or variant field is needed.

> **3 · What does the auction actually produce?** A spreadsheet, a Discord
> message, a Google Sheet? If I know the shape of the list, the paste screen
> can read it as it comes rather than making you reformat it.
>
> **আপনার উত্তর: i can give you any format, tell me what will be best for you , and can you support multiple formats?, also in admin panel there must be a clear instruction how he need to import player in which format**
> <!-- -->

> **4 · How big is a squad, and how many clubs?** Twenty-five and sixteen is
> what I have assumed for the estimates. A real number changes nothing about
> the design, only about how loudly the screens need to warn you.
>
> **আপনার উত্তর: n exact number , it changes every season, sometime 8 club, sometime 16, also no player limit, minimum is 24 per club, (but you dont need to block squad with less then 24 players) and no maximum limit avereage is 28-30 per club in last seasons max we seen 40 player in a club **
> <!-- -->

> **5 · Should a player's shirt number and position follow them, or be set per
> season?** `roster_memberships` already records both per season, so either
> works — the question is which the draft screen should offer by default.
>
> **আপনার উত্তর: shirt number is optional(can be edited), position must for a player (can be edited)**
> <!-- -->
