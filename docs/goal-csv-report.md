# The goal CSVs — what is in them, and what I need from you

> Written **29 August 2026** from `docs/goal csv/`. **Nothing has been changed** —
> no database write, no site change, no importer. Every figure below is
> reproducible with `node scripts/analyse-goal-csv.mjs`.
>
> **প্রশ্নগুলো §9-এ**, প্রতিটার নিচে লেখার জায়গা আছে।

---

## 1 · The short version

The files are in **much better shape than I expected**, and one thing you told
me turns out not to be true — in our favour.

- All **174** matches in the source pair with one of ours, and **not one
  scoreline disagrees**.
- The three leaderboards each agree with their own ranked list **exactly**.
- **335 of 338** players' goals and **337 of 338** players' assists reconcile
  between the weekly rows and the season leaderboards.
- Every player and every club in the files is one of ours. Five names are spelt
  differently; all five resolve to the right player at the right club.

**And the big one:** you said goals and assists are week-wise rather than
match-wise. They are neither — `Player_of_Week` holds **one row per player per
match**, with only the match id left off. That is a far better position to be
in, and §4 shows how I know.

What is genuinely unresolved is smaller than feared but real: **369 goal-rows
and 317 assist-rows cannot be tied to a specific match** without a rule from
you, and **21 club-Gameweeks do not add up** at all.

---

## 2 · What the six files hold

| File              | What it is                                         | Covers                 |
| ----------------- | -------------------------------------------------- | ---------------------- |
| `Match_Results`   | 174 matches, with the man of the match             | Gameweeks 1–17         |
| `Player_Stats`    | goals and assists **per match**, with a match id   | **Gameweeks 1–5 only** |
| `Player_of_Week`  | 858 rows of goals, assists, rating and a score     | Gameweeks 1–17         |
| `Golden_Boot_VPL` | every player's VPL goals, plus a full ranking      | the season             |
| `Golden_Boot_VCL` | every player's VCL goals, plus a full ranking      | the season             |
| `Playmaker`       | every player's assists, both competitions together | the season             |

Season totals as the source states them: **533 VPL goals**, **216 VCL goals**,
**626 assists**.

---

## 3 · The Gameweek correction — confirmed

The spreadsheet's weeks are `1–9, 11–18`. **There is no 10**, exactly as you
said. Subtracting one from 11 upward gives a clean `1–17` with no gap, and the
spreadsheet's 18 becomes our 17.

Gameweeks 18 and 19 are absent from the source, which is right: they are the
seven Round 22 matches and the Final, and they have not been played.

**One thing does not follow the rule.** The two Semi Final **first** legs are
written in the spreadsheet's week 18 alongside the second legs, but ours are a
week earlier, in Gameweek 16 — which is where the workbook you sent in August
put them, and where `verify-season-08` checks they are. So the cup's last two
Gameweeks are blurred together in this source. It matters, and §7 shows how.

---

## 4 · `Player_of_Week` is per match, not per week

Gameweeks 1–5 appear in **both** `Player_Stats` (with match ids) and
`Player_of_Week` (without). Summing the weekly rows per player and comparing:

- **209 of 209 agree exactly** on goals and assists, and
- **209 of 209 agree on the number of rows.**

If the weekly file were one lump per player per week, the row counts would not
match. They match every time. So a player who scored in two matches has **two
rows**, and the file simply omits which match each was.

Across the whole file: **514** player-Gameweeks have one row, **168** have two,
**2** have four.

This is why the job is smaller than you thought. We are not splitting a weekly
total — we are **dealing labelled rows onto matches**.

---

## 5 · Matches and names — all clean

**Matches.** All 174 pair with one of ours on the two clubs; 21 are written with
the clubs the other way round (their home is our away), which is harmless once
the score is read round with them. **Zero scorelines disagree.** One of our
played matches is not in the source at all — GW14 VCL, Blaze Dominion FC 3–0 The
Hate Central FC — which is the kind of gap you said not to worry about.

**Clubs.** Thirteen names for twelve clubs: the source writes both `DESTROYER
FC` and `Destroyers FC`. One alias handles it.

**Players.** 338 named, 338 in our squads, and five spelt differently:

| In the CSV        | In our database   | Club                   |
| ----------------- | ----------------- | ---------------------- |
| Andrew Robertson  | Andy Robertson    | Beast Era FC           |
| Yannick Carrasco  | Yarnick Carrasco  | The Destroyers FC      |
| Wojciech Szszesny | Wojciech Szczęsny | Wretchedly Terrible FC |
| Carlos Augesto    | Carlos Augusto    | Wretchedly Terrible FC |
| Piotr Zielinski   | Piotr Zieliński   | Wretchedly Terrible FC |

Each is the only close name at that club, so all five are safe. Two are ours
being wrong rather than theirs — **Yarnick Carrasco** is really _Yannick_, and I
suspect **Andy Robertson** should stay as we have it. Worth a look (§9.5).

---

## 6 · What can be pinned to a match, and what cannot

Where a club played once in a Gameweek there is nothing to decide. Where it
played twice or more, the **scoreline is a constraint**: the goals credited to a
club's players in a match must add up to what the club scored in it. Working
that through every club-and-Gameweek group:

|                                                          | Groups |
| -------------------------------------------------------- | ------ |
| Club played once — nothing to decide                     | **38** |
| Played more, and the score leaves **exactly one** answer | **36** |
| More than one answer fits                                | **75** |
| **No** answer fits — see §7                              | **21** |

Row by row:

- **172 goal-rows pinned** to a single match.
- **369 goal-rows loose** — the score cannot say which match.
- **317 assist-only rows**, which no scoreline can ever pin: an assist leaves no
  mark on the score that the goal has not already left.

So roughly **a third of the goal-rows land by themselves**, and the rest need a
rule. §9.1 is that question.

---

## 7 · The 21 club-Gameweeks that do not add up

In these, the goals credited to a club's players cannot make the scoreline —
whichever way they are dealt out.

| Gameweek | Club                   | Credited | Club actually scored |
| -------- | ---------------------- | -------- | -------------------- |
| 3        | Scarlet Shield XI      | 2        | 1 + 2 = **3**        |
| 5        | Blaze Dominion FC      | 3        | 1 + 3 = **4**        |
| 6        | The Destroyers FC      | 3        | 3 + 1 = **4**        |
| 7        | Beast Era FC           | 1        | 1 + 1 = **2**        |
| 7        | Wretchedly Terrible FC | 5        | 5 + 1 = **6**        |
| 7        | The Hate Central FC    | 1        | 1 + 1 = **2**        |
| 10       | Blaze Dominion FC      | **7**    | 4 + 2 = 6            |
| 10       | Star Vipers CF         | 4        | 2 + 3 = **5**        |
| 10       | NR Elite               | 7        | 4 + 4 = **8**        |
| 10       | Wretchedly Terrible FC | 6        | 2 + 5 = **7**        |
| 11       | The Hate Central FC    | 3        | 2 + 2 = **4**        |
| 12       | Dream Fail Team        | 1        | 3 + 1 = **4**        |
| 14       | Dream Fail Team        | 1        | 1 + 1 = **2**        |
| 15       | The Destroyers FC      | 1        | 1 + 3 = **4**        |
| 15       | Blaze Dominion FC      | **7**    | 2 + 3 = 5            |
| 15       | Beast Era FC           | 2        | 2 + 3 = **5**        |
| 17       | Dream Fail Team        | **11**   | 3 + 3 + 2 = 8        |
| 17       | Mystic Spyder          | **9**    | 1 + 4 + 1 + 1 = 7    |
| 17       | Blaze Dominion FC      | 7        | 4 + 0 + 7 = **11**   |
| 17       | NR Elite               | 7        | 6 + 1 + 3 = **10**   |
| 17       | Invincible Gunners     | 1        | 3 + 1 = **4**        |

Two different things are going on.

**Nineteen are under-credited** — the club scored more than its named players
account for. That reads as **scorers simply not written down** for some matches,
which is consistent with your "some matches may be missing". It is safe: the
goals we do have are still real, we just will not have all of them.

**Two are over-credited** — GW10 and GW15 Blaze Dominion FC, by one and two
goals. That cannot be a missing record; something is counted that did not
happen, or a match is filed in the wrong week.

