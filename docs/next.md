# What is next

> Cut back on **29 August 2026** to only what is actually left. Everything that
> was decided, built, or answered has gone — it is all in the git history if it
> is ever wanted (`git show ce0913e:docs/next.md`).
>
> **এখানে শুধু বাকি কাজ আর অমীমাংসিত প্রশ্ন আছে।** যেটা নিয়ে এগোতে চান, তার নিচের
> **আপনার উত্তর** লাইনে লিখে দিলেই ধরব। না লিখলে ধরে নেব "এখন না" — সেটাও উত্তর।

---

## 1 · Where things stand

> Every number here was read out of the database or the live site on 29 August,
> not remembered.

**Season 8 is nine matches from over.**

| Where                                           | What is left                           |
| ----------------------------------------------- | -------------------------------------- |
| VPL                                             | 125 of 132 played                      |
| VCL                                             | 50 of 52 played                        |
| **Gameweek 18** — deadline **30 August**, 23:59 | the 7 remaining Round 22 matches       |
| **Gameweek 19** — deadline **4 September**      | VCL Third Place Playoff, and the Final |

The Final is **Dream Fail Team v NR Elite**; the Third Place Playoff is **Mystic
Spyder v Blaze Dominion FC**.

**The site is deployed and healthy.** `origin/main` matches local, and the live
site serves the current schema — `/records` reads 778, and the cup's legs show
as separate matches in their own Gameweeks.

**The gate is green.** `verify-season-08`: 168 table figures compared against the
workbook, all agree. 287 unit tests, 40 engine, 55 smoke, 92 filter, 38
permission-matrix, 28 RLS, 16 season-close, 16 rulebook, 11 tiebreak, 63 contrast
pairs, 0 responsive hazards.

**What the database does not have yet:** 0 goalscorer rows, 0 men of the match,
0 season awards for Season 8, 17 of 29 clubs without a crest, and 11 of 12
managers without a photo.

---

## 2 · What is left, in the order I would do it

**1 · Finish Season 8.** Nine results, then close it. Closing means the champion
and runner-up for both competitions, and player of the tournament — none of
which exist yet (`season_awards` is empty for Season 8). The close flow is built
and tested; nobody has run it on a real season.

**2 · The content gaps**, in the order they are visible: goalscorers (the
leaderboards at `/stats` are empty without them, and every match page says
nobody scored), then the 17 archive crests, then the manager photos — which are
the managers' own job, but nobody has been told that.

**3 · `/players` and `/managers`.** The pages for one player and one manager
exist and are in the sitemap; the lists that would lead to them do not. The only
route to a player is through a club's squad. Manager pages could carry win rate,
seasons managed, trophies and every club they have run — all already in the
database and unused.

**4 · Before you share it — the whole battery against the live site.** Every run
so far has been against localhost. Production caches differently and sits on a
different origin, which is exactly what hid two metadata bugs in August.

**5 · Season 9.** A fresh draft with changed clubs, so this is real work rather
than a rollover: new squads, possibly new clubs, and the archive snapshot of
Season 8 taken before any of it.

---

## 3 · What I need to know

### 3.1 · The last nine results — who enters them?

You, in the admin panel, is what I would expect, and it is also the rehearsal
that matters: it is the flow every future Gameweek uses. But if you would rather
send me the scores, I will put them in. Gameweek 18 closes on 30 August.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.2 · Goalscorers — what shape can you give them in?

You said you would try to tidy them up later. Whatever the shape, I would rather
build the importer around what you actually have than ask you to reformat: a
sheet per Gameweek, one long list, `match / player / goals / assists` — any of
them is fine, and a photo of a sheet is a starting point too.

Two follow-ups: **is it Season 8 only**, and **do you have men of the match** as
well?

> **আপনার উত্তর:**
>
> <!-- -->

### 3.3 · The 17 archive crests — find them, generate them, or leave them?

If the old site has badges for the retired clubs I will pull them the way I
pulled the Season 8 twelve. If it does not, I can generate them the way the demo
clubs got theirs — real-looking, but invented, which on a page that is otherwise
a record is worth you saying yes to first. Leaving the initials is also a
perfectly good answer.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.4 · `/players` and `/managers` — build them?

Roughly a day for both, with the manager stats. It is the thing most likely to
make a manager open the site on a day their club is not playing.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.5 · When do you plan to share it?

> You have said: **"live er bepare ami pore bolbo."** Nothing is waiting on it
> today — this is only so the order of §2 can be set. A rough date decides
> whether the crests and the player list happen before or after, and when the
> live-site battery run should be.

> **আপনার উত্তর:**
>
> <!-- -->

### 3.6 · Season 9 — when, and what changes?

You said a fresh draft with changes in teams. Knowing roughly when it starts, and
whether the club list changes, decides whether Season 8 needs its archive
snapshot taken first and whether the draft needs anything the admin panel does
not have.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 4 · Offered, not owed

Not planned. Say the word on any of them and it moves into §2.

- **A share-card check in CI, after deploy.** Nothing looks at a deployed page.
  The home page once advertised `/index` as its own address, live, and only a
  manual look found it.
- **Installable app (PWA).** Twenty lines, deliberately behind the phone walk.
- **Crests on the share cards.** The card draws a short name in a circle; twelve
  clubs now have a real badge it could use instead.
- **A real 404 status on a missing club or player.** The page renders correctly
  and carries `noindex`, so Google will not index it — but the HTTP status is
  `200`, because the site streams and the headers are gone before the database
  answers. Both fixes cost a real visitor something (the instant skeleton, or a
  database round trip on every request) to serve a crawler something it does not
  need. Worth doing only if Search Console's "soft 404" report ever annoys you.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 5 · Housekeeping — no answer needed

- `manager-logins.secret.txt` is still in the project root. It is **gitignored
  and has never been committed** — I checked the history — but it holds twelve
  live passwords in plain text. Move it somewhere safe and delete it.
- The `@vfa.com` mailboxes do not exist yet, so **you are the password reset**
  for all twelve managers. Fine for twelve people who can message you; worth
  knowing on the day you hand the logins out.

---

## 6 · Ground rules — not work, just don't reopen

Kept short because each one has already cost a conversation.

- **Goalscorers and squads before Season 8 are gone.** The old database recorded
  results, not scorers or rosters. Those seasons will always show matches and
  tables and no squad; inventing one would be a fabrication that reads as a
  record.
- **No appearance counts anywhere.** Nothing records that a player was in a squad
  for a match, only that they scored or assisted in one.
- **Clubs are never deleted.** One that stops playing is made _inactive_ — it
  keeps every result and leaves the pickers.
- **A manager cannot reset their own password.** By your instruction: while the
  addresses are placeholders, an admin reset is the only recovery that works.
- **The rate limiter counts per server instance.** On Vercel each server keeps
  its own count. It matters when strangers can reach the admin panel; yours is
  fifteen people behind a login.
- **Answered "no":** match kickoff times (Gameweek only), appearances and
  lineups, cards and bans, live match-day updates, background photography,
  animation, standings-table polish, error tracking, analytics, and a light
  theme.

**The context I build against:** managers first and spectators second; 12 clubs,
15–20 managers, squads of 24–38; Seasons 1–7 are the archive, Season 8 is live,
Season 9 comes next with a fresh draft; nobody is on the site yet, which stops
being true the day you share it.

**Live at:** <https://vfa-efootball-v2beta.vercel.app/>
