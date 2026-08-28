# What is next

> Rewritten on **28 August 2026**, after Jawadur corrected something I had
> wrong all along. Everything below follows from the correction.
>
> **আপনার সংশোধনের পর পুরোটা নতুন করে লেখা।** প্রতিটা প্রশ্নের নিচে আপনার লেখার
> জায়গা আছে — যেটা নিয়ে এগোতে চান, সেখানে লিখে দিলেই ধরব।

**How to use it:** write under the **আপনার উত্তর** line of anything you want
moved on. Silence means "not now", which is a perfectly good answer.

---

## 1 · What I had wrong, and what is true

I had been building as though **Season 9 were the next real season** and the
demo season standing in for it. That was never right.

|                               | I thought                           | Actually                                                |
| ----------------------------- | ----------------------------------- | ------------------------------------------------------- |
| Season 8                      | finished, waiting to be handed over | **running right now**                                   |
| Season 9                      | the next season, starting soon      | **never existed** — a demo I was given to build against |
| The 12 clubs and their squads | Season 9's                          | **Season 8's, playing this minute**                     |
| Seasons 1–7                   | the archive                         | the archive ✓                                           |

The demo season was cleared on 28 August, so nothing false is on the site. But
one thing was kept on purpose and is now in the wrong place:

> The **338 squad memberships** — the twelve clubs' players — are attached to
> the empty `Season 09` row, because that is where they were imported. They
> belong to Season 8.

**The fix is small and I have not done it**, because renumbering a season is
not a thing to do without saying so first: the empty `Season 09` row becomes
`Season 08` — number, name and slug — and all 338 memberships come with it,
untouched. No re-import, nothing recreated. Season 8 then exists, with its
squads, ready for its results.

> **আপনার উত্তর** — Season 09 row-টাকে Season 08 বানিয়ে দেব?
>
> <!-- -->

---

## 2 · The launch question — my answer is yes

You asked whether to go live with the last part of Season 8 rather than waiting
for Season 9. **I would, and the reason is not enthusiasm — it is that the work
is much smaller than you think and the timing is unusually good.**

### The results are not a typing job

I looked. Season 8's fixtures and tables are published in the **same Google
Sheet** the squads came from, as CSV, in the same shape:

|                      | Rounds | Played  | Still to play |
| -------------------- | ------ | ------- | ------------- |
| VFA Premier League   | 22     | **125** | 7             |
| VFA Champions League | 6      | **48**  | 2             |

**173 matches, machine-readable.** That is a script — the same shape of work as
the squad import, which took an afternoon and is already written and tested.
Not one of them needs typing.

### The timing will not come round again

This is the VPL table as it stands:

|     | Club              | P   | Pts    |
| --- | ----------------- | --- | ------ |
| 1   | Blaze Dominion FC | 20  | **46** |
| 2   | Astral Warriors   | 21  | **46** |
| 3   | NR Elite          | 21  | **45** |

**Three clubs inside one point, seven matches left.** A site that opens in the
middle of that is a site people come back to. A site that opens on an empty
Season 9 fixture list is a site people bookmark and forget.

### And it is the rehearsal, at the smallest possible stakes

Nine matches remain. Entering those nine through the admin panel — result,
table updates, manager dashboards move — proves the whole workflow while there
are nine chances to get it wrong instead of two hundred. Every worry in §5
below gets answered by doing it.

### One condition, and it is not negotiable

**Import the 173, then check our tables against theirs before telling anyone.**

The old site publishes its own points tables. Ours are computed by the
standings engine from the results. If the two agree, club for club, point for
point, the engine is proven against a season it has never seen — and that is
better evidence than any test I have written. If they disagree, we find out
why, in private, before a single person has looked.

I would write that comparison as a check, so it is a number and not an
impression.

> **আপনার উত্তর** — Season 8 এর শেষ অংশ দিয়ে লাইভ করব?
>
> <!-- -->

---

## 3 · The order I would do it in

Nothing here is started. Each step is a day or less.

