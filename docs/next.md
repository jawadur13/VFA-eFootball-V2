# What is next

> Everything still open, in one place. What was finished is not here — it is in
> the git history and in the notes each piece left behind, which is where a
> record belongs. This file is only the work.
>
> **যা যা বাকি, শুধু সেটুকু।** শেষ হওয়া কাজ এখানে নেই। প্রতিটা অংশে আপনার মন্তব্য
> লেখার জায়গা রাখা আছে — যেটা নিয়ে এগোতে চান, সেখানে লিখে দিলেই ধরব।
>
> Replaces `reminders.md` and `todo.md`, both deleted on 26 August 2026.

**How to use it:** write under the **আপনার উত্তর** line of anything you want
moved on. Silence means "not now", which is a perfectly good answer and the one
several of these have had for a while.

---

## 1 · Yours — nothing here needs code

|     | What                                     | Why it matters                                                                                                                                                |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | **Season 08's remaining results**        | Being played on the old site. You said you would hand them over before Season 09 starts — the archive has a hole between 07 and 09 until then.                |
| 1.2 | **Clear Season 09's demo data**          | Eight placeholder clubs (Bayern, Barcelona, Inter, Juventus, Liverpool, Man City, PSG, Real Madrid), 64 test matches, and now the demo awards on top of them. |
| 1.3 | **Club crests**                          | 8 of 32 clubs have one. The rest show initials on their page and their short name on a share card — it works, but it is not a crest.                          |
| 1.4 | **Retire the clubs that no longer play** | All 32 are `active`, including several whose last match was Season 04.                                                                                        |
| 1.5 | **Walk the site on your phone**          | The one I would do first. See §3.1.                                                                                                                           |

> **আপনার উত্তর:**
>
> <!-- -->

### A suggestion about 1.2

Clearing the demo season by hand means deleting matches, then awards, then
clubs, in the right order, without touching the seven imported seasons beside
them. That is exactly the kind of job worth writing once and checking twice.

I would write `scripts/clear-demo.mjs` — dry run first, listing precisely what
it would remove — and run it only when you say. **And take a season export
first**, from `/admin/seasons`: everything else in this project can be rebuilt
from the database, and this is the one operation that removes rather than adds.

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
removed.

> **আপনার উত্তর:**
>
> <!-- -->

### 2.2 · Season-by-season history for players and clubs

`roster_memberships` and `season_team_snapshots` have been recording who was
where, under the name they had at the time, since the beginning. Nothing
displays it yet.

**You said before:** showing a club's _old_ squads might not look good — only
the current one. Worth separating two features that sound alike: "which squad
did this club have in Season 7" (your doubt) is not the same as "which clubs
has this player played for" (a career, which usually reads well). The second
can be built without the first.

**When it has something to show:** after Season 09 closes. Before that there is
one season, and one season is not a history.

> **আপনার উত্তর:**
>
> <!-- -->

### 2.3 · Installable app (PWA)

About twenty lines of work, deliberately behind §1.5: installing a site that is
awkward on a phone makes the awkwardness permanent on the home screen.

> **আপনার উত্তর:**
>
> <!-- -->

### 2.4 · Players, seasons and the draft — **the big one**

Every season VFA rebuilds every squad from scratch, which the database is
mostly shaped for and the admin panel actively fights: releasing a player marks
them `retired`, the players list only shows `active`, and nothing sets a player
back — so next season's draft can only be done by typing the names again, which
creates a second row for the same person and splits their career in half.

The full analysis, the model and what I would build is
[player-identity.md](./player-identity.md), with five questions at the end.

> **আপনার উত্তর:**
>
> <!-- -->

### 2.5 · No public list of players or managers

Found while auditing the navigation and not raised before, so it is new here.
`/players/<id>` and `/managers/<id>` exist and are in the sitemap, but there is
no `/players` or `/managers` index. The only way to a player is through a club
squad or the stats table; the only way to a manager is through their club.

For a league of 15–20 managers, `/managers` is the more useful of the two, and
it pairs naturally with 2.1 — one page listing them, each opening a record
worth reading.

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
on this page — and it unblocks 2.3.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.2 · Crests on the share cards

The card draws a club's short name in a circle because three quarters of the
clubs have no crest, and a card that fetches a missing image is a card that
fails to render. Once 1.3 is done, it should use the real thing.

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

Before the real one, I would close a throwaway season end to end and read what
came out. The reopen path exists, but a rehearsal costs an hour and a mistake
costs the archive.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 4 · Settled — so nobody reopens them

- **Goalscorers before Season 09 are gone.** The old database never recorded
  them. Everything in the archive that could be rebuilt, was.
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
- **Scale:** 15–20 active managers. Nobody is on the site yet — they arrive
  when you share the link, and that is when the room to change things quietly
  closes.
- **Timeline:** ongoing, no fixed deadline.
- **Community:** a Discord server exists; nothing here has been promised to
  anyone.
- **Live at:** <https://vfa-efootball-v2beta.vercel.app/>
- **Season 09 is a demo** until the real one starts.
