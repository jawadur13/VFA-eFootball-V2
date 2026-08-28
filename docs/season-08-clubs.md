# Season 8's twelve clubs

> **A correction, 28 August.** This was written as "Season 9's twelve clubs".
> It was wrong: Season 8 is the season being played, Season 9 never existed,
> and these twelve are playing right now. Everything the file records actually
> happened — only the season it names was mine to get wrong. Renamed rather
> than rewritten, because the reasoning still holds and pretending otherwise
> would be a worse record than the mistake.

> The old site's Season 8 page names twelve clubs and their managers. This is
> how they were reconciled against our own — which already existed, which had
> been renamed, which were new — and what was done about it.
>
> **সিজন ৮-এর ১২টা ক্লাব আমাদের ডেটাবেসে বসানোর হিসাব।** কোনটা আগে থেকেই ছিল,
> কোনটার নাম বদলেছে, কোনটা নতুন — আর কী কী করা হলো।

Planned and applied on **27 August 2026**. Everything below is done unless it
says otherwise; §6 is what is still open.

---

## 1 · What the old site said, and what was checked

Source: <https://vfa-efootball.pro.bd/teams/> — "League Teams **SEASON 8**", 12
clubs, each with a manager and a crest.

The old Supabase project was read too (`.env.legacy`, read-only). It holds
Seasons 1–7 and exactly the 24 clubs we imported — **Season 8 is not in it**.
The old site's Season 8 pages are hand-written HTML. So there is no export to
take: Season 8's results will have to come across by hand, which is what
[next.md](./next.md) §1.1 already says.

The old database also stores nothing but `id` and `name` for a club. **No
manager history exists anywhere**, which is why the Spartan/Scarlet question
below could not be answered from data and had to be answered by Jawadur.

| Season 8 club          | Manager                | Was in our database as            |
| ---------------------- | ---------------------- | --------------------------------- |
| Astral Warriors        | Shahriyar Saikot       | Astral Warriors, S04–S07          |
| Beast Era FC           | Md Mainul Hasan        | **Beast Era**, S06–S07            |
| Blaze Dominion FC      | HM Sanaullah           | Blaze Dominion FC, 6 seasons      |
| The Hate Central FC    | Tashil Tazim           | — new                             |
| Destroyers FC          | Shahidul Islam Munna   | The Destroyers FC, S01–S05        |
| Dream Fail Team        | Joy Antar Das          | — new                             |
| Invincible Gunners     | Mahabubur Rahman Akash | — new                             |
| Mystic Spyder          | Mohammed Asif Khan     | — new                             |
| NR Elite               | RI F AT                | — new                             |
| Scarlet Shield XI      | Shahriar Ayon          | **Spartan Shield FC**, S04–S07    |
| Star Vipers CF         | Sheikh Sajid           | Star Vipers CF, S07               |
| Wretchedly Terrible FC | Jawadur Rafid          | Wretchedly Terrible FC, 6 seasons |

**VAR Team** (`VAR`, S05–S07) is the one club that played last season and is
not on the Season 8 list.

---

## 2 · What Jawadur decided

1. **Beast Era FC** is the name to keep — ours gains the "FC".
2. **The Destroyers FC** is the name to keep — the old site's shorter
   "Destroyers FC" is the same club.
3. **Spartan Shield FC becomes Scarlet Shield XI**, short name **SSXI**. One
   club renamed, not two clubs.
4. **Five new clubs**, `HCFC` for The Hate Central FC, the rest as proposed.
5. **VAR Team is not retired** — that decision is deferred.
6. **All twelve managers** added, with placeholder emails built from the club
   name and passwords generated here.
7. **The crests are used.**
8. **Squads come across exactly**, and a player already sitting in a demo club
   is moved out of it rather than copied.
9. **Shirt numbers matched to real life**, editable by both an admin and the
   club's own manager, with two players allowed to share a number as long as
   something says so.
10. **A captain and a vice captain**, plus an optional third, fourth and fifth
    — the same two people able to set them.

---

