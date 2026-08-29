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

> <!-- you dont need to change any gameweek now or think about it,,, just try to match the scorer list -->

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

> <!-- if per match, then fine, but check all again carefully -->

---

## 5 · Matches and names — all clean

**Matches.** All 174 pair with one of ours on the two clubs; 21 are written with
the clubs the other way round (their home is our away), which is harmless once
the score is read round with them. **Zero scorelines disagree.** One of our
played matches is not in the source at all — GW14 VCL, Blaze Dominion FC 3–0 The
Hate Central FC — which is the kind of gap you said not to worry about.

**Clubs.** Thirteen names for twelve clubs: the source writes both `DESTROYER
FC` and `Destroyers FC`. One alias handles it.

> <!-- they are same club, keep whats in our website now-->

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

> <!-- the goal assist you cant say which match, but i think you know which gameweek, right? see and calculate the player team that weeek and see where it can be added-->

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

> <!-- if team score is more than players have credited, thats not a problem i guess.. that goal dont recorded the player or lost the player name... but is there any team thats player have more goal in a week than the team score? -->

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

> <!--there was a  transfer window after gameweek 9 so they were in those team before, for these players profile you can change their team to these teams , for gameweek 1-9, their current team will be the team they are in right now (from gameweek 10) -->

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

> <!-- player of the week will be from Best Gameweek total column you wrote here-->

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

> **আপনার উত্তর: yes, option B. match the leaderboard exactly , with calculative guess **
>
> <!-- -->

### 9.2 · The 21 club-Gameweeks that do not add up

Nineteen are short — scorers not written down. I can import what is there and
leave those goals unattributed, which keeps every recorded goal true.

Two are **over**-credited (Blaze Dominion FC, Gameweeks 10 and 15). Do you want
to look at those two, or shall I import what the source says and let the club's
credited goals exceed its scoreline?

> **আপনার উত্তর: dont exceed scoreline, you can put and match them where the goals are uncredited**
>
> <!-- -->

### 9.3 · Player of the week — which reading?

Best single match, or best Gameweek total? They differ in 8 of 17 weeks. If you
already announced winners each week, the announced list beats both — send it and
I will use that.

> **আপনার উত্তর: i answered it above, check it**
>
> <!-- -->

### 9.4 · The eight men of the match at neither club

Three possibilities: the name is right and our squad list is wrong, the fixture
is right and the name belongs to a different match, or it is just a slip. The
database will not accept them either way. Skip them, or do you want to correct
them?

> **আপনার উত্তর: i answer it above, this was due to a transfer window. and i also said how to fix**
>
> <!-- -->

### 9.5 · Two spellings that might be ours to fix

`Yarnick Carrasco` in our database is almost certainly meant to be **Yannick**
Carrasco. And we have `Andy Robertson` where the CSV says `Andrew`. Shall I
correct ours, or leave both and just map them?

> **আপনার উত্তর: keep the spelling what we have**
>
> <!-- -->

### 9.6 · The blurred cup weeks

The source puts both Semi Final legs in its week 18; ours has leg 1 in Gameweek
16 and leg 2 in 17, which is what the August workbook says and what the
verification checks. I will keep ours and read the source's week 18 as covering
both — it reconciles Dream Fail Team and Mystic Spyder exactly. Say if you would
rather it went the other way.

> **আপনার উত্তর:keep the game week as ours, just add the scorers**
>
> <!-- -->

---

## 10 · Your answers, read back

So I am certain I have them right before writing anything:

|                                | You said                                                                | What I take that to mean                                                                     |
| ------------------------------ | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Gameweeks (§3, 9.6)            | "keep the game week as ours, just add the scorers"                      | Our Gameweeks are untouched. The source's numbering is only used to find the right match.    |
| Per-match rows (§4)            | "if per match, then fine, but check all again carefully"                | Confirmed, and the import will not be trusted until the leaderboards reproduce (§12 step 6). |
| Spellings (§5, 9.5)            | "they are same club, keep whats in our website now"                     | Our names stay. The five variants are mapped, not corrected.                                 |
| Placing goals (§6, 9.1)        | "option B... match the leaderboard exactly, with calculative guess"     | Every goal and assist gets placed. The leaderboards must come out exact.                     |
| Under-credited weeks (§7, 9.2) | "if team score is more than players have credited, thats not a problem" | The club's extra goals stay unattributed.                                                    |
| Over-credited weeks (9.2)      | "dont exceed scoreline"                                                 | See §11.1 — this is the one place two of your answers collide.                               |
| Man of the match (§8, 9.4)     | "there was a transfer window after gameweek 9"                          | Recorded as history, not by editing profiles. See §11.2.                                     |
| Player of the week (§8, 9.3)   | "from Best Gameweek total column"                                       | A player's rows in a Gameweek are summed, and the highest total wins it.                     |