|     | Step                                            | Why it is in this position                                               |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| 1   | **Season 09 row → Season 08**                   | Everything else needs Season 8 to exist. Carries the 338 squads with it. |
| 2   | **Import 173 results** from the sheet           | The bulk of the content, and it is a script.                             |
| 3   | **Check our tables against the old site's**     | The gate. Nothing is announced until these agree.                        |
| 4   | **Fix the 404 that answers 200**                | See §5.1. Do it before anything is indexed, not after.                   |
| 5   | **Walk it on a phone**                          | Twenty minutes. The one thing no check can do.                           |
| 6   | **Go live** — share the link                    |                                                                          |
| 7   | **Enter the last 9 matches** as they are played | The workflow, in use, for real.                                          |
| 8   | **Close Season 8** when it ends                 | Writes the honours and locks the season. Never done for real.            |
| 9   | **Season 9: a real draft**                      | The draft screens have never met a real auction.                         |

> **আপনার উত্তর** — ক্রমটা ঠিক আছে? কিছু আগে-পরে করতে চান?
>
> <!-- -->

---

## 4 · What I need from you

Answers here change what I build. 4.1 and 4.3 block step 2 outright.

### 4.1 · Which Gameweek did each round belong to? — the one thing I cannot work out

Answered by Jawadur: the VPL's **22 rounds** are spread over **19 Gameweeks**,
because some Gameweeks carried two rounds. Matchday 19 is open now, deadline
11:59 PM on 30 August, with the seven outstanding league matches in it.

That mapping exists nowhere in the sheet. Every schedule tab is marked "Round
1 … Round 22" and nothing says which Gameweek a round was played in. Matches
here belong to a Gameweek — it is how `/matchday` decides what is on, and how
the deadline is set — so importing without it means 132 matches in no Gameweek
at all.

**This is the single thing worth sending me.** Everything else I already have.

> **আপনার উত্তর** — কোন রাউন্ড কোন Gameweek-এ ছিল?
>
> <!-- -->

### 4.2 · Goalscorers — I looked, and there are none

Not a question any more, just a confirmation. The published spreadsheet has
**18 tabs** and I have now read all of them: twelve squads, four league pages,
the current matchday board, and a short player list. **None records a goal
against a name.** The old site's player page is a directory too — name,
position, club.

So **Season 8 joins Seasons 1–7 as results-only**: tables, form, head-to-head
and the title race all work; the scorer charts stay empty until Season 9, when
they start being recorded properly.

Unless it lives somewhere I cannot see, in which case say so.

> **আপনার উত্তর:**
>
> <!-- -->

### 4.3 · The Champions League is a tournament, not a group — confirm the shape

I had it as "6 rounds, 48 played". It is considerably more, and it changes the
import from a flat list into a real structure:

| Stage                    | Ties                              | State          |
| ------------------------ | --------------------------------- | -------------- |
| League phase, rounds 1–6 | 36 matches                        | played         |
| Quarter Final Playoff    | 2 ties, both legs                 | played         |
| Quarter Final            | 2 ties, both legs                 | played         |
| Semi Final               | 2 ties, both legs                 | played         |
| Third Place Playoff      | Mystic Spyder v Blaze Dominion FC | **not played** |
| **Final**                | **Dream Fail Team v NR Elite**    | **not played** |

Two-legged ties, which our schema handles — `match_legs`, `is_two_legged`, a
bracket that advances — but I want to hear it from you rather than infer a
competition's shape from row labels.

**And it means the launch moment is better than I said in §2:** a three-way
title race _and_ an unplayed cup final.

> **আপনার উত্তর:**
>
> <!-- -->

### 4.4 · The nine matches still to play — who enters them, and where?

My assumption: you enter them in the admin panel as they finish, and the old
site stops being updated at that point. If instead the sheet stays the source
and I re-import, say so — it is a different piece of work and it changes
whether the admin panel is the real tool or a viewer.

> **আপনার উত্তর:**
>
> <!-- -->

### 4.5 · What does "live" mean — which address?

Right now it is `vfa-efootball-v2beta.vercel.app`. You own
`vfa-efootball.pro.bd` (the old site) and `vfa.com`. Launching probably means
one of:

- a subdomain of the old one, so the old site stays up beside it;
- replacing the old site at its own address;
- somewhere on `vfa.com`.

This decides what `NEXT_PUBLIC_SITE_URL` becomes, and every share card and
sitemap entry follows it.

> **আপনার উত্তর:**
>
> <!-- -->

### 4.6 · When Season 8 ends, does Season 9 start with a fresh draft?

I am assuming yes — every squad rebuilt from scratch, which is what the whole
player identity system was built for. Confirming it tells me whether Season 9
needs anything beyond what already exists.

> **আপনার উত্তর:**
>
> <!-- -->

### 4.7 · Season 02's results — do they exist anywhere?