## 3 · The clubs — [migration 0019](../supabase/migrations/0019_season_09_clubs.sql)

Two renames and five inserts. Nothing deleted, nothing retired.

Both renames keep the club's `id`, so every match, every table position and
every squad comes with them. **The consequence, recorded rather than
discovered later:** the archive now reads "Scarlet Shield XI" for Seasons 4 to
7 as well. That is what treating it as one club means.

There is a table built for exactly that problem — `season_team_snapshots`,
which holds a club's name as it was when a season closed. It is **empty**,
because it is written at season close and the imported seasons never went
through one, and **nothing reads it yet** in any case. Backfilling it would
change no page today. That is its own piece of work, not this one.

The five new clubs are **joined to no competition**. Season 09 is still the
demo season with eight placeholder clubs in it, and putting real clubs inside a
fake league would make the demo data harder to clear rather than easier. They
appear on `/teams` with empty pages until a real Season 09 is built.

[short-names.md](./short-names.md) now carries all 29.

## 4 · The managers — [`season-09-managers.mjs`](../scripts/season-09-managers.mjs)

Twelve managers, and thirteen rows of work: **Jawadur Rafid already existed**,
attached to Manchester City by the demo data, and was moved to Wretchedly
Terrible FC rather than created a second time — the same duplicate the player
identity work exists to prevent, and worse here because a manager carries a
login. Manchester City is a demo club and got a stand-in called **"Demo
Manager"**, deliberately not given a plausible name: it shows on a public page,
and an invented person with a real-looking name is what gets mistaken for a
record later. It goes when the rest of the demo data goes.

A manager in this system **cannot exist without an account** —
`managers.profile_id` is `not null` and reaches `auth.users` — so each one has
a real login, at `<club-slug>@vfa.com`.

They were first created on `vfa.invalid`, a domain RFC 2606 reserves so that it
can never be delegated — safe, but permanently undeliverable. Jawadur owns
`vfa.com` and will create the mailboxes there, so all thirteen were moved onto
it, his own manager account included: it had been `manager1@vfa.demo` from the
demo seed and is now `wretchedly-terrible-fc@vfa.com` like the rest.

The two remaining `@vfa.demo` accounts belong to the demo managers on FC
Barcelona and Real Madrid, and go when the demo data goes.

Recovery is by hand and always will be: an admin holding `managers.manage`
resets a manager's password from `/admin/managers`, which is what the "Reset
password" field on the edit dialog is for. No mail is sent and none needs to
be.

> **Every run of the script issues new passwords**, because an existing one
> cannot be read back, only replaced — which is the only way it can hand over a
> complete list. So the file it writes replaces any earlier one and is the only
> copy of what is in it: `manager-logins.secret.txt` in the project root,
> gitignored. Move it somewhere safe and delete it.

Verified by signing in as three of them across the two runs: the login works,
the profile comes back as a `manager` attached to the right club, they can edit
their own club's bio, and the attempt to edit another club's was refused by
RLS. `npm run smoke` also passes its manager leg for the first time since it
was written — 54 of 54.

## 5 · The crests — [`season-09-crests.mjs`](../scripts/season-09-crests.mjs)

The old site has a real crest for all twelve, and until now **not one of our 24
real clubs had one** — the eight that did were the generated demo badges. Each
was fetched, resized to 512×512 and re-encoded as a palette PNG.

Three of the originals were over the `media` bucket's 2 MB ceiling (the largest
2.8 MB) and would have been refused as they were. After resizing, the largest
is 211 KB and the whole set is about 1.5 MB. PNG rather than WebP because the
share cards render through Satori, which reads PNG and JPEG — so these are
usable when [next.md](./next.md) §3.2 gets done.

This closes [next.md](./next.md) §1.3 for the twelve clubs that matter. Twelve
of our 24 real clubs still have none.

## 6 · The squads — [`season-09-squads.mjs`](../scripts/season-09-squads.mjs)

**338 players across the twelve**, from 24 at Beast Era and Scarlet Shield to
38 at Wretchedly Terrible.

