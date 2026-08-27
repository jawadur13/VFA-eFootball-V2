# Season 9's twelve clubs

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

---

## 7 · What is still open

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

## 8 · What was deliberately not touched

- **No demo data was deleted** — the eight placeholder clubs, 64 test matches
  and 185 demo players all stand ([next.md](./next.md) §1.2).
- **No club was deleted or retired.** Clubs are never deleted (D30); Spartan
  Shield was renamed, not replaced.
- **No season, competition or fixture was created.**
