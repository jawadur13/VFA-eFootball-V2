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

---

## 6 · What is still open

- **VAR Team.** Deferred, not decided. It played S05–S07 and is not in Season 8. Retiring it changes no archive page and only removes it from the pickers
  used to build a new season; one click undoes it. The larger version of the
  same question is [next.md](./next.md) §1.4.
- **The mailboxes at `vfa.com` do not exist yet**, so nobody can recover their
  own account. Settled rather than open: Jawadur resets passwords from
  `/admin/managers`, which already has a "Reset password" field on the edit
  dialog and needs no code. The one thing that dialog still cannot do is change
  an **email**, so a wrong address needs another run of the script.
- **Season 09 itself.** These are clubs, not a season. No competition, no
  fixtures, no squads. The draft screens are built and have still never met a
  real auction list ([next.md](./next.md) §3.6).
- **Season 08's results**, still only on the old site, and now confirmed to
  have no export behind them.

## 7 · What was deliberately not touched

- **No demo data was deleted** — the eight placeholder clubs, 64 test matches
  and 185 demo players all stand ([next.md](./next.md) §1.2).
- **No club was deleted or retired.** Clubs are never deleted (D30); Spartan
  Shield was renamed, not replaced.
- **No season, competition or fixture was created.**