The club pages on the old site are empty until JavaScript runs: each one fetches
a published Google Sheet, one tab per club, three columns — Player, Position,
Note. So the sheet is what this reads, not the page.

The eight demo clubs turned out to be stocked with **real footballers under
their real clubs** — Haaland at Manchester City, Pedri at Barcelona — so a good
share of the auction list was already in the database. 250 names were new; **88
were already here and were moved rather than copied**, which is the only
option: `players.search_key` is unique, so a second Rúben Dias cannot be
created without inventing a disambiguator for a person who does not need one.

`--drop-demo` deletes the demo membership behind each of those 88 instead of
closing it. A closed one would read as a transfer out of a club that never
existed, and Season 9 would show a phantom spell at Bayern.

### The six the identity key could not settle

Only an **exact** identity-key match counts as the same person here. Nothing
fuzzy is acted on, because a script that guesses is a script that welds two
careers together by accident. Six names came back as new-but-similar. Three are
the same footballer:

| The sheet says    | Already here      |                                  |
| ----------------- | ----------------- | -------------------------------- |
| Andrew Robertson  | Andy Robertson    | the same name, one of them short |
| Carlos Augesto    | Carlos Augusto    | a typo in the sheet              |
| Wojciech Szszesny | Wojciech Szczęsny | a typo in the sheet              |

The key folds accents; it does not fold typos, and it has no idea that Andy is
short for Andrew. So those three are written into the script by name, not
reached by lowering a threshold — because the number that would let them
through lets the other three through too, and the other three are **different
people**: Joan García (a keeper) is not Fran García (a defender), Fernando
Torres is not Ferran Torres, and Michael Owen is not Michael Olise.

### What the sheet has that we have no room for

- **Jersey numbers.** There are none — the "No." column on the old site is just
  the row's position on screen, generated as it draws.
- **The Note column.** Twelve entries, of which the interesting ones are one
  "Captain" and one "Vice Captain". Nothing records a captain, so both were
  dropped rather than put somewhere they would not be looked for.
- **Positions** come across as GK / DEF / MID / FWD and land as GK / DF / MF /
  FW. Where the sheet and the demo data disagreed the sheet won: it is the more
  recent statement of where somebody plays.

### Two things that went wrong, and what they cost

The first run created all 250 players and moved none of them, reporting "88
moved" while every one of those had failed. The move built its query as
`from(table).eq(...)`, and a PostgREST filter cannot come before the verb —
there is no `.eq` to call on a bare table. It also counted the move before
attempting it, which is why the tally read as success. Both are fixed: the verb
comes first, and nothing is counted until it has been written.

The second run died halfway through Star Vipers on a DNS blip — 338 names is
338 round trips, and one `ENOTFOUND` was enough. Everything that crosses the
network now gets three goes.

Both were survivable because the script is re-runnable by design: a player
already in the right club with an open membership is left exactly as they are.
The third run finished clean, and a fourth would report 338 unchanged.

### Verified afterwards

Every club's player count equals its number of open memberships. 435 players in
all, 338 at the twelve, 97 still at the eight demo clubs, none unattached, and
**zero duplicate identity keys**.

---

## 7 · Shirt numbers and the armband — [`season-09-jerseys.mjs`](../scripts/season-09-jerseys.mjs), [migration 0020](../supabase/migrations/0020_captaincy.sql)

The auction sheet has no numbers in it, so all 338 were assigned from real
life: Maradona 10, Cafu 2, Trent 66, Musiala 42, Bastoni 95.

A drafted squad is not a real squad, though. Twelve managers picked from the
whole history of football, so one club can hold three men who all wear 10. Each
player therefore has a **list** of shirts rather than one — the number they are
known for, then another they genuinely wore — and the allocator takes them in
three passes:

1. every first choice that nobody else in that squad has claimed;
2. every second choice;
3. a free number that suits the position.

