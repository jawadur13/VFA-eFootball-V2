# What is next

> Rewritten on **28 August 2026**, after Jawadur corrected something I had
> wrong all along. Everything below follows from the correction.
>
> **আপনার সংশোধনের পর পুরোটা নতুন করে লেখা।** প্রতিটা প্রশ্নের নিচে আপনার লেখার
> জায়গা আছে — যেটা নিয়ে এগোতে চান, সেখানে লিখে দিলেই ধরব।

**How to use it:** write under the **আপনার উত্তর** line of anything you want
moved on. Silence means "not now", which is a perfectly good answer.

**Start at [§11](#11--where-things-stand-and-what-is-left).** Sections
1 to 6 are the record of what was decided and built; §11 is where things stand
today and what I am waiting on.

> Updated **29 August**: the admin lists are done (§7.5), and §7.1 — the one I
> called the launch blocker — is **withdrawn**, because it turned out not to be
> a fault. What that leaves is in §11.

---

## 1 · What I had wrong, and what is true

I had been building as though **Season 9 were the next real season** and the
demo season standing in for it. That was never right.

|                               | I thought                           | Actually                                                |
| ----------------------------- | ----------------------------------- | ------------------------------------------------------- |
| Season 8                      | finished, waiting to be handed over | **running right now**                                   |
| Season 9                      | the next season, starting soon      | **never existed** — a demo I was given to build against |
| The 12 clubs and their squads | Season 9's                          | **Season 8's, playing this minute**                     |
| Seasons 1–7                   | the archive                         | the archive ✓                                           |

The demo season was cleared on 28 August, so nothing false is on the site. But
one thing was kept on purpose and is now in the wrong place:

> The **338 squad memberships** — the twelve clubs' players — are attached to
> the empty `Season 09` row, because that is where they were imported. They
> belong to Season 8.

**The fix is small and I have not done it**, because renumbering a season is
not a thing to do without saying so first: the empty `Season 09` row becomes
`Season 08` — number, name and slug — and all 338 memberships come with it,
untouched. No re-import, nothing recreated. Season 8 then exists, with its
squads, ready for its results.

> **আপনার উত্তর** — Season 09 row-টাকে Season 08 বানিয়ে দেব?
>
> <!-- eta keno abar ask korso? ekbar to bollam, season 9 demo chilo, ota r thakbe na, r 12 ta team season 8 er hobe, eta already kore feleso maybe, taw check dio -->

---

## 2 · The launch question — my answer is yes

You asked whether to go live with the last part of Season 8 rather than waiting
for Season 9. **I would, and the reason is not enthusiasm — it is that the work
is much smaller than you think and the timing is unusually good.**

### The results are not a typing job

I looked. Season 8's fixtures and tables are published in the **same Google
Sheet** the squads came from, as CSV, in the same shape:

|                      | Rounds | Played  | Still to play |
| -------------------- | ------ | ------- | ------------- |
| VFA Premier League   | 22     | **125** | 7             |
| VFA Champions League | 6      | **48**  | 2             |

**173 matches, machine-readable.** That is a script — the same shape of work as
the squad import, which took an afternoon and is already written and tested.
Not one of them needs typing.

### The timing will not come round again

This is the VPL table as it stands:

|     | Club              | P   | Pts    |
| --- | ----------------- | --- | ------ |
| 1   | Blaze Dominion FC | 20  | **46** |
| 2   | Astral Warriors   | 21  | **46** |
| 3   | NR Elite          | 21  | **45** |

**Three clubs inside one point, seven matches left.** A site that opens in the
middle of that is a site people come back to. A site that opens on an empty
Season 9 fixture list is a site people bookmark and forget.

### And it is the rehearsal, at the smallest possible stakes

Nine matches remain. Entering those nine through the admin panel — result,
table updates, manager dashboards move — proves the whole workflow while there
are nine chances to get it wrong instead of two hundred. Every worry in §7
below gets answered by doing it.

### One condition, and it is not negotiable

**Import the 173, then check our tables against theirs before telling anyone.**

The old site publishes its own points tables. Ours are computed by the
standings engine from the results. If the two agree, club for club, point for
point, the engine is proven against a season it has never seen — and that is
better evidence than any test I have written. If they disagree, we find out
why, in private, before a single person has looked.

I would write that comparison as a check, so it is a number and not an
impression.

> **আপনার উত্তর** — Season 8 এর শেষ অংশ দিয়ে লাইভ করব?
>
> <!-- live er bepare ami pore bolbo -->

---

## 3 · The source arrived — what is in it

`docs/S08/` is now the source of truth for Season 8, and the old site is
forgotten. Two files, and I have read both.

### `gameweek.png` — the mapping I could not derive

The thing no sheet contained. **22 VPL rounds across 19 Gameweeks**, some
Gameweeks carrying two rounds, the VCL threaded through them:

| GW    | VPL          | VCL                              |
| ----- | ------------ | -------------------------------- |
| 1     | R1           |                                  |
| 2     | R2, R3       |                                  |
| 3–5   | R4, R5, R6   | Group rounds 1–3                 |
| 6     | R7, R8       |                                  |
| 7–9   | R9, R10, R11 | Group rounds 4–6                 |
| 10    | R12, R13     |                                  |
| 11–14 | R14 … R17    | QF Playoff legs 1–2, QF legs 1–2 |
| 15    | R18, R19     |                                  |
| 16–17 | R20, R21     | Semi Final legs 1–2              |
| 18    | **R22**      |                                  |
| 19    |              | **Third Place Playoff + Final**  |

Gameweeks 1–17 are ticked complete. **18 and 19 are the ones still open** — and
they are exactly the nine outstanding matches.

### `Season 8 Web Database.xlsx` — and a trap in it

Five sheets: Current Matchday, VPL Result, VCL Result, VPL Table, VCL Table.
Everything needed is there. But it cannot be read naively, and this is the part
worth knowing before anyone writes an importer:

> **90 of the 132 VPL scores are not scores. They are dates.**
>
> A score typed as `2-3` was read by the spreadsheet as the 2nd of March and
> stored as the number **46083**. Anything reading that file at face value gets
> ninety wrong results and no error.

Scores containing a zero (`0-0`, `0-2`) survived as text, which is why it is not
obvious — two in five rows look perfectly fine.

**It is completely recoverable**, and I have already proved it: decode the
serial back to a date, take day-month, and you have the score. Checked against
the old site's published rendering of the same sheet, **132 of 132 agree, zero
disagreements**. The importer will carry that decoder and refuse to run if a
single cell fails to round-trip.

### And what the data says

- **VPL**: 125 played, **7 to play** — all of Round 22, plus the postponed
  Dream Fail Team v Blaze Dominion FC that left them both on 20 games.
- **VCL**: group phase and every knockout leg played. **Third Place Playoff and
  the Final are not.**
- **GD is `#NAME?` in both tables** — a broken formula. It does not matter: GD
  is a generated column here, computed from GF and GA, and both are correct.
> <!-- source gulo ami delete kore disi jate r future confusion na hoy, egulo already update kore feleso-->
---

## 4 · The supermatch — the one thing with no home yet

You are right that the rules have changed. Today the engine resolves a level
two-legged tie by **away goals** (a per-competition setting) and then
**penalties**. Season 8 did neither: a level tie went to **another match**.

Both semi-finals did exactly that, and the sheet records them in extra columns
beside leg 2:

| Tie                             | Leg 1 | Leg 2     | Aggregate | Supermatch                            |
| ------------------------------- | ----- | --------- | --------- | ------------------------------------- |
| Dream Fail Team v Mystic Spyder | 3–2   | 4–3 to MS | **6–6**   | Mystic Spyder **1–3** Dream Fail Team |
| Blaze Dominion v NR Elite       | 2–1   | 1–0 to NR | **2–2**   | NR Elite **6–4** Blaze Dominion       |

The winners of those two matches are Dream Fail Team and NR Elite — **exactly
the two clubs in the Final**. The bracket proves the reading.

### Three ways to hold it, and what each costs

**A · A third leg.** Relax `match_legs` to allow leg 3. Cheapest change, worst
meaning: the aggregate is a sum of legs, and a supermatch is not part of the
aggregate — it replaces it. The resolve function would have to special-case leg
3 and stop counting it, which makes "aggregate" mean two different things.

**B · A real match, linked to the tie.** One new column,
`matches.decider_match_id`. The supermatch is an ordinary match row — it appears
in the match list, its goals count in `/records`, and a player who scored in it
scored in it. The tie's winner comes from the decider's winner.

**C · Two numbers on the tie, like penalties.** `supermatch_home` /
`supermatch_away` alongside `home_pens` / `away_pens`. Smallest and most
symmetric with what exists — but it records a played match as a tiebreak, and
those four goals disappear from every total on the site.

**I would do B.** It was a match. Ninety minutes, real goals, and "Mystic Spyder
1–3 Dream Fail Team" belongs in the archive as a result, not as two numbers in
a column nobody reads. A and C both save a little work by pretending it did not
happen.

> **আপনার উত্তর** — A, B না C? (আমি B বলছি)
>
> <!--its already fixed i guess, you can remove this point from here now -->

### The rule needs recording too, not just the result

Whatever we choose, `competitions.config` should say how _that_ season's ties
were settled — `{ "level_tie": "replay" }` beside the existing `away_goals` —
so that Season 9 changing the rule does not silently rewrite what Season 8 did.
The rulebook already has a place for this; the config is what the engine reads.
> <!--this will discussed once season 9 rule is finalized, you can drop the point now-->
---

## 5 · Decided, 28 August

|                        |                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| Current Gameweek       | **18**                                                                                                  |
| The last nine matches  | entered in the **admin panel**, as they are played                                                      |
| Goalscorers            | later — Season 8 is results-only for now                                                                |
| Address                | **stays on `vercel.app`**; the main domain comes later, and everything is built against the current one |
| Season 9               | not thought about yet. Probably a fresh draft with changed clubs                                        |
| Season 02 results      | do not exist. `/records` counts six seasons, permanently                                                |
| A level two-legged tie | **Option B — a real match, linked to the tie**                                                          |
| Gameweek length        | **five days**, counted back from Gameweek 18                                                            |

### The reconstructed calendar

Only Gameweek 18's deadline is recorded anywhere: 11:59 PM on 30 August. At
five days each, the rest follow:

| GW  | Runs         | Deadline |     | GW     | Runs          | Deadline         |
| --- | ------------ | -------- | --- | ------ | ------------- | ---------------- |
| 1   | 2–6 Jun      | 6 Jun    |     | 11     | 22–26 Jul     | 26 Jul           |
| 2   | 7–11 Jun     | 11 Jun   |     | 12     | 27–31 Jul     | 31 Jul           |
| 3   | 12–16 Jun    | 16 Jun   |     | 13     | 1–5 Aug       | 5 Aug            |
| 4   | 17–21 Jun    | 21 Jun   |     | 14     | 6–10 Aug      | 10 Aug           |
| 5   | 22–26 Jun    | 26 Jun   |     | 15     | 11–15 Aug     | 15 Aug           |
| 6   | 27 Jun–1 Jul | 1 Jul    |     | 16     | 16–20 Aug     | 20 Aug           |
| 7   | 2–6 Jul      | 6 Jul    |     | 17     | 21–25 Aug     | 25 Aug           |
| 8   | 7–11 Jul     | 11 Jul   |     | **18** | **26–30 Aug** | **30 Aug ← now** |
| 9   | 12–16 Jul    | 16 Jul   |     | 19     | 31 Aug–4 Sep  | 4 Sep            |
| 10  | 17–21 Jul    | 21 Jul   |     |        |               |                  |

Season 8 therefore runs **2 June to 4 September 2026**.

> **These dates are arithmetic, not history.** Only the last one was recorded;
> the other eighteen are what five-day Gameweeks counting backwards produce. A
> match shown as played on 14 July was played in that Gameweek, not necessarily
> on that day. Written here so nobody later mistakes a computed date for a
> remembered one.

---

## 6 · The plan

Season 8 is the **first season modelled properly**. The archive is flat by
design — Seasons 1–7 came across as results in a stage, with no Gameweeks, no
rounds and no two-legged ties, because that is all the old database held.
Season 8 has all three and they all matter: `/matchday` needs Gameweeks, the
cup needs a bracket, and two ties were settled by a third match.

### Step 1 · One migration

- **Season 09 → Season 08.** Number, name and slug. The 338 squad memberships
  come with it because they point at the row, not the number.
- **`matches.decider_match_id`**, nullable, referencing `matches`. The
  supermatch is an ordinary match row; the tie points at it.
- **The resolve trigger** gains one branch: a level two-legged tie whose
  decider has been played takes the decider's winner. It sits _before_ away
  goals and penalties, so a competition can use any of the three and Season 8's
  history cannot be rewritten by a later rule change.
- **`competitions.config.level_tie`** — `"replay"` for Season 8's VCL — so the
  rule is recorded beside the results rather than assumed.

### Step 2 · The shape of the season

- **VPL** — `round_robin`, one `league` stage, 22 rounds.
- **VCL** — `swiss_ko`. A `swiss` league phase of 6 rounds (12 clubs, 6 matches
  each, 36 matches — which is why it is Swiss and not a group), then a
  `knockout` stage: Quarter Final Playoff → Quarter Final → Semi Final → Final,
  with a Third Place Playoff.
- **19 Gameweeks**, dated as above, with 18 marked current.

### Step 3 · The VPL — 132 matches

125 played, 7 scheduled, every one into its round and Gameweek from
`gameweek.png`. The importer carries the date decoder and **refuses to run if a
single cell fails to round-trip** — 90 of these are dates pretending to be
scores.

### Step 4 · The VCL — 52 matches

36 in the league phase; the knockout as two-legged ties with their legs; the
two supermatches as real matches the ties point at; the Third Place Playoff and
the Final as scheduled, unplayed.

### Step 5 · The gate

Our tables are computed by the standings engine from results alone. The
workbook publishes its own. **They must agree club for club — P, W, D, L, GF,
GA, Pts.** If they do not, nothing goes further until I know why.

GD is the exception and is not a worry: it is `#NAME?` in the workbook, a broken
formula, and a generated column here.

### Then

Fix the 404 (§7.1) · walk it on a phone · go live · enter the last nine as they
are played · close the season.

## 6A · Four things I would rather confirm than assume

Small, but each one is wrong in a way that would be tedious to unpick later.

### 6A.1 · Is 11:59 PM Bangladesh time?

Deadlines are stored with a timezone. `11:59 PM` in Dhaka is `17:59 UTC`; if I
guess wrong every deadline on the site is six hours out.

> **আপনার উত্তর:**
>
> <!-- -->

### 6A.2 · Is this the VCL bracket?

Inferred from who played whom, not told to me:

- **Straight to the Semi Final:** NR Elite (1st) and Mystic Spyder (2nd)
- **Into the Quarter Final:** Star Vipers CF (3rd) and Blaze Dominion FC (4th)
- **Into a Quarter Final Playoff:** Dream Fail Team, Astral Warriors, The Hate
  Central FC, Wretchedly Terrible FC

It fits the league table and every result. But seeding decides how the bracket
draws on screen, and reading it off the fixtures is not the same as being told.

> **আপনার উত্তর:**
>
> <!-- -->

### 6A.3 · Round 22 has seven fixtures

Six is a round for twelve clubs. The seventh is **Dream Fail Team v Blaze
Dominion FC** — the game in hand that leaves both on 20 played while everyone
else is on 21. Is it a postponed fixture from an earlier round, or genuinely
scheduled in the last one? Either way it is played in Gameweek 18; only the
round label changes.

> **আপনার উত্তর:**
>
> <!-- -->

### 6A.4 · The reconstructed dates, shown as if real

Eighteen of the nineteen deadlines are arithmetic (§5). The site will print
them on fixtures and results like any other date. Fine, or would you rather the
older Gameweeks showed no date at all?

> **আপনার উত্তর:**
>
> <!-- -->

---

---

## 6B · Season 8 is in, and the gate is green

Done on 28 August. Migration 0023 renamed the season and added the supermatch;
`import-season-08.mjs` wrote 178 matches; `verify-season-08.mjs` compared every
one of them against the workbook's own tables.

> **168 table figures compared, all agree.**

Twelve clubs, two competitions, every column: played, won, drawn, lost, goals
for, goals against, points. **The engine reproduced a season it had never seen,
from the results alone.** Ninety of those results had to be recovered from
Excel dates first.

The bracket too: both semi-finals level, both settled by their supermatch, and
the two winners are Dream Fail Team and NR Elite — exactly the clubs in the
Final.

### What the gate found on the way

It was not green first time, and that was the point of having it. Twenty
disagreements, none of them the import's fault, all of them settled by Jawadur:

- **Two points deductions**, now recorded as rulings with their reasons —
  Mystic Spyder for a player named in the lineup who was not in the squad,
  Scarlet Shield XI for a Smart Assist video that was not in order. They live
  in `standings_adjustments`, beside the table rather than folded into a score.
- **Round 12 · NR Elite 4–1 Invincible Gunners**, where the results sheet said
  1–4. Worth three points each way.
- **VCL Round 2 · Invincible Gunners 0–2 Astral Warriors**, where it said 0–1.
- **Four margins in the league** — Round 5 Beast Era 1–2 Mystic Spyder, Round
  18 Blaze Dominion 3–1 Wretchedly Terrible, Round 5 NR Elite 3–1 Wretchedly
  Terrible, Round 20 Star Vipers 3–0 The Hate Central.

Those last four were findable because **every W, D, L and points figure already
agreed**: no result was wrong, only margins, and a goal scored is a goal
conceded. The differences paired club against club until only a handful of
matches could carry them.

### And one fault of my own the gate exposed

The verifier compared `standings.points` — the raw figure the matches produced
— against a table that already had the deductions in it, and reported two
correct rows as wrong. It compares `total_points` now.

---

## 6C · A leg is a match — the plan

Jawadur, on 28 August: a two-legged tie must show as **two matches**, because
that is the rule, and the two legs must sit in **their own Gameweeks**.

Both follow from the same thing, so they are one job.

### What it looks like today

A tie is one `matches` row carrying the aggregate; the two games live in
`match_legs`, a child table. The card reads:

> **Dream Fail Team 6–6 Mystic Spyder** · Aggregate · Leg 1 3–2 · Leg 2 4–3

So the legs are visible, as a footnote on one card, in one Gameweek. Three
things follow, and all three are wrong:

- **A club's record undercounts.** Dream Fail Team shows 30 matches; they
  played 33. Across the cup, eight clubs are short and `/records` says 772
  where 778 were played.
- **Two draws that never happened.** A 6–6 aggregate counts as a draw for both
  clubs. Dream Fail Team actually won one leg and lost the other; nobody drew.
  Same for Blaze Dominion 2–2 NR Elite.
- **Half the cup is in the wrong Gameweek.** The calendar puts Quarter Final
  Playoff Leg 1 in Gameweek 11 and Leg 2 in Gameweek 12. The whole tie is
  currently in 12, so Gameweek 11 shows no cup match at all.

Goals are the one thing already right: an aggregate is the sum of its legs.

### The model

**A leg is a match. A tie is a pairing.**

- A **leg** is an ordinary `matches` row — its own Gameweek, its own score, its
  own man of the match, and its own goalscorers when they arrive. It carries
  `tie_id` and `leg`.
- A **tie** stays a `matches` row with `is_two_legged`, but it is a _bracket
  node_, not a game: the aggregate, the winner, the supermatch link and the
  advancement all live on it, all derived, never typed.

That gives one rule for everything that lists football:

> **A game is any match that is not a tie node.**

Lists use it; the bracket uses the opposite. No other special cases —
Gameweeks, records, head-to-head and future goalscorers all fall out of it.

The alternative — giving `match_legs` a Gameweek and expanding ties when
reading — is smaller and wrong: `player_match_stats` points at `matches`, so a
goal scored in leg 1 could only ever be attached to the tie. It would be a
special case built to be undone the week the scorers arrive.

### What people will see

| Where                   | Now                        | After                                                  |
| ----------------------- | -------------------------- | ------------------------------------------------------ |
| **Gameweek 11**         | no cup match at all        | Quarter Final Playoff, **Leg 1**                       |
| **Gameweek 12**         | the whole tie              | Quarter Final Playoff, **Leg 2**                       |
| A leg's card            | —                          | "Quarter Final Playoff · **Leg 1 of 2**"               |
| Leg 2's card            | —                          | plus "**Aggregate 3–10 · Dream Fail Team go through**" |
| The bracket             | the tie, with legs beneath | unchanged — this is where a tie belongs                |
| A club's record         | Dream Fail Team 30 played  | **33**                                                 |
| `/records`              | 772 matches                | **778**                                                |
| Two 6–6 and 2–2 "draws" | counted as draws           | gone — each club won one leg and lost one              |

The line on leg 2's card matters more than it looks: somebody scrolling the
results list should learn who went through without having to find the bracket.

### What the admin will get

The gain here is bigger than on the public side, because entering a result is
the job that happens every week.

1. **A leg is entered like any other match.** It appears in `/admin/matches`,
   it has its own page, its own Gameweek, its own man of the match. Today the
   legs are invisible there — the only way in is through the tie.
2. **A tie is never typed into.** Its page becomes a summary: both legs with
   links, the aggregate, who went through, and the supermatch if there was one.
   The only editable thing is which match settled it.
3. **`/admin/matches` marks tie rows** rather than hiding them, so the shape of
   the cup is visible — but they carry no "enter result" affordance, and nobody
   wastes a minute wondering why a 6–6 will not save.
4. **Creating a tie is one action.** "Add a two-legged tie" asks for the two
   clubs, the round, and **both Gameweeks**, then writes the tie and both legs
   together. Today that would be three separate creations and no way to give
   the legs different Gameweeks at all.

### The order — **done, 28 August**

1. **Migrations 0025–0027.** `matches.tie_id` and `matches.leg`, both or
   neither, one leg 1 and one leg 2 per tie. The resolve trigger aggregates
   from child matches; the twelve existing legs became matches in their real
   Gameweeks — Playoff 11 and 12, Quarter Final 13 and 14, Semi Final 16 and
   17. `match_legs` dropped (0026, its own file: 0025 ends as `service_role`
   and only the owner may drop a table). 0027 carries an advanced club from a
   tie down onto its unplayed legs, which is what keeps the bracket working
   end to end.
2. **`src/lib/tie.ts`**, 19 tests. `isGame`, `isTieNode`, `isLeg`, `legLabel`,
   `roundWithLeg`, `showsAggregate`, and `aggregateFor` — which turns the tie's
   score round to the leg being shown, because leg 2 is played the other way
   about and 10–3 printed backwards still looks like a plausible score.
3. **Public reads.** Every listing goes through `gameQuery()` in
   `server/public/matches.ts`; the two readers that feed a bracket deliberately
   do not. Three readers outside that module were counting ties as football and
   now do not: `getFormGuides`, `getSeasonForm` and `getClubHistory`.
4. **The match card** labels the leg, and leg 2 carries "10–3 on aggregate ·
   Dream Fail Team advance". A match page shows both legs from either side.
5. **Admin.** `/admin/matches` marks tie rows and counts only games; a tie's
   page links to its two legs instead of holding score boxes, and offers no man
   of the match or goalscorers — those happened in a leg. Creating a two-legged
   tie writes the tie and both legs together.
6. **`verify-season-08.mjs` re-run: 168 table figures compared, all agree** —
   and it now also checks every tie has two legs, that they are the tie's clubs
   swapped, that each leg is in its own consecutive Gameweek, and that the
   aggregate is their sum. `/records` reads **778**. Dream Fail Team read 33
   played where they read 30.

The supermatches stayed in Gameweek 17, beside leg 2, which is where they were
played.

### 6D · And the supermatch says so

Making legs into matches left one thing unnamed. `decider_match_id` was written
by the importer and read by the resolve trigger, and **nothing showed it** — so
Season 8's Semi Final round listed eight rows (four legs, two ties, two
supermatches) and the two supermatches looked like ordinary knockout matches.
The cup read as a semi-final somebody played three times.