`/records` counts six seasons, not seven, because **Season 02 has a champion
and no matches**. They were not in the old database when we imported it. If
they exist in a sheet somewhere, that hole closes.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 5 · Known problems, in the order they would bite

### 5.1 · A page that does not exist answers "200 OK"

`/teams/anything-at-all` renders the not-found page and returns **200**, on the
live site as well as locally. `notFound()` is called and the 404 page appears;
only the status code is wrong, which is why nothing looks broken.

It matters for exactly one reason and it is not small: a crawler reads 200 as
"this page exists", so every mistyped or stale URL becomes a real page as far
as Google is concerned — and the sitemap work is undone by it. Probably
`notFound()` inside a `use cache` boundary, where the status cannot be set after
the shell has gone out.

**An hour, and it has to be before launch, not after.**

> **আপনার উত্তর:**
>
> <!-- -->

### 5.2 · Twelve of the 24 archive clubs still have no crest

The Season 8 twelve all have one, from the old site. The clubs that stopped
playing do not, and show initials. Nobody arriving for the title race will
notice; somebody reading the archive will.

> **আপনার উত্তর:**
>
> <!-- -->

### 5.3 · Placeholder logins

Twelve managers can sign in at `<club>@vfa.com`, and those mailboxes do not
exist yet, so **you are the password reset**. Fine for twelve people who can
message you. Worth knowing on the day you hand the logins out.

`manager-logins.secret.txt` is still in the project root. Move it somewhere
safe and delete it.

> **আপনার উত্তর:**
>
> <!-- -->

### 5.4 · No public list of players or managers

`/players/<id>` and `/managers/<id>` exist and are in the sitemap; `/players`
and `/managers` do not. The only way to a player is through a club squad. Now
that every manager has a profile they can fill in, `/managers` is the one worth
having.

> **আপনার উত্তর:**
>
> <!-- -->

### 5.5 · Three admin lists with no way through them

`/admin/matches` has search and filters but no paging or column sort — fine at
64 rows, and Season 8 is about to make it 173. `/admin/gameweeks` and
`/admin/awards` have nothing at all.

Paging on `/admin/matches` is the one that will actually bite, and it bites in
step 2 above.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 6 · Offered, not owed

- **A share-card check in CI, after deploy.** Nothing looks at a deployed page.
  The home page once advertised `/index` as its own address, live, and only a
  manual look found it.
- **Run the whole battery against the live site once.** Every run so far has
  been against localhost. Production has different caching and a different
  origin, which is exactly what hid two metadata bugs in August.
- **Installable app (PWA).** Twenty lines, deliberately behind the phone walk.
- **Manager pages worth opening.** Win rate, seasons managed, trophies, every
  club they have run — all in the database and unused. It pairs with §5.4.
- **Crests on the share cards.** The card draws a short name in a circle; twelve
  clubs now have a real badge it could use instead.

> **আপনার উত্তর:**
>
> <!-- -->

---

## 7 · Settled — so nobody reopens them

- **Goalscorers before Season 9 are gone**, and Season 8 looks the same way
  (§4.2). The old database never recorded them.
- **Squads before Season 8 cannot be reconstructed.** The old database recorded
  results, not rosters. Those seasons will always show matches and tables and no
  squad, and inventing one would be a fabrication that reads as a record.
- **No appearance counts anywhere.** Nothing records that a player was in a
  squad for a match, only that they scored or assisted in one.
- **Clubs are never deleted.** One that stops playing is made _inactive_ — it
  keeps every result and leaves the pickers. Seventeen were, on 27 August.
- **A manager cannot reset their own password.** By your instruction: while the
  addresses are placeholders, an admin reset is the only recovery that works.
- **The rate limiter counts per server instance.** On Vercel each server keeps
  its own count. It matters when strangers can reach the admin panel; yours is
  fifteen people behind a login.
- **Ten questions answered "no":** match kickoff times (Gameweek only),
  appearances and lineups, cards and bans, live match-day updates, background
  photography, animation, standings-table polish, error tracking, analytics, and
  a light theme.

## 8 · The context I build against

- **Who it is for:** managers first, spectators second.
- **Scale:** 12 clubs in Season 8, 15–20 managers, squads of 24–38.
- **Season 8 is live now.** Seasons 1–7 are the archive. Season 9 comes next,
  with a fresh draft.
- **Nobody is on the site yet** — which stops being true the day you share it.
- **Live at:** <https://vfa-efootball-v2beta.vercel.app/>
