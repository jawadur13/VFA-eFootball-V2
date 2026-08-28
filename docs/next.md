# What is next

> Rewritten on **28 August 2026**, after Jawadur corrected something I had
> wrong all along. Everything below follows from the correction.
>
> **আপনার সংশোধনের পর পুরোটা নতুন করে লেখা।** প্রতিটা প্রশ্নের নিচে আপনার লেখার
> জায়গা আছে — যেটা নিয়ে এগোতে চান, সেখানে লিখে দিলেই ধরব।

**How to use it:** write under the **আপনার উত্তর** line of anything you want
moved on. Silence means "not now", which is a perfectly good answer.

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
> <!-- -->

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
> <!-- -->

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
> <!-- -->

### The rule needs recording too, not just the result

Whatever we choose, `competitions.config` should say how _that_ season's ties
were settled — `{ "level_tie": "replay" }` beside the existing `away_goals` —
so that Season 9 changing the rule does not silently rewrite what Season 8 did.
The rulebook already has a place for this; the config is what the engine reads.

---

## 5 · The order I would do it in

Nothing is started. Each step is a day or less, and step 6 is the gate.

|     | Step                                               | Notes                                                                   |
| --- | -------------------------------------------------- | ----------------------------------------------------------------------- |
| 1   | **Season 09 row → Season 08**                      | Carries the 338 squads. Nothing else can start first.                   |
| 2   | **Create VPL and VCL**, and 19 Gameweeks           | Straight from `gameweek.png`.                                           |
| 3   | **Decide the supermatch** (§4) and build it        | Blocks the VCL import, not the VPL one.                                 |
| 4   | **Import the VPL** — 125 played, 7 scheduled       | With the date decoder and its round-trip check.                         |
| 5   | **Import the VCL** — group phase, then the bracket | Two-legged ties, two supermatches, two unplayed.                        |
| 6   | **Verify against the workbook's own tables**       | P, W, D, L, GF, GA, Pts must match club for club. If they do not, stop. |
| 7   | **Fix the 404 that answers 200**                   | §7.1. Before anything is indexed.                                       |
| 8   | **Walk it on a phone**                             | Twenty minutes; no check can do it.                                     |
| 9   | **Go live**                                        |                                                                         |
| 10  | **Enter the last 9** as they are played            | The workflow, for real, at the smallest stakes.                         |
| 11  | **Close Season 8**                                 | Writes the honours, locks the season. Never done for real.              |

Step 6 is worth dwelling on. The workbook publishes its own tables; ours are
computed by the standings engine from the results alone. **If the two agree, the
engine is proven against a season it has never seen** — better evidence than any
test I have written. And 90 decoded scores make it not a formality: one wrong
decode moves a goal difference, and the check would catch it.

---

## 6 · What I still need from you

Six, and only the first two block the import.

### 6.1 · Is the open Gameweek 18 or 19?

The workbook's Current Matchday sheet says **"Matchday - 18"**. The old site's
live copy of the same sheet says **19**. Both list the same seven VPL fixtures,
and `gameweek.png` puts Round 22 in Gameweek 18 — so 18 is what I would go with,
and 19 looks like a label that ran ahead.

It matters because `/matchday` shows the Gameweek marked current, and the
deadline hangs off it.

> **আপনার উত্তর:**
>
> <!-- -->

### 6.2 · The nine matches still to play — who enters them, and where?

My assumption: **you enter them in the admin panel** as they finish, and the
workbook stops being the source at that moment. If instead the sheet stays the
source and I re-import, say so — it is a different piece of work, and it decides
whether the admin panel is the real tool or a viewer.

> **আপনার উত্তর:**
>
> <!-- -->

### 6.3 · Goalscorers, when you get to them

No hurry — you said you would organise them later. When you do, the shape that
imports cleanly is **one row per scorer per match**:

```
Gameweek, Competition, Home, Away, Player, Goals, Assists
```

The match only has to be identifiable — the two clubs and the round or Gameweek
is enough. Anything is workable; that one needs no guessing.

Until then Season 8 is results-only, like Seasons 1–7, and the scorer pages stay
empty. Nothing else is blocked by it.

> **আপনার উত্তর:**
>
> <!-- -->

### 6.4 · What does "live" mean — which address?

Right now it is `vfa-efootball-v2beta.vercel.app`. You own
`vfa-efootball.pro.bd` (the old site) and `vfa.com`. Launching probably means a
subdomain of the old one so both stay up, or replacing the old site at its own
address.

This decides `NEXT_PUBLIC_SITE_URL`, and every share card and sitemap entry
follows it.

> **আপনার উত্তর:**
>
> <!-- -->

### 6.5 · When Season 8 ends, does Season 9 start with a fresh draft?

I am assuming yes — every squad rebuilt from scratch, which is what the player
identity system was built for. Confirming it tells me whether Season 9 needs
anything beyond what exists.

> **আপনার উত্তর:**
>
> <!-- -->

### 6.6 · Season 02's results — do they exist anywhere?

`/records` counts six seasons, not seven, because **Season 02 has a champion
and no matches**. They were not in the old database. If they exist in a sheet
somewhere, that hole closes.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 7 · Known problems, in the order they would bite

### 7.1 · A page that does not exist answers "200 OK"

`/teams/anything-at-all` renders the not-found page and returns **200**, on the
live site as well as locally. `notFound()` is called and the 404 page appears;
only the status code is wrong, which is why nothing looks broken.

It matters for exactly one reason and it is not small: a crawler reads 200 as
"this page exists", so every mistyped or stale URL becomes a real page as far
as Google is concerned — and the sitemap work is undone by it. Probably
`notFound()` inside a `use cache` boundary, where the status cannot be set after
the shell has gone out.

**An hour, and it has to be before launch, not after.**

> **আপনার উত্তর:**
>
> <!-- -->

### 7.2 · Twelve of the 24 archive clubs still have no crest

The Season 8 twelve all have one, from the old site. The clubs that stopped
playing do not, and show initials. Nobody arriving for the title race will
notice; somebody reading the archive will.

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

### 7.5 · Three admin lists with no way through them

`/admin/matches` has search and filters but no paging or column sort — fine at
64 rows, and Season 8 is about to make it 173. `/admin/gameweeks` and
`/admin/awards` have nothing at all.

Paging on `/admin/matches` is the one that will actually bite, and it bites in
step 2 above.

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