A supermatch stays an ordinary match — its own Gameweek, its own score, counted
in both clubs' records, because it was played. What it needed was the link, in
both directions and in one sentence (`aggregateSummary`, tested):

- **Its own card and page** — "Semi Final · Supermatch", and "Settled Dream Fail
  Team 6–6 Mystic Spyder in the Semi Final".
- **Leg 2's card** — "6–6 on aggregate · settled by a supermatch · Dream Fail
  Team advance".
- **The tie's page** — "Level after both legs. A supermatch settled it."
- **Admin** — a `supermatch` badge in the competition fixtures list and in
  `/admin/matches`, and a card on the match page linking to the tie.

### 6E · And a way to add one

`decider_match_id` had existed since 0023 and **nothing but the Season 8
importer ever wrote it**, which is what happens when creating the match and
naming it as the decider are two separate jobs: the second one never gets done.

So it is one action. A tie that is level after both legs, with nothing to settle
it, shows **"Add the supermatch"** on its admin page — one click creates the
match *and* links it. Defaults read off Season 8, which agrees with itself
twice: same stage, same round, the second leg's Gameweek, hosted by the second
leg's host. Move it like any other fixture; enter the score on its own page;
delete it and the tie is undecided again (`on delete set null`).

**Not a trigger**, which was the alternative. Create-on-level and a mistyped
digit in leg 2 conjures a fixture the public can see. Delete-on-not-level and
*correcting* that same digit destroys a supermatch that was played, with its
score, its man of the match and its goalscorers. Losing records to a trigger
over a typo is not a trade worth making — an admin says when.

