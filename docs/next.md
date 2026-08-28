# What is next

> Everything still open, in one place. What was finished is not here — it is in
> the git history and in the notes each piece left behind, which is where a
> record belongs. This file is only the work.
>
> **যা যা বাকি, শুধু সেটুকু।** শেষ হওয়া কাজ এখানে নেই। প্রতিটা অংশে আপনার মন্তব্য
> লেখার জায়গা রাখা আছে — যেটা নিয়ে এগোতে চান, সেখানে লিখে দিলেই ধরব।

**How to use it:** write under the **আপনার উত্তর** line of anything you want
moved on. Silence means "not now", which is a perfectly good answer and the one
several of these have had for a while.

Last updated **27 August 2026**. Since the last update the draft system was
built ([player-identity.md](./player-identity.md)) with both season-by-season
histories, and the twelve clubs of Season 9 were stood up from the old site
([season-09-clubs.md](./season-09-clubs.md)) — which brought twelve real crests
with it and shrank 1.3 by half.

---

## 1 · Yours — nothing here needs code

|     | What                                         | Why it matters                                                                                                                                                                                                                            |
| --- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | **Season 08's remaining results**            | Being played on the old site. You said you would hand them over before Season 09 starts — the archive has a hole between 07 and 09 until then.                                                                                            |
| 1.2 | ~~**Clear Season 09's demo data**~~          | Done 28 August by [`clear-demo.mjs`](../scripts/clear-demo.mjs): 64 matches, 60 stats, 6 awards, 6 Gameweeks, 4 competitions, 8 placeholder clubs, 97 demo players and 3 demo managers. The season row and the twelve real squads stayed. |
| 1.3 | **Club crests**                              | Halved on 27 August: 12 of the 24 archive clubs still have none. The Season 9 twelve came across from the old site, badges and all.                                                                                                       |
| 1.4 | ~~**Retire the clubs that no longer play**~~ | Done 27 August: seventeen made inactive, VAR Team among them. Twenty-four stay active — Season 8's twelve and the eight demo clubs.                                                                                                       |
| 1.5 | **Walk the site on your phone**              | The one I would do first. See §3.1.                                                                                                                                                                                                       |

> **আপনার উত্তর:**
>
> <!-- -->

### A suggestion about 1.2

Clearing the demo season by hand now means deleting in the right order —
awards, then man-of-the-match references, then stats, then matches, then
memberships, then clubs and players — without touching the seven imported
seasons beside them. It has grown since I first offered this, and it is exactly
the kind of job worth writing once and checking twice.

It got harder on 27 August, too. The demo clubs were stocked with real
footballers, and 88 of them have since been drafted into the twelve real
squads. So the clubs and the 97 players still behind them can go, but **32 of
the players who left carry goals from the fake matches** — which is why their
career total is larger than the seasons listed under it, and why the matches
have to go before anything else does.

I would write `scripts/clear-demo.mjs` — dry run first, listing precisely what
it would remove — and run it only when you say. **And take a season export
first**, from `/admin/seasons`: everything else here can be rebuilt from the
database, and this is the one operation that removes rather than adds.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 2 · Waiting on a decision

### 2.1 · Manager pages worth opening

Today a manager page is a name, a photo and a club. Everything else is already
in the database and unused: win rate, seasons managed, trophies, biggest win,
every club they have run.

With 15–20 managers this is the page most likely to be passed between them, and
it needs no migration — only reading what the matches already say.

**You said before:** not for now, do not remove anything, remind me. Nothing was
removed, and the player career page built this week is the same shape of work,
so there is now a pattern to copy.

> **আপনার উত্তর:**
>
> <!-- -->

### 2.2 · Installable app (PWA)

About twenty lines of work, deliberately behind §1.5: installing a site that is
awkward on a phone makes the awkwardness permanent on the home screen.

> **আপনার উত্তর:**
>
> <!-- -->

### 2.3 · No public list of players or managers

`/players/<id>` and `/managers/<id>` exist and are in the sitemap, but there is
no `/players` or `/managers` index. The only way to a player is through a club
squad or the stats table; the only way to a manager is through their club.

This matters more now than when I first raised it: a player page carries a
career, and a career nobody can browse to is a page waiting for a link that
never comes. For 15–20 managers, `/managers` is the more useful of the two, and
it pairs naturally with 2.1.

> **আপনার উত্তর:**
>
> <!-- -->

### 2.4 · Three admin lists have no way through them

Found in the audit you asked for on 26 August. Everything else in the admin
panel has search, filters and sorting; these three do not, and all three will
bite as a real season fills up:

|                    |                                                          | Now        | A real season    |
| ------------------ | -------------------------------------------------------- | ---------- | ---------------- |
| `/admin/matches`   | search and filters, **no paging or column sort**         | 64 matches | 209 in Season 06 |
| `/admin/gameweeks` | **nothing** — every Gameweek with all its matches inside | 6          | ~30              |
| `/admin/awards`    | **nothing** — a card per Gameweek                        | 4          | ~30              |