The passes matter. Going player by player, Griezmann reached 9 by improvising —
his 7 and 8 both gone — one line before Haaland asked for it, and Depay took the
7 that George Best was still waiting for. A shirt somebody is known for should
not be lost to somebody who was only filling a gap.

Order within a pass is fixed too. Alphabetical gave Maradona the 11 and left
Pelé with nothing, so a list of names whose number is part of them goes first,
oldest claim before newest — which is why Pelé keeps the 10 at Invincible
Gunners and Cristiano takes the 9 he also wore. 85 of the 338 were improvised
from a position pool; one, Frank Kassie, has no shirt on record anywhere.

### Two players may wear the same number

By explicit instruction, and it is a deliberate absence: there is **no unique
index on (club, shirt)**. A draft is a night of fast typing, and a form that
refuses the second number 10 loses the player rather than the clash.

So the interface says it instead. Both squad screens name every shared number
above the list, outline the boxes that share one, and get out of the way. The
rule lives in [`squad-warnings.ts`](../src/lib/squad-warnings.ts) with 16 tests,
so the admin builder and the manager's own page say the same thing without
either owning it.

### Captaincy

`players.captain_rank`: 1 captain, 2 vice captain, 3, 4 and 5 after them, null
for everyone else. A rank rather than five booleans, because one column then
holds the order too. Unique per club, so naming a second vice captain takes the
armband off whoever had it — which is what happens on a real team sheet, and
better than a constraint error nobody can act on.

It sits on `players` beside `position` and `jersey_no` — the facts that are true
of somebody now — not on `roster_memberships`, which records a season as it was.
A captain who is sold stops being captain.

### The manager can finally do it themselves

Both fields are editable by an admin at `/admin/teams/<club>/squad` **and by
that club's own manager** at `/dashboard/squad`, which until now was a read-only
list with "ask an admin to edit anyone" written under it.

This is the first write in the system granted by **who owns the row** rather
than by a capability, so it is fenced twice: an RLS policy matching the club to
`current_manager_id()` on both `using` and `with check`, and a column guard that
refuses everything except `jersey_no` and `captain_rank`. Ten new assertions in
`npm run db:permission-matrix` hold the line — a manager can number and captain
their own squad, and cannot rename a player, move one, sign one, or touch
another club's.

---

## 8 · Reading a squad of 38 — and why the crests were blank

Two things Jawadur found by opening the page.

### The squad tab now filters and sorts

Thirty-eight names in shirt order is a list you scroll past, not one you read.
The tab keeps its default — keepers, defenders, midfielders, forwards, by
number inside each, the order a team sheet uses — and adds a search, a position
dropdown, and a sort on any of its four columns, with the armband now a column
of its own rather than a badge tucked beside a name.

Its params are `sq`, `pos`, `psort` and `pdir`, not `q`, `sort` and `dir`,
because the **opponents table on the same page already owns those**. Sharing
them would mean sorting one table silently reorders the other behind a tab you
cannot see, so `SortHeader` learned which params it owns and a check now proves
the two do not interfere.

The rules are in [`squad-order.ts`](../src/lib/squad-order.ts) with 11 tests.
The one worth knowing: **a player with no shirt number stays at the bottom
whichever way the arrow points.** Turning "number" round should show 99 down to
1, not float every unnumbered player to the top — they are not the highest
number, they are not a number at all. The same goes for players with no
armband.

### The crests were not broken. Vercel was.

Every crest on the live site rendered as alt text, and the file, the URL and
the database row were all correct. The optimiser in front of them was not:

```
GET /_next/image?url=…/crest.png&w=256&q=75
HTTP/1.1 402 Payment Required
X-Vercel-Error: OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED
```

Vercel's Hobby plan includes a monthly image-transformation allowance, and 37
clubs at two widths each uses it up. Once it is gone, **every** optimised image
on the site is a 402 — which looks exactly like a broken upload and is not one.

So `images.unoptimized` is now on. It costs little: everything the site shows
comes from one bucket capped at 2 MB an object, and the crests are generated at
512×512 as palette PNGs, the largest 211 KB. Twenty managers fetching a 200 KB
badge instead of a 20 KB one is not worth a monthly bill — and a bill that runs
out mid-month and blanks every image is worth less. Delete the line if the plan
is ever upgraded; nothing else knows about it.

