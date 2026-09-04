# What is next

> Rewritten on **30 August 2026**. Everything that has been built or answered
> since the last cut is gone from here — it is in the git history if it is ever
> wanted (`git show abed441:docs/next.md`).
>
> **এখানে শুধু বাকি কাজ আর অমীমাংসিত প্রশ্ন আছে।** যেটা নিয়ে এগোতে চান, তার নিচের
> **আপনার উত্তর** লাইনে লিখে দিলেই ধরব। না লিখলে ধরে নেব "এখন না" — সেটাও উত্তর।

---

## 1 · Where things stand

> Every number here was read out of the database or the live site on 30 August,
> not remembered.

**Season 8 is seven matches from over.**

| Where                                      | What is left                                                                                                                                                                  |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VPL                                        | 127 of 132 played                                                                                                                                                             |
| VCL                                        | 50 of 52 played                                                                                                                                                               |
| **Gameweek 18** — deadline **30 August**   | The Destroyers v Blaze Dominion · Scarlet Shield v Dream Fail Team · Beast Era v Wretchedly Terrible · Invincible Gunners v Astral Warriors · Dream Fail Team v Blaze Dominion |
| **Gameweek 19** — deadline **4 September** | Third Place Playoff: Mystic Spyder v Blaze Dominion · **Final: Dream Fail Team v NR Elite**                                                                                    |

The title is not settled: **Blaze Dominion 46 (P20) · Astral Warriors 46 (P21) ·
NR Elite 45 (P21)**, and Blaze have a match in hand.

**Live at <https://vfa-efootball.pro.bd/>.** The old vercel.app address
308-redirects here.

**What the database has now that it did not a week ago:** 847 goal and assist
rows, 151 men of the match, 17 players of the week, crests on all 29 clubs, a
manager on 28 of 29 clubs, 31 rows of manager history, and 54 news articles.

**What it still does not have:** season awards for Season 8 (`season_awards` is
empty for it), and photos for 27 of the 28 managers.

**The gate is green.** 377 unit tests · 40 engine · 101 filter · 38 permission
matrix · 28 RLS · 16 season close · 16 rulebook · 11 tiebreak · 63 contrast
pairs · 0 responsive hazards · 30 routes clean at 390px and 360px · 54 news
articles with no anachronisms.

**The assistant is built.** `/api/chat`, the widget on every public page, the
log at `/admin/chat`. It is not answering yet: `GEMINI_API_KEYS` is unset, and
that one variable is the whole of what is between here and working — see §2.3.

---

## 2 · What is left, in the order I would do it

**1 · Finish Season 8.** You are entering the seven results. Then it gets
closed: champion and runner-up for both competitions, and player of the
tournament, none of which exist yet. The close flow is built and tested but has
**never been run on a real season**, so that part is worth doing together — and
closing is the one irreversible act in the admin panel.

**2 · Set `NEXT_PUBLIC_SITE_URL` in Vercel.** One line, and it is the only thing
standing between the new domain and being the canonical one. Until it is set,
`robots.txt` names the old host, all 685 sitemap URLs point at it, and every
shared link's card sends people to the beta address. Details in
[09-environment-devops.md](./09-environment-devops.md) §4.

**3 · A Gemini key, and then the assistant works.** Get one at
<https://aistudio.google.com/apikey> — free, two minutes — and set
`GEMINI_API_KEYS` in `.env.local` and in Vercel. Nothing else is waiting on
anything. Until it is set the button opens, the panel opens, and asking a
question says something went wrong.

Then the part worth doing together: **asking it thirty questions and reading the
answers.** Whether it refuses "what is the capital of France", whether it says
"the record does not exist" about who scored in Season 5 instead of inventing
somebody, whether the Bangla comes back in Bangla. That is a judgement no test
makes, and it is the only way the prompt gets better.

**4 · Before you share it — the whole battery against the live site.** Every run
so far has been against localhost. Production caches differently and sits on a
different origin, which is exactly what hid two metadata bugs in August. No date
is needed: tell me when you are close and it runs then.

**Season 9 is parked.** Nothing is decided and you will say when.

---

## 3 · Two things I found and did not touch

### 3.1 · The P: drive is full, and it is why pages 500

**20 GB drive, nothing free.** `P:\Project` is 15.2 GB of it and the pnpm store
another 2.2 GB.

This project's Turbopack dev cache is the part that moves: `.next/dev` grows to
about **2.5 GB**, and it gets there in a single crawl of the site. I cleared it
twice today and both times one `npm run smoke` filled the disk again — and a
full disk does not fail loudly. It comes back as `/admin/audit` returning 500,
`/admin/matches/…` returning 500, and a smoke run reporting seventeen failures
that have nothing to do with the code. I chased two of those before finding
`ENOSPC` in the dev server's own log.

So: **a 500 on a page that worked yesterday is worth checking the disk before
checking the code.** `npx rimraf .next` with the dev server stopped buys it
back, but only until the next full crawl.

Nothing is deleted here beyond `.next`, which is a build artifact and rebuilds
itself. What to do about the other 15 GB is yours — moving the project off a
20 GB drive is the honest fix.

> **আপনার উত্তর** — কিছু করব?
>
> <!-- -->

### 3.2 · A manager lost their club, and the admin panel can do it silently

Apex Aces had no manager this morning. Shawn Abdullah was linked on 29 August
and the link was gone by the 30th, with no `manager` entry in the audit log
between. I re-linked him — say if that was deliberate and I will undo it.

The mechanism is worth knowing whether or not it was the cause.
[`linkTeam`](../src/app/admin/managers/actions.ts) detaches a manager from
**every** club before attaching them to the chosen one, because
`teams.manager_id` is unique and a handover has to be one coherent step. Saving
the manager form with no club selected therefore detaches them and attaches them
to nothing — the club silently loses its manager, and nothing on that screen
says so.