**The four in Gameweek 17 are the blurred cup weeks from §3.** Reading the
source's week 18 as covering _both_ our Gameweek 16 and 17 fixes **Dream Fail
Team and Mystic Spyder exactly**. NR Elite and Blaze Dominion still fall short
by 3 and 4 — and the supermatch between them was NR Elite 6–4 Blaze, so it looks
as though that match's scorers were never recorded.

---

## 8 · The two awards

### Man of the match

Named in **150** of the 174 matches, 50 different players, and every name is one
of ours. **Eight name a player who was at neither club:**

| Match   | Gameweek | Fixture                                | Named                 | Actually plays for     |
| ------- | -------- | -------------------------------------- | --------------------- | ---------------------- |
| `VPL14` | 2        | Invincible Gunners v Blaze Dominion    | Hristo Stoichkov      | Wretchedly Terrible FC |
| `VCL02` | 3        | Star Vipers CF v The Hate Central      | Cristiano Ronaldo     | Invincible Gunners     |
| `VPL30` | 4        | Invincible Gunners v Scarlet Shield XI | Luis Suárez           | Star Vipers CF         |
| `VPL41` | 6        | The Hate Central v The Destroyers      | Cristiano Ronaldo     | Invincible Gunners     |
| `VCL21` | 7        | The Hate Central v Blaze Dominion      | Karl-Heinz Rummenigge | Mystic Spyder          |
| `VCL22` | 7        | Wretchedly Terrible v The Destroyers   | Gianfranco Zola       | Blaze Dominion FC      |
| `VCL30` | 8        | Blaze Dominion v The Destroyers        | Karl-Heinz Rummenigge | Mystic Spyder          |
| `VPL66` | 9        | Wretchedly Terrible v Beast Era        | Gianfranco Zola       | Blaze Dominion FC      |

The database refuses these: a trigger checks that a man of the match belongs to
one of the two clubs. So these eight cannot be imported as they stand.

### Player of the week

The file named `Player_of_Week` does not actually mark a winner — it is the full
stats table, with a `Score` column. The score is **goals×3 + assists×2 +
rating**, which fits **793 of 858** rows exactly.

Because the rows are per match, there are **two defensible readings**, and they
disagree in **8 of the 17 Gameweeks**:

| GW  | Best single match                     | Best Gameweek total            | Same?  |
| --- | ------------------------------------- | ------------------------------ | ------ |
| 1   | Victor Osimhen (2G 1A, 16)            | Victor Osimhen (2G 1A, 16)     | yes    |
| 2   | Zlatan Ibrahimović (5G 1A, 27.5)      | Zlatan Ibrahimović (6G 1A, 37) | yes    |
| 3   | Lamine Yamal (4G 2A, 27)              | Lamine Yamal (5G 4A, 41.5)     | yes    |
| 4   | Fernando Torres (6G 3A, 37)           | Fernando Torres (10G 4A, 61.5) | yes    |
| 5   | Lamine Yamal (5G 0A, 25.5)            | Zlatan Ibrahimović (3G 5A, 36) | **no** |
| 6   | Adriano (4G 2A, 26.5)                 | Eden Hazard (4G 3A, 39)        | **no** |
| 7   | Eden Hazard (3G 3A, 28)               | Eden Hazard (4G 4A, 40.5)      | yes    |
| 8   | Zlatan Ibrahimović (6G 0A, 29)        | Eden Hazard (6G 2A, 43.5)      | **no** |
| 9   | Jan Koller (6G 0A, 29)                | Jan Koller (9G 0A, 48)         | yes    |
| 10  | Diego Maradona (4G 6A, 36.5)          | Diego Maradona (4G 7A, 45)     | yes    |
| 11  | Ruud Gullit (3G 2A, 23)               | George Best (4G 2A, 34)        | **no** |
| 12  | Fernando Torres (5G 3A, 34)           | Fernando Torres (5G 3A, 34)    | yes    |
| 13  | Fernando Torres (3G 1A, 21.5)         | Roy Makaay (4G 0A, 29.5)       | **no** |
| 14  | Victor Osimhen (3G 0A, 19.5) — 2 tie  | Lionel Messi (4G 2A, 31.5)     | **no** |
| 15  | Ruud Gullit (4G 3A, 30.5)             | Victor Osimhen (4G 2A, 33.5)   | **no** |
| 16  | Ousmane Dembélé (2G 0A, 13.5) — 3 tie | Ousmane Dembélé (3G 0A, 23)    | yes    |
| 17  | Eden Hazard (3G 3A, 27.5)             | Ruud Gullit (6G 3A, 54)        | **no** |