### One more thing, if a page looks out of date

These scripts write straight to the database, and the public pages are cached
by tag for hours. So a page can show yesterday's squad until the cache turns
over or the site is redeployed — which is what made shirt numbers look missing
right after they were written. Nothing is wrong; it is the cache, and a deploy
clears it.

---

## 9 · Seventeen clubs stood down — [migration 0021](../supabase/migrations/0021_inactive_clubs.sql)

Everything that is not one of Season 8's twelve or Season 09's eight
placeholders. Twenty-four clubs stay active; seventeen are now inactive:

> Apex Aces · Athletico Madrid · Chaos FC · Chatgaiya FC · Dragonstone FC ·
> Dynasty 3176 · FC Narsingdi Blasters · Ginger FC · Lieutenant FC · Lords FC ·
> Matriskx FC · Playmaker FC · Reybon'$ XI · Tatakae FC · Urban Warriors ·
> Vampire FC · VAR Team

They keep every match, every table position and every honour — `status` is the
only column that moved, and no archive page reads it. What changes is that they
are no longer offered when a season is built, and they carry an "Inactive"
badge.

**VAR Team is in the list.** It played S05, S06 and S07 and was left active on
27 August while the decision was open ([next.md](./next.md) §1.4). This is that
decision, and §1.4 is now closed.

### The four stray clubs are gone

`RLS Team A/B`, two pairs of them, stranded on the public club list by
`db:rls-check` exiting early. Removed at Jawadur's request, in the order the
harness's own cleanup uses: two matches, two stages, two news drafts, four
clubs, four managers, six logins. A match only went if **both** sides were
strays, so a real result could never have been caught by it.

37 clubs now, 20 of them active — Season 8's twelve and the eight demo clubs.

### What the picker showed, and what it shipped

Filtering inactive clubs out in the browser was not enough. The server still
sent all 41 clubs as props for 24 on screen — wasteful, and untrue in a way
that matters: a check looking for an inactive club found its name in the
payload and reported it as still listed. The filtering moved to the server, so
what the page carries is what the page offers.

### Two checks that were wrong about their own subject

Both surfaced here rather than earlier, because until now every club was
active and every club in `teams` had played.

- The participants check counted **every** club and asserted they were all
  tickable — which is precisely the behaviour that was just fixed. It counts
  active clubs now, and asserts that an inactive one is absent. It has to pick
  an inactive club _not already enrolled_: Apex Aces is inactive and genuinely
  in the Season 05 competition the check happened to choose, where it belongs.
- The `/records` check took a club from `teams` in row order and searched for
  it. That is now Invincible Gunners, drafted in August with no match behind
  it, so the all-time table honestly narrowed 36 rows to 0 and the check called
  it a failure. It takes a club that has actually played. The comment warning
  about exactly this trap was already in the file, twenty lines above.

---

## 10 · Three things the dashboard was not saying

### A manager could not tell their club had stood down

The "Inactive" badge existed on the club list and the club's public page —
everywhere except the one page its own manager reads. Sign in with an inactive
club and the dashboard was simply empty: no fixture, no result, no position,
and no reason given. It now carries the badge and one sentence saying the club
is not in the current season, that everything it has ever done is still on its
public page, and that an admin can bring it back.

### The league position was somebody else's year

Found by Jawadur, looking at his own screen. Blaze Dominion's dashboard read
**"League position 1 · 65 pts from 24 played"** under a heading that said
Season 09, with "No fixtures scheduled" directly below it.

That was Season 06, which they won. The query took every standings row the club
had ever had, ordered by rank and took the first — so it showed a club's best
finish in any season, labelled as the current one. **Every one of the twelve
managers saw it**, because none of their clubs is in Season 09 yet: a placing
from a different year, presented as this one.

One filter fixes it — the season. The tile now reads "Not in Season 09" for a
club that is not in it, and a real figure for one that is.

