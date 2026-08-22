# 12 · Follow-Up Questions (Round 3)

> Part of the [audit pack](./README.md). Raised by your answers in
> [10-followup-questions.md](./10-followup-questions.md). **Answer inline.**
>
> ⛔ = blocks a phase · ⚙️ = changes the build · 💡 = yes/no suggestion
>
> Only **four** block work. Everything in phases R0 and R1 of
> [06-decisions-and-revised-plan.md](./06-decisions-and-revised-plan.md) can start
> without any of these.

---

## ⛔ Q40 · Backend: confirm the keep-alive instead of the migration

Your reason for leaving Supabase was the 7-day inactivity pause. That is fixable
with a daily cron job hitting a `select 1` route — **30 minutes of work, €0** —
versus 4–7 days to migrate and rebuild the permission boundary. Supabase's free
limits (500 MB DB, 1 GB storage, 50k MAU) are ~1000× this project's needs, and
D31 (per-admin permissions) makes RLS *more* valuable, not less. Full reasoning:
[09 §0](./09-backend-migration-brief.md).

- **(a) Recommended.** New Supabase project + keep-alive cron. Close the question.
- **(b)** Still migrate — then I need to know the target (Neon is the closest
  non-pausing Postgres) and we budget the auth + authorization rebuild.

**Answer: keep supabase**

---

## ⛔ Q41 · Deleting players would erase the archive you just asked for

