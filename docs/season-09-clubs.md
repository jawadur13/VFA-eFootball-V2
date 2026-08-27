# Season 9's twelve clubs

> The old site's Season 8 page names twelve clubs and their managers. This is
> the plan for making our database say the same thing — one rename that carries
> four seasons of history with it, five clubs that do not exist yet, and twelve
> managers the system cannot currently store without also creating twelve
> logins.
>
> **সিজন ৮-এর ১২টা ক্লাব আমাদের ডেটাবেসে বসানোর পরিকল্পনা।** কোনটা আগে থেকেই
> আছে, কোনটা নতুন, আর কোন জায়গায় আপনার উত্তর ছাড়া আমি এগোতে পারব না — সব
> এখানে। প্রতিটা প্রশ্নের নিচে লেখার জায়গা রাখা আছে।

Written **27 August 2026**, before anything was changed. Nothing in this file
has been applied yet.

---

## 1 · What the old site says, and what I checked

Source: <https://vfa-efootball.pro.bd/teams/> — "League Teams **SEASON 8**", 12
clubs, each with a manager and a crest.

I also read the old Supabase project (`.env.legacy`, read-only). It holds
Seasons 1–7 and exactly the 24 clubs we imported — **Season 8 is not in it**.
The old site's Season 8 pages are hand-written HTML. So there is no export to
take: Season 8's results will have to come across by hand, which is what
[next.md](./next.md) §1.1 already says.

The old database also stores nothing but `id` and `name` for a club. **No
manager history exists anywhere** — which is why the Spartan/Scarlet question
below could not be answered from data, only by you.

| Season 8 club          | Manager                | In our database                    |
| ---------------------- | ---------------------- | ---------------------------------- |
| Astral Warriors        | Shahriyar Saikot       | ✅ `ASW`, S04–S07                  |
| Beast Era FC           | Md Mainul Hasan        | ⚠️ as **Beast Era** `BEA`, S06–S07 |
| Blaze Dominion FC      | HM Sanaullah           | ✅ `BLA`, S01, S03–S07             |
| The Hate Central FC    | Tashil Tazim           | ❌ new                             |
| Destroyers FC          | Shahidul Islam Munna   | ⚠️ as **The Destroyers FC** `DES`  |
| Dream Fail Team        | Joy Antar Das          | ❌ new                             |
| Invincible Gunners     | Mahabubur Rahman Akash | ❌ new                             |
| Mystic Spyder          | Mohammed Asif Khan     | ❌ new                             |
| NR Elite               | RI F AT                | ❌ new                             |
| Scarlet Shield XI      | Shahriar Ayon          | ⚠️ = **Spartan Shield FC** `SSFC`  |
| Star Vipers CF         | Sheikh Sajid           | ✅ `SVCF`, S07                     |
| Wretchedly Terrible FC | Jawadur Rafid          | ✅ `WTF`, S01, S03–S07             |

**VAR Team** (`VAR`, S05–S07) is the one club that played last season and is
not on the Season 8 list.

---

## 2 · Your decisions, read back

So that a misreading surfaces now rather than after the database has changed:

1. **Beast Era FC** is the name to keep — ours gains the "FC".
2. **The Destroyers FC** is the name to keep — ours is already right, the old
   site's shorter "Destroyers FC" is the same club.
3. **Spartan Shield FC becomes Scarlet Shield XI**, short name **SSXI**. One
   club, renamed — not two clubs.
4. **Five new clubs**, with **HCFC** for The Hate Central FC and DFT / ING /
   MYS / NRE for the rest.
5. **VAR Team is out of Season 8.**
6. **All twelve managers** get added.

> **আপনার উত্তর** — কিছু ভুল বুঝে থাকলে এখানে লিখুন:
>
> <!-- -->

---

## 3 · The plan

Six steps. A–D are one migration and safe to run together; E is the one that
needs an answer first; F is optional.

### A · Beast Era → Beast Era FC

One row. `name` changes, `short_name` stays `BEA`, and the slug follows the
name — `/teams/beast-era` becomes `/teams/beast-era-fc`, because
[`updateTeam`](../src/app/admin/teams/actions.ts) re-slugifies on every rename
and doing it by hand in the database would leave the two out of step.

Nothing else moves: matches, stats and squads point at the club's `id`, which
does not change.

### B · Spartan Shield FC → Scarlet Shield XI (SSXI)

The same single row — `name`, `short_name`, `slug` — and everything the club
has ever done comes with it, because it is the same `id`: 4 seasons, its S04–S07
matches, its place in every archived table.

**The consequence, stated plainly.** The archive will show "Scarlet Shield XI"
for Seasons 4 to 7 as well. That is what treating it as one club means, and I
think it is right — but it is worth knowing before, not after.

There is a table built for exactly this problem, `season_team_snapshots`, which
records a club's name as it was when a season closed. It is **empty**: it is
written at season close, and the imported seasons never went through a close.
**Nothing reads it yet either** — no public page consults it. So backfilling it
would not change a single page today. It would only preserve the old name for a
future version of the site that knows to look. I would rather do that as its
own piece of work than smuggle it in here.

> **আপনার উত্তর** — পুরনো সিজনগুলোতেও নতুন নাম দেখাবে, ঠিক আছে?
>
> <!-- -->

### C · Five new clubs