Nothing tested this, which is why it survived. It is a database query rather
than a rule, so there is no pure function to test; a check would have to sign
in as a manager whose club is out of the season and read the tile. Worth doing,
not done.

### And the hint now names the competition

A club can be in four at once. "1st · 65 pts" said nothing about _which_ table,
and the competition name was already in the query.

---

## 11 · What the manager dashboard holds now

It was three pages: an overview, the club's branding, and a squad you could
look at. Four now, and the two that were there say considerably more.

### My profile — the page the permission was already written for

`managers` has carried **nickname, bio, photo and socials** since the schema
was written. The public `/managers/<id>` page renders all four. The RLS policy
`managers_update_own` has always allowed a manager to write them. There was no
form.

Fifteen managers, and between them: **no photograph, no link, three nicknames.**
Not because nobody wanted one — because filling it in needed an admin.

Storage needed one line to match ([migration
0022](../supabase/migrations/0022_manager_own_photo.sql)):
`media/managers/<id>/` was writable only with `managers.manage`, so a manager
could be given a photo and could not choose one. It is now writable by that
manager too, and by no other — the same rule the club folder has had since
0005, one folder along. Two new assertions in `db:rls-check` hold it: their own
yes, somebody else's no.

**Not their name**, which is how the league refers to them and stays with an
admin, the same line the club draws. **Not their password**, by instruction —
while the addresses are placeholders, an admin reset is the only recovery that
works.

### The overview answers the question a manager actually asks

- **Honours**, from the 26 already recorded. The strip the public club page
  uses, on the page its manager reads.
- **The next opponent, and how it usually goes.** A fixture card says who and
  when. This says "Astral Warriors — 6 meetings: 1W 2D 3L, 8–11", from `tally`,
  the same function behind the public head-to-head. Every match ever played was
  already in hand.
- **The whole season, not five of it.** A club plays twenty-odd matches; the
  page that showed the next five and the last five was a page you left in order
  to find the rest.

### Ten places instead of three

Twitter, YouTube and Discord were the whole list, on both forms, written out
twice. Now: **Facebook, WhatsApp, Instagram, X, YouTube, TikTok, Discord,
Telegram, Twitch and a website** — one list in
[`socials.ts`](../src/lib/socials.ts) that both forms and both public pages
read, so the eleventh is a line rather than an edit in six places.

Two things it had to get right, because a form that says "link" gets whatever
people know:

- **A handle is not a URL.** Typing `@rafid` for Instagram used to produce
  `<a href="@rafid">`, which the browser reads as a path on _this_ site. Each
  platform now turns its own handle into an address: `@rafid` →
  `https://instagram.com/rafid`, `+880 1712-345678` → `https://wa.me/8801712345678`.
- **Not everything is a place.** A Discord username is a name; there is nowhere
  to send you. Those render as readable text rather than a link that goes
  nowhere.

X is still stored under the key `twitter`, because that is what the existing
rows say. The label moved on; the key is data and does not get to. 17 tests,
one of which is that an unknown key from some future list still shows up rather
than vanishing.

### The squad says who is actually playing

Goals, assists, men of the match and the weekly awards were all in the database
and readable only from a player's own page — so a manager could see their squad
and could not see which of them was scoring. Three queries scoped to this
season fold onto the names:

> **Erling Haaland** 2 G · 1 A · 2 ★ · 1 ◆

Silent for a player who has done none of it, so the row stays a name rather
than a line of zeroes.

---

## 12 · The demo season, emptied — [`clear-demo.mjs`](../scripts/clear-demo.mjs)

On 28 August, at Jawadur's word. Gone: 6 player awards, 60 player match stats,
64 matches, 5 stages, 4 competitions, 6 Gameweeks, 98 demo roster memberships,
97 demo players, 8 placeholder clubs and 3 demo managers with their logins.