`needsSupermatch` and `supermatchDefaults` are pure and tested (10 assertions,
including the one that matters: a tie with a single leg entered has an aggregate
too, and 3–3 in leg 1 is not a level tie). The action asks the same question
again against the row, because a form can be submitted from a stale page. And
`engine-check` gained four: nobody goes through while it is unplayed, the
winner goes through once it is, the aggregate stays level, and a match that was
played outranks the away-goals rule.

---

## 7 · Known problems, in the order they would bite

### 7.1 · ~~A page that does not exist answers "200 OK"~~ — **withdrawn, 29 August**

**I was wrong about this, and wrong in the direction that matters: I put it top
of the list and called it a launch blocker.** Jawadur asked me to explain it
before fixing it, and explaining it is what showed it was not a fault.

The 200 is real and it is not a bug. A status code travels in the response
*headers*, which go first; this site streams (there is a `loading.tsx` over
every public route), so the headers are already sent — with `200` — by the time
the data comes back and says the club does not exist. Next's own documentation
says so plainly: *"Next.js will return a 200 HTTP status code for streamed
responses... Because the response headers have already been sent to the client,
the status code of the response cannot be updated."* It is also why
`/no-such-page-at-all` **does** return 404: no route matches, nothing renders,
nothing streams.

**The harm I claimed does not happen.** Next injects `<meta name="robots"
content="noindex">` into the streamed 404, which is Google's own documented way
of keeping a URL out of the index. Verified on the live site, not reasoned
about:

```
https://vfa-efootball-v2beta.vercel.app/teams/does-not-exist-xyz
→ <meta name="robots" content="noindex"/>
```

The sitemap was never affected either — it lists real pages only.

What is left is small and only about reporting: some crawlers and analytics
tools label these "soft 404s". Next's docs say that in the streaming case this
does not lead to indexation, because of the `noindex`.

**Both ways to get a real 404 cost a real user something to serve a bot
something it does not need:**

- Drop `loading.tsx` — the status becomes settable, and every page on the site
  loses the skeleton that appears the instant you click.
- Check in `src/proxy.ts` before rendering — a database round trip on *every*
  request to `/teams/*`, `/players/*`, `/matches/*`, `/managers/*` and
  `/news/*`, for every real visitor. Next's docs warn: *"Keep proxy checks fast,
  and avoid fetching full content there."*

**So: not before launch, and probably not at all.** If Search Console's soft-404
report ever becomes annoying, the proxy version is the one to reach for, scoped
to those five routes.

> **আপনার উত্তর** — একমত, নাকি তাও ঠিক করে রাখতে চান?
>
> <!-- -->

### 7.2 · Seventeen of the 29 clubs still have no crest

Counted on 29 August: 29 clubs, and the **12 playing Season 8 are exactly the
ones with a badge** — taken from the old site. The other 17 are the archive, and
they show initials. Nobody arriving for the title race will notice; somebody
reading the archive will.

