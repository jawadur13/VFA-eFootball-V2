# The archive, and how to present it better

> **Closed record.** Everything here was built. Open work lives in
> [next.md](./next.md).
>
> The old site has an `/archive` page. Now that Seasons 1–7 are imported, this
> is what that page does, what our data can already answer, and what was built
> instead of copying it — all five parts, on 25 August 2026. See §7.
>
> **পুরনো সাইটের archive পাতার তুলনায় আমাদের কী আছে, কী নেই, আর কীভাবে আরও
> ভালোভাবে দেখানো যায়।**

---

## 1 · What the old page has

<https://vfa-efootball.pro.bd/archive> is one long page with six sections:

| Section           | What it offers                                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database coverage | Total seasons · matches · goals · teams                                                                                                            |
| All-time records  | Most dominant team, most trophies, most runners-up, best home record, best away record, biggest win, highest-scoring match, most goals in a season |
| Team analytics    | Pick a club, filter by season and tournament → P, W, D, L, GF, GA, GD, trophies, runner-ups                                                        |
| Head-to-head      | Pick two clubs → meetings, wins each, goals each                                                                                                   |
| Match explorer    | Filter by season, tournament, club → search results                                                                                                |
| Hall of Fame      | Champions and runners-up                                                                                                                           |

## 2 · Can we answer all of it? Yes — every single item

Computed from the 603 imported matches and 13 honours, not estimated:

```
COVERAGE          7 seasons · 603 matches · 2,239 goals · 24 clubs

MOST DOMINANT     Athletico Madrid   73.6%  (39 of 53)
                  Lieutenant FC      69.7%  (23 of 33)
                  Dragonstone FC     59.4%  (19 of 32)

BEST HOME         Athletico Madrid   85.7%  (24 of 28)
BEST AWAY         Lieutenant FC      64.7%  (11 of 17)

BIGGEST WIN       Wretchedly Terrible FC 12–0 Matriskx FC   (Season 01)
HIGHEST SCORING   Astral Warriors 10–4 Reybon'$ XI          (Season 06)
MOST GOALS        Season 06 — 829

MOST TROPHIES     Astral Warriors 3 · VAR Team 2 · Athletico Madrid 2
MOST RUNNERS-UP   Blaze Dominion FC 6 · Athletico Madrid 3
```

Blaze Dominion FC losing six finals and winning one is the kind of thing a
records page exists for.

**Nothing is missing from the data.** The only thing that page cannot show and
neither can we is goalscorers, for the reason in
[archive-import.md §3](./archive-import.md).

## 3 · Where our site stands

|                                             | Data | On our site                                                                          |
| ------------------------------------------- | ---- | ------------------------------------------------------------------------------------ |
| Hall of Fame                                | ✓    | ✓ `/honours`, with a most-titles table                                               |
| Per-season standings, results, competitions | ✓    | ✓ `/seasons/season-04/…`                                                             |
| Match explorer                              | ✓    | **partly** — `/results` filters by competition and club, but only the current season |
| Team analytics                              | ✓    | **partly** — a club page shows honours but no history                                |
| Coverage totals                             | ✓    | ✗                                                                                    |
| All-time records                            | ✓    | ✗                                                                                    |
| Head-to-head                                | ✓    | ✗                                                                                    |

### One thing is actually broken

`/teams/astral-warriors` shows three championships and **no matches at all**.
`getTeamMatches` is scoped to the current season, so a club that played
Seasons 4–6 and not Season 09 has empty Fixtures and Results tabs beside a
trophy cabinet.

That is the most visible consequence of the import and the first thing to fix,
before any new page.

---

## 4 · What I would build instead of copying that page

The old page is a **console**: six sections of dropdowns, and until you operate
them everything reads zero — which is exactly how it looked when I opened it.
It asks you to know the page exists, then to know which dropdown answers your
question.

I would put each answer where the question is already being asked, and keep
one page for the sweep of history.

### 4.1 · Fix the club page — _first, and it is a bug_

A club page becomes the club's whole record:

- **All-time strip** at the top: played, won, drawn, lost, goals for and
  against, win rate — across every season
- **Season by season**: a row per season — competition, final position, P W D L,
  and the trophy if there was one
- **Results** tab: every match the club has played, newest first, filterable by
  season and competition
- The trophy cabinet stays where it is

That single page answers everything the old site's "Team analytics" dropdown
does, for the club you are already looking at, with no dropdown at all.

**Effort:** medium. **This is where I would start.**

> **আপনার উত্তর:ha club page a club er sob details add kore daw, r current season er match ebong previous matches alada tab a rekho jate current gulo easily dekha jay... all match page a current gulo o thakte pare **
> <!-- -->

### 4.2 · `/records` — the all-time page

The sweep of history, written as findings rather than as empty tables:

- **Coverage** as one line, not four tiles: "Seven seasons, 603 matches, 2,239
  goals, 24 clubs."