**And your question back to me, from §7** — _"is there any team thats player have
more goal in a week than the team score?"_

**Yes. Exactly two, both Blaze Dominion FC.**

|          | Matches that Gameweek                       | Club scored   | Players credited                                                   | Over by |
| -------- | ------------------------------------------- | ------------- | ------------------------------------------------------------------ | ------- |
| **GW10** | Star Vipers 2–4 Blaze · Blaze 2–1 Beast Era | 4 + 2 = **6** | Totti 4, Totti 1, Eto&#39;o 1, Koller 1 = **7**                    | 1       |
| **GW15** | Blaze 2–2 Mystic · Blaze 3–1 Wretchedly     | 2 + 3 = **5** | Makaay 2, Eto&#39;o 1, Totti 1, Zola 1, Makaay 1, Müller 1 = **7** | 2       |

Three goals in the whole season. Every other club-Gameweek is either exact or
short.

---

## 11 · Two things I still need before I write a line

### 11.1 · Blaze Dominion, Gameweeks 10 and 15 — which answer wins?

Your two instructions cannot both hold here, and it is worth ten seconds of your
time rather than a guess of mine:

- **9.1** says match the leaderboards exactly.
- **9.2** says do not exceed the scoreline.

For those two Gameweeks the source credits 3 more goals than Blaze Dominion
scored. So either a match page shows more scorers than goals, or three goals go
missing from Francesco Totti's and Roy Makaay's totals and the Golden Boot is
wrong by that much.

**a.** Leaderboard wins — place all seven, and one match page each week shows a
scorer too many.

**b.** Scoreline wins — place what fits, and up to three goals never appear.

**c.** You look at those two Gameweeks and tell me the right numbers. It is two
weeks and six rows, and it is the only answer that leaves nothing wrong.

I would take **c** if you have five minutes, and **a** otherwise — a leaderboard
is read far more often than a single match's scorer list.

> **আপনার উত্তর:i said those 3 goal that are over recorded add them to the same team's goals in same player name, where goals are underrecorded**
>
> <!-- -->

### 11.2 · The transfer window — how much of it do you want recorded?

Your explanation checks out completely. **Eleven players moved club**, and the
source names both clubs itself:

| Player                | Gameweeks 1–9          | From Gameweek 10 onward |
| --------------------- | ---------------------- | ----------------------- |
| Declan Rice           | The Destroyers FC      | NR Elite                |
| Luis Suárez           | Scarlet Shield XI      | Star Vipers CF          |
| Cristiano Ronaldo     | The Hate Central FC    | Invincible Gunners      |
| Lionel Messi          | The Destroyers FC      | Star Vipers CF          |
| Michael Olise         | Beast Era FC           | The Destroyers FC       |
| Kylian Mbappé         | The Destroyers FC      | The Hate Central FC     |
| Karl-Heinz Rummenigge | Blaze Dominion FC      | Mystic Spyder           |
| Johan Cruyff          | Blaze Dominion FC      | The Hate Central FC     |
| Gianfranco Zola       | Wretchedly Terrible FC | Blaze Dominion FC       |
| Hristo Stoichkov      | Blaze Dominion FC      | Wretchedly Terrible FC  |
| Javier Zanetti        | Mystic Spyder          | Blaze Dominion FC       |

Our database has all eleven at the **right current club**, so nothing is wrong
today. And all **eight** of the odd men of the match are Gameweeks 2–9 — every
one of them before the window. Your explanation accounts for all eight exactly.