(This entry used to say "twelve of the 24". That was written before the four
test clubs went and before the count was checked.)

> **আপনার উত্তর:**
>
> <!-- -->

### 7.3 · Placeholder logins

Twelve managers can sign in at `<club>@vfa.com`, and those mailboxes do not
exist yet, so **you are the password reset**. Fine for twelve people who can
message you. Worth knowing on the day you hand the logins out.

`manager-logins.secret.txt` is still in the project root. Move it somewhere
safe and delete it.

> **আপনার উত্তর:**
>
> <!-- -->

### 7.4 · No public list of players or managers

`/players/<id>` and `/managers/<id>` exist and are in the sitemap; `/players`
and `/managers` do not. The only way to a player is through a club squad. Now
that every manager has a profile they can fill in, `/managers` is the one worth
having.

> **আপনার উত্তর:**
>
> <!-- -->

### 7.5 · Three admin lists with no way through them — **done, 29 August**

Season 8 made `/admin/matches` **190 rows** — not the 173 estimated here, because
0025 gave every leg and every tie a row of its own — in a single 970kb page whose
only navigation was the scrollbar.

- **`/admin/matches`: paged at 50, four sortable columns.** 970kb → **314kb**.
  The order is computed in the page and then sliced, because PostgREST cannot
  order parent rows by a joined column — asking it to sort by `gameweeks(number)`
  orders rows *within* the embed and returns Gameweek 5 above Gameweek 1 — and
  this list's order (Gameweek, competition, round) lives entirely on other
  tables. So the season is fetched, sorted with the same tested comparator the
  public site uses, and the page is a slice of the ordered whole. At 190 rows
  the win is the HTML; ten times this and the order would have to move into SQL.