Worth a guard, if you want one: the form could refuse to save a manager into no
club unless it is asked twice.

> **আপনার উত্তর** — guard দেব?
>
> <!-- -->

---

## 4 · What I need to know

### 4.1 · Manager photos

27 of the 28 managers have none, so `/managers` is a page of initials. These are
the managers' own to upload — a manager can change their own photo from
`/dashboard/profile` — but **nobody has been told that**. Either they get told,
or you collect the photos and I import them like the crests.

> **আপনার উত্তর:**
>
> <!-- -->

### 4.2 · Two clubs whose badge disagrees with their name

The artwork you supplied has a different spelling baked into the picture:

| In the database | On the badge    |
| --------------- | --------------- |
| Matriskx FC     | **MATRISKK FC** |
| Tatakae FC      | **TATAKEA FC**  |

The badges are on the right clubs — I checked. But the name and the picture say
different things, which reads as a mistake on the site. Whichever is right, tell
me and I will either rename the club or wait for new artwork.

> **আপনার উত্তর:**
>
> <!-- -->

### 4.3 · Manager history for the twelve active clubs

`season_team_snapshots` now records who ran which club in which season — 31 rows
across the 17 retired clubs, each credited with every season their club played.
`/managers/<id>` shows it as "Clubs run".

The twelve still playing were left out. They have a manager on record, but
nothing says that person held the club through its earlier seasons, and guessing
would put invented history on a live page. **If you know who ran them in past
seasons, tell me and I will add those too.**

> **আপনার উত্তর:**
>
> <!-- -->

---

## 5 · Offered, not owed

Not planned. Say the word on any of them and it moves into §2.

- **`www.vfa-efootball.pro.bd` has no certificate.** Anyone typing `www` gets a
  browser security warning. Adding the domain in Vercel issues one and redirects
  it. Your click, not mine.
- **A "View site" link in the admin and manager areas.** `/login` has one now;
  `/admin` and `/dashboard` still have no way back to the public site. Their
  navigation is a design surface, so I left it alone.
- **Tap targets.** All 30 routes carry some target under 40px — mostly small
  icon links in table rows. Apple asks for 44, Google 48. A judgement rather
  than a defect, so `ui:mobile` reports it as a note and does not fail.
- **Crests on the share cards.** The card draws initials in a circle; all 29
  clubs now have a real badge it could use instead. The reason it does not is
  that a card is generated at request time for a crawler that will not wait, and
  a card that fetches a remote image is a card that can fail to render.
- **A share-card check in CI, after deploy.** Nothing looks at a deployed page.
  The home page once advertised `/index` as its own address, live, and only a
  manual look found it.
- **Installable app (PWA).** Twenty lines, deliberately behind the phone walk.
- **A real 404 status on a missing club or player.** The page renders correctly
  and carries `noindex`, so Google will not index it — but the HTTP status is
  `200`, because the site streams and the headers are gone before the database
  answers. Both fixes cost a real visitor something to serve a crawler something
  it does not need. Worth doing only if Search Console's "soft 404" report ever
  annoys you.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 6 · Housekeeping — no answer needed

- Two credential files sit in the project root, both **gitignored and never
  committed** — `manager-logins.secret.txt` (the twelve active managers, a
  password each) and `retired-manager-logins.secret.txt` (the sixteen retired
  managers, one shared password). You have said the second stays on your PC.
- The `@vfa.com` mailboxes do not exist, so **you are the password reset** for
  all twenty-eight managers.
- `docs/S08/` is referenced by `verify-season-08.mjs` and is not on disk, so that
  script cannot run. It was never committed. What it checked is now covered by
  the goal-import gate and the season's own data.

---

## 7 · Ground rules — not work, just don't reopen

Kept short because each one has already cost a conversation.

- **Goalscorers and squads before Season 8 are gone.** The old database recorded
  results, not scorers or rosters. Season 8 is the first with any of it, and the
  archive news says so rather than pretending otherwise.
- **No appearance counts anywhere.** Nothing records that a player was in a squad
  for a match, only that they scored or assisted in one.
- **Clubs are never deleted.** One that stops playing is made _retired_ — it
  keeps every result and leaves the pickers.
- **`teams.manager_id` stays unique.** It is not a label: four RLS and storage
  rules read `manager_id = current_manager_id()` to decide who may edit a club,
  upload its crest and name its captain. Manager history lives in
  `season_team_snapshots` instead, which is why one person can hold a live club
  and appear against a retired one without the two records fighting.
- **A manager cannot reset their own password.** By your instruction: while the
  addresses are placeholders, an admin reset is the only recovery that works.
- **The rate limiter counts per server instance.** On Vercel each server keeps
  its own count. It matters when strangers can reach the admin panel; yours is
  fifteen people behind a login.
- **Answered "no":** match kickoff times (Gameweek only), appearances and
  lineups, cards and bans, live match-day updates, background photography,
  animation, standings-table polish, error tracking, analytics, and a light
  theme.
- **Blaze Dominion's three extra goals** in the Season 8 VPL Golden Boot stay as
  they are — "pore kichu pele janabo".
- **Season 9 — do not ask.** Nothing is decided yet; you will say when.
- **The launch date — do not ask.** "Somoy holei share korbo."

**The context I build against:** managers first and spectators second; 12 clubs,
15–20 managers, squads of 24–38; Seasons 1–7 are the archive, Season 8 is live,
Season 9 comes next with a fresh draft; nobody is on the site yet, which stops
being true the day you share it.