Paging on `/admin/matches` is the one worth doing first. The other two only
become long once Season 09 is properly under way.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 3 · Mine — offered, not owed

### 3.1 · The phone walk-through

`npm run ui:responsive` reports 0 hazards across 36 pages at 360px, but it is a
static check: it measures what would overflow, and cannot tell you that
something is ugly, cramped or in the wrong order.

The site is live at <https://vfa-efootball-v2beta.vercel.app/>. Twenty minutes
on your phone, and a list of what looks wrong, is worth more than anything else
on this page — and it unblocks 2.2.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.2 · Crests on the share cards

The card draws a club's short name in a circle because a card that fetches a
missing image is a card that fails to render, and until 27 August no real club
had a crest at all.

Twelve now do, including every club that will play Season 9 — so the card can
draw the real badge and keep the circle only for a club that has none. Half the
work here has been done for it.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.3 · Run the whole battery against the live site, once

`smoke`, `ui:og`, `ui:filters` all take `--base`, and every run so far has been
against localhost. Production has different caching and a different origin —
which is exactly what hid two metadata bugs on 25 August until I looked by
hand.

Worth doing before Season 09 opens, and worth repeating after any deploy that
changes a page's shape.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.4 · A share-card check in CI, after deploy

CI runs typecheck, lint, tests, a production build and the database harnesses.
None of them looks at a deployed page. The home page advertised `/index` as its
own address, live, and only a manual look found it.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.5 · A rehearsal for closing Season 09

Closing a season is the one irreversible act in the admin panel, and it has
never been done for real — only in the checks. It writes the honours, snapshots
every club's identity, and locks the season against further writes.

It matters more now: the close also writes `season_team_snapshots`, and the
squads it snapshots are the ones the new draft screens build. A rehearsal on a
throwaway season costs an hour; a mistake costs the archive.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.6 · A page that does not exist answers "200 OK"

Found on 27 August while checking that a renamed club's old address had really
gone. It had — and `/teams/spartan-shield-fc` still answered **200**, with the
not-found page as the body. So does `/teams/anything-at-all`, and `/players/`
and `/seasons/` with nonsense in them, **on the live site as well as locally**.

`notFound()` is being called, and the 404 page renders. Only the status code is
wrong, which is why nothing looked broken. It matters for exactly one reason
and it is not a small one: a crawler treats 200 as "this page exists", so every
mistyped or stale URL is a real page as far as Google is concerned — and the
sitemap work would be undone by it.

I would guess it is `notFound()` inside a `use cache` boundary, where the
status cannot be set after the shell has gone out. Worth an hour before the
site is shared with anyone.

### 3.7 · A first draft, rehearsed

New here, and small. The draft screens were built this week and have never met
a real auction list — only my tests. Before Season 09's real draft, paste one
club's actual list into `/admin/teams/<club>/squad` and see what the preview
says about it. If the parser misreads the shape your auction produces, that is
worth finding on a demo club rather than on the night.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 4 · Settled — so nobody reopens them

- **Goalscorers before Season 09 are gone.** The old database never recorded
  them. Everything in the archive that could be rebuilt, was.
- **Squads before Season 09 cannot be reconstructed either.** "Squads by
  season" on a club page reads `roster_memberships`, and the imported seasons
  have none — the old database recorded results, not rosters. Seasons 01–07
  will always show matches and tables but no squad, and inventing one would be
  a fabrication that reads as a record.
- **No appearance counts anywhere.** Nothing records that a player was in a
  squad for a match, only that they scored or assisted in one, so a "played"
  column would be a number that looks like an appearance record and is not.
- **The rate limiter counts per server instance.** On Vercel the site runs on
  several servers and each keeps its own count, so a determined person could
  get several times the intended limit. It matters when strangers can reach the
  admin panel; yours is 15–20 people behind a login. Left alone deliberately.
- **Ten questions answered "no":** match kickoff times (Gameweek only),
  appearances and lineups, cards and bans, live match-day updates, background
  photography, animation, standings-table polish, error tracking, analytics,
  and a light theme.

## 5 · The context I build against

- **Who it is for:** managers first, spectators second.
- **Scale:** 15–20 active managers, 8 to 16 clubs depending on the season, no
  squad limit — usually 28–30 a club, 40 at the most.
- **Nobody is on the site yet.** They arrive when you share the link, and that
  is when the room to change things quietly closes.
- **Timeline:** ongoing, no fixed deadline.
- **Community:** a Discord server exists; nothing here has been promised to
  anyone.
- **Live at:** <https://vfa-efootball-v2beta.vercel.app/>
- **Season 09 is a demo** until the real one starts.