- **`/admin/gameweeks`: counts and links, not the whole season again.** 674kb →
  **235kb**. It was rendering all 190 matches inside nineteen cards, repeating
  `/admin/matches` badge for badge. Each week now reads "7 matches · 7 still to
  enter" with a link straight to that filtered list.
- **`/admin/awards`: a filter for the only question it gets asked.** Nineteen
  identical cards with no way to tell which were done; now "Still to pick" /
  "Already picked", and the heading counts them.

`compareAdminMatches` is pure and tested (7 assertions) — including the one that
matters: every column falls back to the default order underneath it, so "sort by
status" means the scheduled ones first *still in Gameweek order*, rather than
five blocks that rearrange themselves between visits. `filter-check` gained
seven, and the one worth naming asserts that **page 2 continues page 1** —
slicing an unordered set would show some matches twice and make others
unreachable.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 8 · Offered, not owed

- **A share-card check in CI, after deploy.** Nothing looks at a deployed page.
  The home page once advertised `/index` as its own address, live, and only a
  manual look found it.
- **Run the whole battery against the live site once.** Every run so far has
  been against localhost. Production has different caching and a different
  origin, which is exactly what hid two metadata bugs in August.
- **Installable app (PWA).** Twenty lines, deliberately behind the phone walk.
- **Manager pages worth opening.** Win rate, seasons managed, trophies, every
  club they have run — all in the database and unused. It pairs with §7.4.
