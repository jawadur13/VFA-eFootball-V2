# 13 · Follow-Up Questions (Round 4)

> Part of the [audit pack](./README.md). Five small questions raised by your round-3
> answers. **None of them block work** — R0 → R4 can proceed. They are needed at the
> points marked below.
>
> Everything else is decided: the plan is
> [06-decisions-and-revised-plan.md](./06-decisions-and-revised-plan.md).

---

## Q55 · How complete are Seasons 1–8? *(needed by R3-6)*

You are on **Season 09**, and 1–8 may be back-filled later. What data actually
exists for them?

- **(a) Champions only** — "Season 05: VPL won by Red Lions". Then a back-filled
  season is essentially an honours row, and the archive needs a *lightweight* mode:
  no fixtures, no standings, no Gameweeks, just results-of-record.
- **(b) Final tables** — champions plus a full league table per competition, but no
  individual match results.
- **(c) Full results** — every fixture and score, enterable like a live season.
- **(d) Mixed** — recent seasons complete, older ones patchy.

This decides whether `/seasons/season-05` renders a full competition hub or a
single honours card, and whether we need a stripped-down "back-fill entry" screen
(entering a full 22-match VPL season by hand is a couple of hours per season).

**Answer:dont think about them now.. make it as a new system where you dont have to think about seasons.. i will decide later on about the old seasons **

---

## Q56 · Is Season 09 already under way? *(needed before data entry)*

If Season 09 has already played Gameweeks, we can either:

- **(a)** Enter the played results so far, so the site launches with a live table.
- **(b)** Launch with Season 09 mid-way and only record matches from launch onward
  (the table would be wrong, so this is only viable if very little has been played).
- **(c)** Season 09 has not started yet — launch clean.

**Answer: you dont have to care about the data now... think of a complete system.. i will decide on data later**

---

## Q57 · Confirm: results entry is not scoped per competition *(needed by R4-1)*

I made this call because you left the granularity to me: an admin with
`results.enter` can enter results for **all four** competitions, not "VCC only".
Per-competition scoping turns each capability into a matrix and roughly doubles the
feature.

Just confirming, because it is the one judgement call that is expensive to reverse
later: is a single results-entry permission across all competitions right for how
VFA is actually staffed?

**Answer: single results-entry permission across all competitions**

---

## Q58 · Award details *(needed by R4-5)*

Three details for `season_awards`:

1. **Ties** — if two players finish on 14 goals, store both as joint winners
   (recommended) or force the admin to pick one?
2. **Scope** — top scorer **per competition** (VPL Golden Boot, VCL Golden Boot…),
   or also a **combined season** Golden Boot across all four competitions?
3. **Runner-up in knockouts** — the losing finalist counts as runner-up, yes?

**Answer: 

1. Ties - both as joint winners
2. Scope - per competition (also a overall season list)
3. Runner-up in knockouts - losing finalist counts as runner-up**

---

## Q59 · Did the competition line-up ever change? *(needed by R2-1 — schema)*

`competition_code` is a Postgres **enum with exactly four values**
(`VPL`, `VCL`, `VCC`, `VSS`). If an earlier season ran a competition that no longer
exists — a different cup, a one-off tournament, or one of the four not being played
that year — the enum has to become a lookup table instead, and that is much cheaper
to decide **before** the baseline schema is written than after.

- **(a)** The same four competitions every season, always.
- **(b)** The line-up has changed / may change — make it a table, not an enum.
- **(c)** Same four, but some seasons did not run all of them (that is fine either
  way — a season simply has fewer competition rows).

Related: teams that played in old seasons but no longer exist will be created as
**retired** teams so the archive can reference them.

**Answer: c**
