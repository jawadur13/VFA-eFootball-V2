# Reminders — things Jawadur asked me to bring up again

> Parked, not dropped. Each of these was answered with "remind me later" or
> "let's discuss this after", so nothing here is being built and nothing here
> has been deleted either. When one becomes relevant I raise it, with what it
> needs from you.
>
> **পরে মনে করিয়ে দেওয়ার তালিকা।** এগুলো বাদ দেওয়া হয়নি, থামিয়ে রাখা হয়েছে।
> কোনোটাই এখন বানানো হচ্ছে না, আবার কোনো সিস্টেমও মুছে ফেলা হয়নি। সময় হলে
> মনে করিয়ে দেব — সাথে কী কী সিদ্ধান্ত লাগবে সেটাও।

Answers live in [suggestions.md](./suggestions.md); this file is only what was
deferred. For everything outstanding at a glance — these included, plus the
data and operational jobs that are yours — see [todo.md](./todo.md).

---

## 1 · Social share cards (dynamic OG images) — **done, 25 August 2026**

Raised once match pages existed, as agreed, and built the same day. Your three
answers: both the logo and the competition colour, and the score only once the
match has been played.

Where they came out:

- **Default** — the hero banner as `public/og.jpg`, on every page without a
  card of its own. Built by `npm run og:build`.
- **Generated** — a match, a club, a season and a competition each draw their
  own through `next/og`, in the site's own palette.
- **`npm run ui:og`** checks what a pasted link actually looks like: an image
  that exists and loads, a title that names the page rather than the site, and
  nothing advertising localhost.

Two things worth remembering about it:

- There was more wrong than a missing picture. Every page shared to X under the
  same title, and the beta deployment told scrapers its images lived on
  `localhost:3000`. Both are fixed.
- A card draws a club's **initials**, not its crest — three quarters of the
  clubs have no crest uploaded, and a card that fetches a remote image is a
  card that can fail to render. Worth revisiting once the crests are in.

---

## 2 · Season-by-season history for players and clubs — §B5

**You said:** not needed, and you are thinking that showing a club's _old_
squads would not look good — only the current season's. But **do not remove
the system yet.** Remind me.

**Nothing has been removed.** `roster_memberships` and
`season_team_snapshots` still record who was where under the name they had at
the time, and every closed season keeps writing to them. That data is
accumulating whether or not anything displays it, which is the right way round
— you can turn the feature on later and it will have history to show. The
reverse would not be recoverable.

**A distinction worth keeping when we come back to it:** "which squad did this
club have in Season 7" (you are unsure about) is a different feature from
"which clubs has this player played for" (a player's career, which usually
reads well). We can build the second without the first.

**When to raise it:** after Season 9 closes and there is a second season to
compare against. Before that it has nothing to show.

---

## 3 · Manager pages worth visiting — §B6

**You said:** not needed for now, do not remove the system, remind me.

**Nothing has been removed.** A manager page exists — name, photo, club. What
was proposed was making it worth opening: win rate, seasons managed, trophies,
biggest win, every club they have run. All of it is derivable from matches and
awards already recorded; none of it needs a migration.

**When to raise it:** when there is more than one season of results, or when
managers start asking to see their own record. With 15–20 active managers this
is the page most likely to be shared between them.

---

## 4 · Installable app / PWA — §B7

**You said:** remind me, because another mobile-responsiveness test has to
happen first.

**Agreed, and that is the right order.** Installing a site that is awkward on a
phone just makes the awkwardness permanent on the home screen.

**What is already true:** `npm run ui:responsive` reports 0 hazards across 32
pages at 360px, but that is a static check — it cannot lay a page out. The real
test is you, on your phone. The site is live at
<https://vfa-efootball-v2beta.vercel.app/>, so that test costs nothing now.

**When to raise it:** right after you have gone through the site on a phone and
told me what looks wrong. The PWA itself is about twenty lines.

---

## 5 · Player of the match / Player of the week — §B10 — **partly done, 26 August 2026**

