# What is left

> One list, kept current. Everything that is not finished, grouped by whose
> move it is, with a link to wherever the reasoning already lives.
>
> **যা যা বাকি, এক জায়গায়।** কোনটা আপনার কাজ, কোনটা আপনার সিদ্ধান্তের অপেক্ষায়,
> আর কোনটা আমি নিজে থেকে করা ভালো মনে করি — এই তিন ভাগে। কিছু শেষ হলে এখানেই
> টিক দিয়ে দেব।

**Keeping it honest:** tick a box when the thing is done and move it to
[§4](#4--done) with the date. Detail belongs in the file each line points at —
this one is the state, not the argument.

Last updated **25 August 2026**.

---

## 1 · Yours — data and operations

Nothing here needs code. All of it needs the person who knows the league.

- [ ] **Season 08's remaining results.** Being played on the old site; you said
      you would hand them over before Season 09 starts.
- [ ] **Clear Season 09's demo data** — the eight placeholder clubs (Bayern,
      Barcelona, Inter, Juventus, Liverpool, Man City, PSG, Real Madrid) and
      the 64 test matches — when the real Season 09 begins.
- [ ] **Club crests.** 8 of the 32 clubs have one. Until the rest arrive, a
      club shows its initials on its page and its short name on a share card,
      which works but is not a crest.
- [ ] **Retire the clubs that no longer play.** All 32 are `active`, including
      several whose last match was Season 04. The admin panel can do it; you
      said you would.
- [ ] **Walk the site on your phone.** This is the one I would do first — see
      why in [§3](#3--mine-suggestions-not-requests).

## 2 · Parked features — waiting on a decision from you

Each of these is described in full in [reminders.md](./reminders.md); the
number is the section there.

- [ ] **Where man-of-the-match awards add up** — §5. The award itself is built
      (26 Aug); what is not decided is whether past winners belong somewhere
      collective: a count on a player's page, a section on the honours board,
      or nowhere. **Player of the week** is the untouched half — a Gameweek
      award is a different table.
- [ ] **Manager pages worth opening** — §3. Today: name, photo, club. Possible
      from data already recorded: win rate, seasons managed, trophies, biggest
      win, every club they have run. With 15–20 managers this is the page most
      likely to be passed around between them.
- [ ] **Player and club season-by-season history** — §2. Nothing to show until
      a second season closes, so this waits for Season 09 to end. The tables
      that feed it (`roster_memberships`, `season_team_snapshots`) are already
      recording.
- [ ] **Installable app (PWA)** — §4. About twenty lines, and deliberately
      after the phone walk-through: installing a site that is awkward on a
      phone makes the awkwardness permanent.

## 3 · Mine — suggestions, not requests

- [ ] **Crests on share cards.** The card draws a club's short name in a
      circle because three quarters of the clubs have no crest. Once they do,
      the card should use the real thing — small change, waits on §1.
- [ ] **Run the whole battery against the live site once**, before Season 09
      opens. `smoke`, `ui:og`, `ui:filters` all take `--base`, and every run so
      far has been against localhost. Production has different caching and a
      different origin; those are exactly the conditions that hid the two
      metadata bugs found on 25 August.
- [ ] **A share-card check after deploy, in CI.** CI runs typecheck, lint,
      tests, a production build and the database harnesses — nothing that
      looks at a deployed page. The home page advertised `/index` as its own
      address, live, and only a manual look found it.

## 4 · Done

| Shipped     | What                                                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 26 Aug 2026 | Man of the match — one per match, admin-chosen, demo season filled in — [reminders §5](./reminders.md)                                                                   |
| 25 Aug 2026 | Matchday page, and the three lists that could not be searched                                                                                                            |
| 25 Aug 2026 | Club short names, chosen rather than generated — [short-names.md](./short-names.md), migration 0014                                                                      |
| 25 Aug 2026 | Share cards for match, club, season and competition, plus the default banner; the X title bug and the localhost URLs — [reminders §1](./reminders.md)                    |
| 25 Aug 2026 | The archive, all five parts: club history, results across every season, `/records`, head-to-head, `/seasons` as the front door — [archive-plan.md §7](./archive-plan.md) |
| 24 Aug 2026 | Seasons 01–07 imported from the old database — 603 matches, 13 honours — [archive-import.md](./archive-import.md)                                                        |

## 5 · Settled — not coming back

- **Goalscorers before Season 09** are gone. The old database never recorded
  them; no amount of work recovers it. Everything in the archive that could be
  rebuilt, was.
- **The rate limiter counting per server instance** — [reminders §7](./reminders.md).
  Deliberately left alone: it matters when strangers can reach the admin panel,
  and yours is 15–20 people behind a login.
- The ten questions answered "no" in [reminders §8](./reminders.md) — match
  kickoff times, appearances, cards and bans, live updates, analytics, and the
  rest.