I have not picked one. §9.3.

---

## 9 · What I need from you

### 9.1 · The 369 loose goal-rows — what rule?

A third of the goal-rows land on a match by themselves. The rest are rows like
"Ruud Gullit, 2 goals, Gameweek 12" where Dream Fail Team played twice and both
matches could hold them.

Three ways I can go, and the difference matters because
`player_match_stats` is what the match pages read:

**A · Import only what is certain.** The 172 pinned rows and nothing else. Every
goal on a match page would be true; the season's totals would be badly short,
and the leaderboards would be wrong.

**B · Deal the loose rows out by best fit and accept the guesses.** Every goal
lands somewhere, the season totals and both leaderboards come out exactly right,
and some individual match pages will credit a goal to the wrong one of a club's
two matches that week. Nobody can tell by looking; it is wrong all the same.

**C · Import the season totals only, not per match.** Leaderboards and player
pages would be exactly right; match pages would show no scorers at all — which
is what they show today.

I lean to **B**, because the thing people look at is the leaderboard and a
player's page, and both are exactly right under B. But it puts invented detail
on 369 rows, and that is your call rather than mine.

> **আপনার উত্তর:**
>
> <!-- -->

### 9.2 · The 21 club-Gameweeks that do not add up

Nineteen are short — scorers not written down. I can import what is there and
leave those goals unattributed, which keeps every recorded goal true.

Two are **over**-credited (Blaze Dominion FC, Gameweeks 10 and 15). Do you want
to look at those two, or shall I import what the source says and let the club's
credited goals exceed its scoreline?

> **আপনার উত্তর:**
>
> <!-- -->

### 9.3 · Player of the week — which reading?

Best single match, or best Gameweek total? They differ in 8 of 17 weeks. If you
already announced winners each week, the announced list beats both — send it and
I will use that.

> **আপনার উত্তর:**
>
> <!-- -->

### 9.4 · The eight men of the match at neither club

Three possibilities: the name is right and our squad list is wrong, the fixture
is right and the name belongs to a different match, or it is just a slip. The
database will not accept them either way. Skip them, or do you want to correct
them?

> **আপনার উত্তর:**
>
> <!-- -->

### 9.5 · Two spellings that might be ours to fix

`Yarnick Carrasco` in our database is almost certainly meant to be **Yannick**
Carrasco. And we have `Andy Robertson` where the CSV says `Andrew`. Shall I
correct ours, or leave both and just map them?

> **আপনার উত্তর:**
>
> <!-- -->

### 9.6 · The blurred cup weeks

The source puts both Semi Final legs in its week 18; ours has leg 1 in Gameweek
16 and leg 2 in 17, which is what the August workbook says and what the
verification checks. I will keep ours and read the source's week 18 as covering
both — it reconciles Dream Fail Team and Mystic Spyder exactly. Say if you would
rather it went the other way.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 10 · What I would do once you have answered

In this order, and nothing before you say so:

1. **Man of the match** — 142 of the 150, straight in. No ambiguity at all: the
   source names the match and the player.
2. **Goals and assists for Gameweeks 1–5** — these have match ids already. 258
   rows, no guessing.
3. **Gameweeks 6–17** — by whichever rule you pick in §9.1.
4. **Verify against the leaderboards.** The three leaderboards are the check: if
   after importing, our VPL top scorers, VCL top scorers and playmakers do not
   match the source rank for rank, the import is wrong and I will say so rather
   than ship it. This is the same gate `verify-season-08` gives the tables.
5. **Player of the week** — as a `player_awards` row per Gameweek, once §9.3 is
   settled.