- **The roll of honour** — most trophies, most runners-up, with crests
- **Dominance** — best win rate, best home, best away, each as a small table of
  the top five rather than a single name, because second and third are the
  argument
- **Extremes** — biggest win, highest-scoring match, most goals in a season,
  each linking to the match or season it happened in
- **Every club, ranked** — one sortable all-time table: P, W, D, L, GF, GA, GD,
  win %, trophies

Two rules I would hold to, both of which the old page breaks:

1. **Nothing behind a dropdown.** Every number is on screen when the page
   opens. Filters narrow what is already there.
2. **Every record links to its evidence.** "Biggest win: 12–0" should be a link
   to that match, now that matches have pages.

**Effort:** medium.

> **আপনার উত্তর: ha etake joto attractve r shundor kore tola jay joto besi informative kora jay korish**
> <!-- -->

### 4.3 · Head-to-head, where two clubs already meet

Not a page with two dropdowns — a block on the match page, which already names
both clubs: _"They have met 14 times. Astral Warriors have won 8, Athletico
Madrid 4, with 2 draws."_ and the last five meetings underneath.

Plus a comparison on the club page against any other club, for when nobody is
looking at a specific match.

You had parked this as "optional once the site is ready". The archive changed
the case for it: with 603 historical matches there is now something to compare,
and it was built the same week — see §7.

**Effort:** small — the aggregation is a few lines.

> **আপনার উত্তর: head to head must be needed.. kon page a thakbe ektu bhabte hobe.. but it must be added. tumi vebe ekta page a diye daw jekhane valo hoy, amar further motamt ei bisoye dorkar nai.**
> <!-- এখন করব, নাকি পরে? -->

### 4.4 · Make the match explorer reach the archive

`/results` already searches by club and filters by competition. It is scoped to
the current season, so 603 matches are invisible to it.

Adding a season filter — with "All seasons" as an option — turns the page that
exists into the match explorer the old site has, and one that is searchable by
club name rather than only pickable from a dropdown.

**Effort:** small.

> **আপনার উত্তর: ha jevabe valo hoy koro**
> <!-- -->

### 4.5 · The archive's front door

`/seasons` is currently a list of eight links. With records and clubs behind
it, it could be the way in: the coverage line, the most recent champions, the
roll of honour, then the seasons.

**Effort:** small.

> **আপনার উত্তর: jeta vlo hoy koro.**
> <!-- -->

---

## 5 · Order I would do it in

|     | What                           | Why here                                                     | Size   |
| --- | ------------------------------ | ------------------------------------------------------------ | ------ |
| 1   | Club page history (4.1)        | It is a bug: three trophies and no matches                   | medium |
| 2   | Season filter on results (4.4) | 603 matches currently unreachable from the main results page | small  |
| 3   | `/records` (4.2)               | The page that makes the archive worth having                 | medium |
| 4   | Head-to-head (4.3)             | Best after match pages and club pages are complete           | small  |
| 5   | `/seasons` front door (4.5)    | Ties it together, once there is something to tie             | small  |

The first two are repairs — things that are wrong now that the archive exists.
The last three are new.

## 6 · One thing worth deciding

The old page counts **every** match a club has played, including cup knockouts,
in one record. That is the right default.

But it means Season 01's four playoff matches count toward a club's all-time
record, which is correct, while the league table they were removed from does
not include them, which is also correct. Both are right and they will look
inconsistent to anyone comparing them.

I would label it: "All competitions" on the club record, and let the season
tables be what they are.

> **আপনার উত্তর: ha koro**
> <!-- -->

---

## 7 · What was built (25 August 2026)

All five, in the order above.

|     | What                     | Where                                                        | Commit    |
| --- | ------------------------ | ------------------------------------------------------------ | --------- |
| 1   | Club page history        | `/teams/[slug]` — all-time strip, History and Opponents tabs | `c0a2020` |
| 2   | Season filter on results | `/results?season=all` — 623 matches, searchable by club      | `c0a2020` |
| 3   | All-time records         | `/records`                                                   | `645805a` |
| 4   | Head to head             | match page block, plus Opponents on the club page            | `0713572` |
| 5   | Archive front door       | `/seasons`                                                   | `b63362b` |

Three things worth knowing afterwards:

**Everything is counted from matches, never summed from standings.** A
knockout stage has no table, so a sum of tables loses every cup match ever
played. The club record, the all-time table, head-to-head and the coverage
line all use the same pass.

**A level score is a draw, whatever settled the tie.** Penalties send a club
through; they do not rewrite the scoreline. Two records disagreeing on that
would read as a bug, so the shoot-out is named against the meeting instead.

**Seven seasons, not eight.** `/records` counts seasons that have matches;
Season 02 has champions and no surviving results, so the page says so rather
than letting its total quietly contradict the seasons list.

The only thing still missing is what was always missing: goalscorers before
Season 09, for the reason in [archive-import.md §3](./archive-import.md).