- **Crests on the share cards.** The card draws a short name in a circle; twelve
  clubs now have a real badge it could use instead.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 9 · Settled — so nobody reopens them

- **Goalscorers before Season 9 are gone**, and Season 8 looks the same way
  (§6.3). The old database never recorded them, and neither does the Season 8 workbook.
- **Squads before Season 8 cannot be reconstructed.** The old database recorded
  results, not rosters. Those seasons will always show matches and tables and no
  squad, and inventing one would be a fabrication that reads as a record.
- **No appearance counts anywhere.** Nothing records that a player was in a
  squad for a match, only that they scored or assisted in one.
- **Clubs are never deleted.** One that stops playing is made _inactive_ — it
  keeps every result and leaves the pickers. Seventeen were, on 27 August.
- **A manager cannot reset their own password.** By your instruction: while the
  addresses are placeholders, an admin reset is the only recovery that works.
- **The rate limiter counts per server instance.** On Vercel each server keeps
  its own count. It matters when strangers can reach the admin panel; yours is
  fifteen people behind a login.
- **Ten questions answered "no":** match kickoff times (Gameweek only),
  appearances and lineups, cards and bans, live match-day updates, background
  photography, animation, standings-table polish, error tracking, analytics, and
  a light theme.

## 10 · The context I build against

- **Who it is for:** managers first, spectators second.
- **Scale:** 12 clubs in Season 8, 15–20 managers, squads of 24–38.
- **Season 8 is live now.** Seasons 1–7 are the archive. Season 9 comes next,
  with a fresh draft.
- **Nobody is on the site yet** — which stops being true the day you share it.
- **Live at:** <https://vfa-efootball-v2beta.vercel.app/>

---

## 11 · Where things stand, and what is left

> Written **29 August 2026**. Every number below was read out of the database or
> the live site on the day, not remembered.