Goals are no problem: `player_match_stats` records the club per match, so a
Gameweek 5 goal will be filed under the club they were at then.

**The man of the match is the problem.** A trigger checks that the player is at
one of the two clubs _now_, so those eight will be refused. Two ways out:

**a. Record the transfers properly.** `roster_memberships` already exists for
exactly this — a log with `joined_on` and `left_on` — and today it holds one
open membership per player. I would close the eleven old ones at the Gameweek 9
deadline, open the new ones, and teach the man-of-the-match check to ask "was
this player at that club **when the match was played**" instead of "now". All
eight import, the history is true, and a player's page could one day show that
they moved. About half a day.

**b. Skip the eight.** Ten minutes. Those matches keep no man of the match, and
the transfer stays unrecorded.

I would take **a** — you told me the transfer happened, and a database that
cannot say so will trip over this again next season.

> **আপনার উত্তর: add their transfer , and try to match player of the match according to transfer window, how they were in which team after and before window
> i want each man of the match given in csv to be entered in the database**
>
> <!-- -->

---

## 12 · Your last two answers, and what I checked

### 12.1 · The three surplus goals

> _"i said those 3 goal that are over recorded add them to the same team's goals
> in same player name, where goals are underrecorded"_

Understood: the goal keeps its player, and moves to a Gameweek where Blaze
Dominion is **short**. That satisfies both of your earlier rules at once — the
season total and the Golden Boot stay exact, and no match is credited with more
goals than it had.

Here is Blaze Dominion's whole season, so you can see where the room is:

| GW  | Club scored | Credited | Gap         |
| --- | ----------- | -------- | ----------- |
| 5   | 4           | 3        | **1 short** |
| 10  | 6           | 7        | **1 over**  |
| 14  | 4           | 0        | **4 short** |
| 15  | 5           | 7        | **2 over**  |
| 17  | 11          | 7        | **4 short** |

_(Every other Blaze Gameweek is exact. Gameweek 14 is empty because that is the
one match missing from the source entirely — VCL, Blaze 3–0 The Hate Central.)_

**My proposal, and the reason for it.** Of the surplus rows, three belong to
players who **already have a row in Gameweek 17**, so the goal lands on a match
they were part of rather than one they have to be written into:

| Move   | From                    | To                                | Why that player        |
| ------ | ----------------------- | --------------------------------- | ---------------------- |
| 1 goal | GW10 — Samuel Eto&#39;o | GW17 — Samuel Eto&#39;o (3G → 4G) | already scored in GW17 |
| 1 goal | GW15 — Samuel Eto&#39;o | GW17 — Samuel Eto&#39;o (4G → 5G) | as above               |
| 1 goal | GW15 — Roy Makaay       | GW17 — Roy Makaay (1G → 2G)       | already scored in GW17 |

After the moves everything fits: Gameweek 10 becomes 6 credited against 6
scored, Gameweek 15 becomes 5 against 5, and Gameweek 17 becomes 10 against 11 —
still one short, which is fine and expected.

I chose Gameweek 17 over Gameweek 14 deliberately: Gameweek 14 has **no rows at
all**, so a goal moved there would mean inventing an appearance for a player the
source never mentions in that match. Gameweek 17 needs nothing invented.

Francesco Totti keeps all his goals in both weeks — the arithmetic works out
without touching him.

### 12.2 · The transfer window — checked, and it holds perfectly

> _"add their transfer, and try to match player of the match according to
> transfer window... i want each man of the match given in csv to be entered"_

I tested your rule against every row in the source. **It is exact:**

- All eleven movers appear at their **old** club in Gameweeks 1–9 only, and at
  their **new** club in Gameweeks 10–17 only. **Not one overlap.**
- Applying "old club before Gameweek 10, new club from Gameweek 10" to the men
  of the match: **150 of 150 resolve to one of the two clubs.** Including all
  eight that looked wrong.

So every man of the match in the CSV can go in, as you asked.

`roster_memberships` turns out to be a better fit than I realised — besides
`joined_on` and `left_on` it already has **`joined_gameweek_id` and
`left_gameweek_id`**, which is exactly how you think about the window. The
eleven transfers become: old membership left at Gameweek 9, new membership
joined at Gameweek 10.

---