**Man of the match is built.** One per match, chosen by whoever enters the
result, on the admin match page; shown on the public match page above the
goals. Seasons 01–07 stay empty, like their scorers. Season 09's twenty played
matches were filled in as demo data by `node scripts/seed-motm.mjs` — the
match's top scorer where there was one, otherwise a player from the winning
side.

Two things the database enforces rather than the form: the player must play
for one of the two clubs, and un-playing a match takes the award back.

**Where they add up: the player's page, and nowhere else.** Your call, and it
is built — a fourth tile beside goals and assists, counting every season
rather than the current one, labelled so it does not read as a season figure.
The honours board stays what it is: things won by a club over a season.

**Player of the week is built too**, on 26 August, and with it player of the
tournament — one per competition, which you asked for at the same time. Both
live in `player_awards` and are picked on `/admin/awards`. The plan and your
answers are in [player-of-the-week.md](./player-of-the-week.md).

Nothing is left in this entry.

<details>
<summary>What this said before it was built</summary>

### The original entry

**You said:** VFA _does_ award these. Discuss later, remind me.

**This changes the shape of it.** I had proposed it as an optional editorial
flourish; if the awards are already part of how VFA runs, then the site should
carry them, and the question becomes where they are decided rather than whether
to have them.

**What it would need:** a small table (award kind, Gameweek or match, player,
optional note), an admin screen to pick, and a place on the homepage and the
match page to show it. One migration.

**What I will need from you:** who picks, how often (per match, per Gameweek,
per month?), and whether past winners should be listed somewhere like the
honours page.

**When to raise it:** after match pages are live — that is the natural home for
"player of the match".

</details>

---

## 6 · Head-to-head — §B2 — **done, 25 August 2026**

Built once the archive gave it something to compare. It lives where the
question is already being asked: a block on the match page, and a record
against every opponent on the club page rather than a picker asking you to
choose one. See [archive-plan.md §4.3](./archive-plan.md).

---

## 7 · Something I explained badly — §E3

**You said:** "bujhini ki bolla" — so this is my fault, not yours. Here it is
in plain terms.

There is a limit on how many changes one person can make per minute, so a
broken script cannot hammer the database. It works by counting requests in the
server's memory. On Vercel your site runs on several servers at once, and each
keeps its own count — so someone determined could get several times the
intended limit by being spread across them.

**Does it matter to you?** Almost certainly not. It matters when strangers can
reach your admin panel; yours is 15–20 people you know, behind a login. I would
leave it exactly as it is and revisit only if the league opens up.

**No action needed.** This entry exists so the phrase in the audit docs is not
a mystery next time you read it.

---

## 8 · Things settled, so they do not come back

Recorded so nobody re-opens them by accident:

| Question                                         | Your answer                                                                                                |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Does a match have its own date and time?         | **No — Gameweek only.** The schema is correct as it stands.                                                |
| Keep `players.rating`?                           | **No** — and it was already gone: migration 0007 dropped it long before I raised it. My finding was wrong. |
| Record appearances / lineups?                    | **No.**                                                                                                    |
| Track cards and bans?                            | **No.**                                                                                                    |
| Live match-day updates?                          | **No** — results are entered in one batch after the round.                                                 |
| Background photography?                          | **No.**                                                                                                    |
| Animation and motion?                            | **No.**                                                                                                    |
| Standings table polish (bands, movement arrows)? | **Not now.**                                                                                               |
| Error tracking (Sentry)?                         | **No.**                                                                                                    |
| Analytics?                                       | **Not now.**                                                                                               |

---

## 9 · Context you gave me, which I am building against

- **Who it is for:** managers first, spectators second.
- **Scale:** 15–20 active managers. Nobody is on the site yet — they arrive
  once the build is finished. So there is still room to change things without
  breaking anyone's habits, and that room closes the day you share the link.
- **Timeline:** ongoing, no fixed deadline.
- **Community:** a Discord server already exists, and nothing on the
  suggestions list has been promised to anyone.
- **Live at:** <https://vfa-efootball-v2beta.vercel.app/>

---

_Nothing in this file is in progress. Ask me about any of it whenever you like
— "reminders.md-er 4 nombor" is enough to start._