### The state of play

**Season 8 is nine matches from over.**

| Where | What is left |
| --- | --- |
| VPL | 125 of 132 played |
| VCL | 50 of 52 played |
| **Gameweek 18** — deadline **30 August**, 23:59 | the 7 remaining Round 22 matches |
| **Gameweek 19** — deadline **4 September** | VCL Third Place Playoff, and the Final |

The Final is **Dream Fail Team v NR Elite**; the Third Place Playoff is **Mystic
Spyder v Blaze Dominion FC**.

**The site is deployed and healthy.** `origin/main` matches local, and the live
site is serving the new schema — `/records` reads 778, and the cup's legs show
as separate matches in their own Gameweeks.

**The gate is still green.** `verify-season-08`: 168 table figures compared
against the workbook, all agree. 287 unit tests, 40 engine, 55 smoke, 92 filter,
38 permission-matrix, 28 RLS, 16 season-close, 16 rulebook, 11 tiebreak, 63
contrast pairs, 0 responsive hazards.

**What the database does not have yet:** 0 goalscorer rows, 0 men of the match,
0 season awards for Season 8, 17 of 29 clubs without a crest, and 11 of 12
managers without a photo.

### What is left, in the order I would do it

**1 · Finish Season 8.** Nine results, then close it. Closing means the champion
and runner-up for both competitions, and player of the tournament — none of
which exist yet (`season_awards` is empty for Season 8). The close flow is built
and tested; nobody has run it on a real season.

**2 · The content gaps.** In the order they are visible: goalscorers (the
leaderboards at `/stats` are empty without them, and every match page says
nobody scored), then the 17 archive crests, then the manager photos — which are
the managers' own job, but nobody has been told that.

**3 · `/players` and `/managers`.** The pages for one player and one manager
exist and are in the sitemap; the lists that would lead to them do not. The only
route to a player is through a club's squad. Manager pages could carry win rate,
seasons managed, trophies and every club they have run — all of it already in
the database and unused (§8).

**4 · Before you share it — the whole battery against the live site.** Every run
so far has been against localhost. Production caches differently and sits on a
different origin, which is exactly what hid two metadata bugs in August.

**5 · Season 9.** A fresh draft with changed clubs, so this is a real piece of
work rather than a rollover: new squads, possibly new clubs, and the archive
snapshot of Season 8 taken before any of it.

**Not doing** unless you say otherwise: §7.1, which I withdrew above.

### What I need to know

Six questions. Answer the ones you have an answer to; silence is "not now".

**11.1 · The last nine results — who enters them?**
You, in the admin panel, is the answer I would expect, and it is also the
rehearsal that matters: it is the flow every future Gameweek uses. But if you
would rather send me the scores, I will put them in. Gameweek 18 closes
tomorrow.

> **আপনার উত্তর:**
>
> <!-- -->

**11.2 · Goalscorers — what shape can you give them in?**
You said you would try to tidy them up later. Whatever the shape, I would rather
build the importer around what you actually have than ask you to reformat: a
sheet per Gameweek, one long list, `match / player / goals / assists` — any of
them is fine, and a photo of a sheet is a starting point too. Two follow-ups:
**is it Season 8 only, or earlier seasons too** (§9 says earlier ones are gone —
still true?), and **do you have men of the match** as well?

> **আপনার উত্তর:**
>
> <!-- -->

**11.3 · The 17 archive crests — find them, generate them, or leave them?**
If the old site has badges for the retired clubs I will pull them the way I
pulled the Season 8 twelve. If it does not, I can generate them the way the
demo clubs got theirs — real-looking, but invented, which on a page that is
otherwise a record is worth you saying yes to first. Leaving the initials is
also a perfectly good answer.

> **আপনার উত্তর:**
>
> <!-- -->

**11.4 · `/players` and `/managers` — build them?**
Roughly a day for both, with the manager stats. It is the thing most likely to
make a manager open the site on a day their club is not playing.

> **আপনার উত্তর:**
>
> <!-- -->

**11.5 · When do you plan to share it?**
Not to hurry it — to sequence what is above. A date, even a rough one, decides
whether the crests and the player list happen before or after, and when the
live-site battery run should be.

> **আপনার উত্তর:**
>
> <!-- -->

**11.6 · Season 9 — when, and what changes?**
You said a fresh draft with changes in teams. Knowing roughly when it starts,
and whether the club list changes, decides whether Season 8 needs its archive
snapshot taken first and whether the draft needs anything the admin panel does
not have.

> **আপনার উত্তর:**
>
> <!-- -->

### Housekeeping, no answer needed

- `manager-logins.secret.txt` is still in the project root. It is **gitignored
  and has never been committed** — I checked the history — but it holds twelve
  live passwords in plain text. Move it somewhere safe and delete it.
- The `@vfa.com` mailboxes still do not exist, so you are the password reset for
  all twelve managers (§7.3).