`player_match_stats.player_id` is `on delete cascade`, so **deleting a player wipes
every goal and assist they ever recorded — including in closed seasons**. Your Q36
answer ("in a new season I may delete every player of all teams and add them
again") would blank Season 01's scorer tables on the first day of Season 02, while
the standings stay intact. Detail: [07 §6](./07-spec-multi-season-archive.md).

Proposed fix, which still gives you a clean roster every season:

- "**Remove from squad**" / "**Clear roster**" → unassigns the player and marks
  them retired. History intact. This becomes the normal season-start action.
- "**Delete player**" → only offered when the player has no recorded stats (i.e. a
  typo you just made). The database refuses otherwise.

- **(a) Recommended.** Adopt the above.
- **(b)** Keep real deletion and accept that old seasons lose their player stats.

**Answer: is it possible to keep a snapshot of the previous season**

> **↳ Reply (audit):** Yes — but a snapshot alone does not save the archive, so the
> answer is "snapshot **and** retire", not "snapshot **instead of** retiring".
>
> A roster snapshot records *who was in the squad*. It does not preserve
> `player_match_stats` rows, which the `on delete cascade` removes when the player
> row goes. What a snapshot *can* preserve is **denormalised season totals** —
> "M. Rahman, Red Lions, 14 goals, 6 assists in Season 09" — written at close and
> no longer tied to `players.id`.
>
> So there are two coherent designs:
>
> | | **A · Retire players (recommended)** | **B · Snapshot, then hard-delete** |
> |---|---|---|
> | Archived leaderboard | full, live-queryable | totals only, frozen |
> | Archived match page ("who scored in this match") | ✅ | ❌ lost |
> | Old player profile pages | ✅ still work | ❌ dead links |
> | Mid-season deletion | safe | **silently loses that season's stats** (the snapshot has not been taken yet) |
> | Extra rows kept | ~350 per season (~3 000 after nine seasons — nothing) | none |
>
> **Adopted: A + snapshots.** You get both — players are retired rather than
> deleted, *and* the season snapshots you asked for are written anyway for rosters,
> identity and awards (Q46/Q47/Q50). Your workflow is unchanged: "Clear roster" at
> the start of a season empties every squad in one click, exactly like deleting
> would, and the admin UI never shows retired players in a picker.
>
> Say so if you would rather have B and accept the lost match-level detail.

---

## ⛔ Q42 · Permissions: confirm the capability list

[11-spec-admin-permissions.md](./11-spec-admin-permissions.md) proposes twelve:
`teams.manage` · `players.manage` · `managers.manage` · `competitions.manage` ·
`fixtures.manage` · `results.enter` · `gameweeks.manage` · `standings.resolve` ·
`news.manage` · `rules.manage` · `season.manage` · `admins.manage`.

Three sub-questions:

1. Is that the right granularity, or do you want it coarser (e.g. one
   "competition operator" bundle) or finer?
2. **Do permissions need to be scoped per competition** — e.g. "this admin only
   runs the Crown Cup"? That is a real pattern in leagues and it roughly doubles
   the size of the feature, so it matters now rather than later.
3. Should **closing a season** (irreversible) be owner-only, or is `season.manage`
   enough?

**Answer: closing season can only be done by super admin and owner.. not for other admins. for other do whats best**

---

## ⛔ Q43 · "Hide unassigned matches" — does that include played ones?

You chose to hide matches with no Gameweek from the public site. Clear for upcoming
fixtures. But a match that was **played** without ever being assigned to a Gameweek
still feeds the standings — hiding it means the table shows results that appear
nowhere on the site.

- **(a) Recommended.** Hide unassigned **fixtures**; always show **played** matches
  in results, team pages and the competition hub.
- **(b)** Hide everything unassigned, and accept that standings can move without a
  visible result.
- **(c)** Hide everything unassigned, and **block marking a match played** until it
  has a Gameweek (forces the workflow, keeps the site consistent).

**Answer: a**

---

## ⚙️ Q44 · Closing a season is irreversible — is there any escape hatch?

You said no editing after close, with heavy warnings. I will enforce that in the
database, so a mistake found afterwards (a wrong score in the final table) has
**no in-app remedy** — it would need direct SQL.

- **(a)** Accept that. The warnings and the forced export are the safety net.
- **(b)** Add an owner-only "Reopen season" that requires typing the season name
  and is logged. Nobody else can see it.

**Answer: b **

---

## ⚙️ Q45 · Do you want to back-fill seasons played before the platform?

If VFA ran seasons before this site existed, the archive can hold them — you would
enter the old results manually into a `completed` season. Worth knowing now,
because it affects whether Season 01 is "the first season ever" or "the first
season on the platform".

**Answer: its on season 9 now.. i wll discus the early seasons later **

---

## ⚙️ Q46 · Honours: what counts as an honour?

- Champion only, or **champion + runner-up**? (Runner-up is free to compute: league
  rank 2, or the losing finalist.)
- Show trophies on the team profile ("VPL — Season 01, Season 03") as well as on
  `/honours`?
- Any per-player honours (e.g. Golden Boot per competition per season)? That one is
  also nearly free from existing data.

**Answer: all you said**

---

## ⚙️ Q47 · Archived pages should show the *old* names — confirm

Team names are editable and managers are transferable (Q19). So if "Red Lions"
becomes "Crimson Lions" in Season 03, Season 01's pages should still read "Red
Lions" with that season's manager. That is what
[07 §2.3](./07-spec-multi-season-archive.md) snapshots.

- **(a) Recommended.** Archived seasons show the name/manager/squad of that season.
- **(b)** Always show current names everywhere (simpler, but history reads wrong).

**Answer: a **

---

## ⚙️ Q48 · News editor: which features beyond bold / italic / link?

The shared editor ([08 §4](./08-spec-rulebook-cms.md)) gives rule points bold,
italic and links. News articles are long-form, so they probably also want:
headings, bullet/numbered lists, block quotes, images, horizontal rules.

Tick what news needs: **headings ☐ · lists ☐ · quotes ☐ · images ☐ · tables ☐**

**Answer: keep one for now. i will fix later**

---

## ⚙️ Q49 · Audit log?

With several admins (D31) and irreversible actions (D18), "who closed Season 01?"
and "who changed that score?" become real questions. A small
`audit_log(actor, action, entity, before, after, at)` written by the mutating
actions is about half a day, and it is the kind of thing you only regret not having.

**Answer: keep log**

---

## ⚙️ Q50 · Mid-season roster changes?

[07 §2.3](./07-spec-multi-season-archive.md) snapshots each squad **at season
close**. If a player is signed or released mid-season, that snapshot records only
the end state — a player who left in Gameweek 5 would be missing from the archived
squad, even though their goals are still in the stats.

- **(a)** Fine — rosters only change between seasons in practice.
- **(b)** Rosters do change mid-season; record squad membership continuously
  (`season_rosters` written on every roster change, with joined/left markers).

**Answer: b **

---

## ⚙️ Q51 · Manager handover — what happens to the old manager's account?

When a team is handed to a new manager, the previous manager's account still
exists (you said managers are never deleted). Should it be:

- **(a)** Kept active but team-less — they can log in and see an empty dashboard.
- **(b)** Marked inactive — login disabled, profile page still visible in archives.
- **(c)** Immediately reassigned to another team.

**Answer: a **

---

## ⚙️ Q52 · Two-legged ties: competition setting or per-match checkbox?

The competition config has a "Two-legged knockout ties" toggle that currently does
**nothing** — every match takes its own checkbox. Either wire the setting (new
knockout matches default from it) or remove it to avoid a lie in the UI.

- **(a) Recommended.** Wire it as the default; keep the per-match override.
- **(b)** Remove the setting; per-match only.

**Answer: dont know what you mean, keep whatever best**

---

## 💡 Q53 · CSV import — your question, answered

> *"I can upload CSV for each team in the database once, that works too? right? or
> do I need a CSV upload option on the admin dashboard too?"*

**Yes, direct CSV import into the database works** (Supabase Studio → Table Editor →
Import CSV), and given "don't keep unneeded things" I would **not** build an admin
CSV screen. Three gotchas to plan for:

1. Your CSV needs the **`team_id` UUID** in every row — so export the team list
   first and paste the right id per file, or import one file per team.
2. `position` must match the enum **exactly**: `GK`, `DF`, `MF`, `FW`.
3. Leave `id` and `created_at` out of the file and let the database fill them.

I will write this up as a short runbook in `docs/13-data-seeding-content.md` rather
than as a feature. Agreed?

**Answer: agree**

---

## 💡 Q54 · Nav for `/seasons` and `/honours` before there is any history

With only Season 01 running, both pages are nearly empty. Show them from day one,
or reveal them automatically once the first season closes?

**Answer: show them from first, becausse i will add old seasons data once its done building**