**What stayed is the point.** Season 09 was asked for whole — and the twelve
real clubs had their squads drafted into it in August: 338 `roster_memberships`
against that same season row, which `on delete cascade` would have taken with
it. Asked, and the answer was to keep them. So the season row survives, empty
and ready for the real Season 9 to be built inside it, and only the invented
part is gone.

29 clubs now, 12 of them active. 338 players, 12 managers, 603 matches — every
one of them reachable through a competition, which was not true an hour
earlier.

### Four matches that should not have existed

The demo clubs would not delete: `matches.home_team_id` is ON DELETE RESTRICT
and something still named Manchester City. Four matches, "Apex Aces v
Manchester City 2–1", created by a check harness on 26 August — and pointing at
a **competition that no longer exists**.

That should be impossible. `matches_competition_id_fkey` is valid and ON DELETE
CASCADE; deleting the competition should have taken the matches. I cannot
explain how they survived it, and say so rather than inventing a reason.

What is certain is that they were invisible: every page reaches a match through
its competition, and 603 of the 607 were reachable. They carried no stats, no
legs and no man of the match. Removed by the one thing true of them and of
nothing real — their competition is gone.

### The backup I then destroyed

The script writes a full export before deleting, and it did: 508 KB, every
table. Then I ran it again with `--dry` to confirm the season was empty, and
**the dry run overwrote that backup with a snapshot of the emptiness**, because
the file was written before the `--dry` check and always to the same name.

Nothing real was lost — what it held was the demo season the deletion was meant
to remove, and the 338 real memberships are in the database and in the new
file. But the safety net was destroyed by the thing that was supposed to be
safe, and that is worth writing down. The backup is now stamped with the time
and a dry run writes nothing at all.

### Five harnesses that assumed a live season

Emptying Season 09 turned three checks red and made two throw before they
started. None was a product regression; all five borrowed the demo season's
competitions:

- `rls-check` and `tiebreak-check` hung their fixtures on Season 09's seeded
  VPL, and **threw** when it went. Both now create a league if the season has
  none, and remove it again — `engine-check` does the same, and gets it free
  because the whole run is one transaction that rolls back.
- `smoke` and `filter-check` took `competitions.limit(1)`, which is now a
  Season 01 competition — whose admin page is correctly read-only, so a check
  expecting an editable one failed on right behaviour. Both now ask for a
  season that is still open.
- `/standings` has no table to filter when no season has one. That is now a
  **skip with a reason** rather than a failure. A list with no rows cannot
  prove its filter works, and calling that a failure is how a suite teaches
  people to ignore it.

---

---

## 13 · What is still open

- **VAR Team.** Deferred, not decided. It played S05–S07 and is not in Season 8. Retiring it changes no archive page and only removes it from the pickers
  used to build a new season; one click undoes it. The larger version of the
  same question is [next.md](./next.md) §1.4.
- **The mailboxes at `vfa.com` do not exist yet**, so nobody can recover their
  own account. Settled rather than open: Jawadur resets passwords from
  `/admin/managers`, which already has a "Reset password" field on the edit
  dialog and needs no code. The one thing that dialog still cannot do is change
  an **email**, so a wrong address needs another run of the script.
- **Season 09 itself.** There are clubs and squads now, but no competition and
  no fixtures. The draft screens are built and still have never met a real
  auction list ([next.md](./next.md) §3.7) — this import went round them.
- **32 of the moved players carry demo match stats.** Their goals were scored
  in the 64 fake matches, which belong to the demo clubs, so nothing shows on a
  real club's page — but a career total will exceed the rows listed above it
  until the demo season is cleared. Left alone rather than deleted piecemeal:
  it goes with the rest of the demo data ([next.md](./next.md) §1.2).
- **Season 08's results**, still only on the old site, and now confirmed to
  have no export behind them.

## 14 · What was deliberately not touched

- **No demo data was deleted** — the eight placeholder clubs, 64 test matches
  and 185 demo players all stand ([next.md](./next.md) §1.2).
- **No club was deleted or retired.** Clubs are never deleted (D30); Spartan
  Shield was renamed, not replaced.
- **No season, competition or fixture was created.**