## 13 · The plan

Nothing is written until you say go. Roughly a day and a half.

### Step 1 · A migration — the transfer window

- Eleven old memberships closed at **Gameweek 9**, eleven new ones opened at
  **Gameweek 10**, in `roster_memberships`. No player's current club changes;
  this only records where they were before.
- `enforce_motm` changes one question: instead of "is this player at one of
  these two clubs **now**", it asks "**was** this player at one of them when
  this match was played". Written against `roster_memberships`, so it stays true
  for every future season and next season's window costs nothing.
- Guarded the way the others are: if a player has no membership covering the
  match, the check falls back to their current club, so nothing that works today
  stops working.

### Step 2 · The importer — `scripts/import-goal-csv.mjs`

Two name maps live in the script and nowhere else: `DESTROYER FC` and the five
player spellings. **Our database is not edited** — your instruction.

**Men of the match — 150 rows.** The source names the match and the player;
there is nothing to infer. All 150.

**Goals and assists — 858 rows, in three passes of falling certainty.** Every
row is written with the pass it came from, so you can always see which is which:

| Pass           | Rows | How the match is decided                                |
| -------------- | ---- | ------------------------------------------------------- |
| **Certain**    | 258  | The source gives the match id. Gameweeks 1–5.           |
| **Determined** | 296  | Only one arrangement is possible.                       |
| **Dealt**      | 304  | Several fit; best fit chosen. Your "calculative guess". |

Two facts do the determining, and together they are stronger than either alone:
a club's players' goals in a match must add up to what the club scored, and the
database allows one row per player per match — so a player with two rows in a
Gameweek **must** have played two different matches.

Each row's club is the club they were at **that Gameweek**, not today, so
Luis Suárez's Gameweek 5 goals are filed under Scarlet Shield XI.

**The three surplus goals** are moved as §12.1 describes, and the script prints
each move by name so it is never silent.

**Player of the week — 17 rows**, highest Gameweek total, as `player_awards`.
Three Gameweeks tie on the total; I will list them and let you break the tie
rather than pick.

### Step 3 · The gate — `scripts/verify-goal-csv.mjs`

Rebuild all three leaderboards from **our** database and compare with the source
**rank for rank**:

|                 | Players | Total       |
| --------------- | ------- | ----------- |
| VPL Golden Boot | 338     | 533 goals   |
| VCL Golden Boot | 338     | 216 goals   |
| Playmaker       | 338     | 626 assists |

Plus: no match credited with more goals than it scored, every club's Gameweek
totals right, and all 150 men of the match present.

If it does not reproduce exactly, **the import is wrong and I will say so rather
than ship it** — the same gate `verify-season-08` gives the league tables. The
three players whose weekly rows already disagree with the leaderboards by one
(Nicolò Barella +1, Roberto Donadoni +1, Fernando Torres +1 goal and +1 assist)
are reported as known exceptions rather than quietly absorbed.

### Step 4 · What the site gains

`/stats` fills in — scorers, assists, involvement, per competition and overall.
Every match page gains its scorers and its man of the match. Player pages gain
real numbers. And Season 8 can be closed with a player of the tournament chosen
from evidence.

### What will still not be true, said plainly

For the **304 dealt rows**, _which_ of a club's two matches that Gameweek a goal
is filed against is inferred. The player, the club, the Gameweek, the season
total, the club total and both leaderboards are all exact. Only the match is a
guess, and the import records that it was one.

Four goals in Gameweek 14 have no scorers at all, because the source is missing
that match (Blaze 3–0 The Hate Central). If you ever find those rows, they drop
straight in.

---

## 14 · One thing to confirm before I start

**§12.1 — the three moved goals.** There were several valid ways to do what you
asked, and I picked the one that invents nothing: two goals added to **Samuel
Eto&#39;o** in Gameweek 17 and one to **Roy Makaay** in Gameweek 17, taken from
their own Gameweek 10 and 15 rows.

A yes is enough. If you would rather they went to a different Gameweek or a
different player — Gameweek 5 is also one short, and Gameweek 14 is four short
— say which and I will follow that instead.

> **আপনার উত্তর:**
>
> <!-- -->

Everything else is settled. Say go and I will build it.