| Club                | Short | Slug                  |
| ------------------- | ----- | --------------------- |
| The Hate Central FC | HCFC  | `the-hate-central-fc` |
| Dream Fail Team     | DFT   | `dream-fail-team`     |
| Invincible Gunners  | ING   | `invincible-gunners`  |
| Mystic Spyder       | MYS   | `mystic-spyder`       |
| NR Elite            | NRE   | `nr-elite`            |

Clubs only. **They are not entered into any competition** — Season 9 is still
the demo season with eight placeholder clubs in it, and putting real clubs into
a fake league would make the demo data harder to clear, not easier. They will
appear on `/teams` with empty pages until a real Season 9 is set up.

### D · VAR Team

It played S05, S06 and S07 and is not in Season 8. `retired` is what this
system does with a club that stops playing: it leaves every archive page
exactly as it is, and only disappears from the pickers you use when building a
new season. Reversible in one click if they come back.

I have **not** assumed you want this — say the word and it is one line in the
same migration. The larger version of this question, for the clubs that stopped
after S04 and S05, is [next.md](./next.md) §1.4 and is still open.

> **আপনার উত্তর** — VAR Team কে retire করব?
>
> <!-- -->

### E · The twelve managers — this one is blocked

**A manager cannot exist in this system without a login.** `managers.profile_id`
is `not null` and points at `profiles`, which points at `auth.users`. Creating a
manager through the admin panel creates a real account: it asks for an email
address and a password, and it will not proceed without both.

So "add the twelve managers" means twelve email addresses and twelve passwords
— which I do not have and would not want to invent.

Also worth noting: **Jawadur Rafid already exists as a manager**, attached to
Manchester City from the demo data. That is you. He should be moved to
Wretchedly Terrible FC, not created a second time — exactly the duplicate
problem the player work spent a week solving.

So it is eleven new managers and one re-link. Three ways to get there:

|         | What                                                                                                                | Cost                                                                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **i**   | You give me twelve email addresses; I create twelve accounts with temporary passwords                               | Nothing to build. Twelve live credentials exist from day one, and you have to pass each password to its owner.                                  |
| **ii**  | I invent placeholder emails now and fix them later                                                                  | Cheapest today, worst later: the dialog has no field for changing an email, and a fake address can never reset a password. I would not do this. |
| **iii** | **Make a login optional.** A manager becomes a name and a photo; an account is attached when they actually need one | One migration (drop `not null`) and four files. Then names go in today and logins follow whenever you like.                                     |

**I would do (iii).** A manager is a person in the league, not an account, and
today the system cannot record the first without inventing the second. It also
matches how you will actually onboard them — the name goes on the site now, the
login when they ask for it.

The change is contained: `profile_id` becomes nullable (RLS is unaffected —
`current_manager_id()` matches on `auth.uid()`, and `null` never matches), the
create dialog's email and password become optional, the edit dialog stops
demanding a profile, and `/admin/managers` shows which managers have no login
yet and offers to give them one.

> **আপনার উত্তর** — i, ii না iii? (iii হলে ১২টা ইমেইল ছাড়াই আজই নাম বসানো যাবে)
>
> <!-- -->

### F · The crests — optional, and a genuine find

The old site has a real crest for **all twelve** clubs, and I checked every one
of them resolves:

```
/assets/images/logos/astral-warriors.jpg      … 105 KB
/assets/images/logos/scarlet-shield-xi.png    … 2.7 MB
… twelve in total, all HTTP 200
```

Right now **not one of the 24 real clubs has a crest** — the eight that do are
the demo clubs. Their pages show initials instead.

Three of the twelve are over the `media` bucket's 2 MB limit, so they would be
resized (`sharp`, the same tool that makes the share cards) to 512×512 before
upload — which also makes the pages faster. The script would be a sibling of
[`generate-crests.mjs`](../scripts/generate-crests.mjs), which already knows
the upload path and how to write `teams.logo_url`.

This closes [next.md](./next.md) §1.3 for the twelve clubs that matter, and
unblocks §3.2 — real crests on the share cards instead of a short name in a
circle.

**One thing to confirm:** these are your league's own crests, on your own site,
so putting them on your other site is your call to make and not mine to assume.

> **আপনার উত্তর** — ক্রেস্টগুলো নামিয়ে বসাব?
>
> <!-- -->

---

## 4 · What I will not touch

- **No demo data is deleted.** The eight placeholder clubs, the 64 test
  matches, the 185 demo players all stay until you say otherwise
  ([next.md](./next.md) §1.2).
- **No club is deleted, ever** — that is decision D30, and the archive is why.
  Spartan Shield is renamed, not replaced.
- **No season, competition or fixture is created.** Season 9 as a real season
  is a separate job.
- **Nothing is pushed.** You push.

---

## 5 · Order, checking, and undo

1. Migration `0019_season_09_clubs.sql` — steps A, B, C, and D if you say yes.
   Written the same way as
   [`0014`](../supabase/migrations/0014_club_short_names.sql): a transaction,
   `set local role service_role` so the manager-column guard lets it through,
   and every row read back afterwards.
2. `docs/short-names.md` gains the five new clubs and records `SSFC → SSXI`
   with the reason, so the next person to wonder why finds an answer.
3. The full battery — `npm run smoke`, `ui:filters`, `ui:og`, `test` — because
   a rename touches slugs and a slug touches every share card.
4. Then E, once you have answered. Then F, if you want it.

**Undo:** every step is a one-row update or a `delete` of a club that has no
matches. Nothing here writes to a locked season, and nothing removes data.

> **আপনার উত্তর** — শুরু করব?
>
> <!-- -->
