# 4 · Fix Plan — Ordered Backlog

> ⚠️ **Superseded in part by [06-decisions-and-revised-plan.md](./06-decisions-and-revised-plan.md).**
> This plan was written before the [05](./05-open-questions.md) answers. Where the
> two disagree, 06 wins — it cancels the kickoff-date and tie-breaker-editor tasks,
> defers the upload/auth/caching work behind the backend decision, and adds the
> multi-season and rulebook work. The defect→task mapping below is still accurate.

> Part of the [audit pack](./README.md). Each task has an ID, the defect it closes
> (see [03-defects-and-risks.md](./03-defects-and-risks.md)), the files it touches,
> and an acceptance test. Work top-down: later phases assume earlier ones are done.
>
> Sizes are rough: **S** ≤ 1h · **M** a few hours · **L** a day or more.

---

## Phase F0 · Make the project bootable and safe (do first, ~half a day)

| ID | Task | Closes | Size |
|---|---|---|---|
| **F0-1** | Create `.env.example` with all five keys (no values) and add `!.env.example` to `.gitignore`. Verify a clean clone can follow the README. | A3 | S |
| **F0-2** | Remove the hardcoded admin credentials from `scripts/seed-admin.mjs`; read `ADMIN_EMAIL`/`ADMIN_PASSWORD` from env and exit if missing. If that password was ever used on a live project, rotate it. | S1 | S |
| **F0-3** | **Verify the GRANT question**: `supabase db reset` on a clean local stack, then load `/` anonymously. If reads fail, add `0009_grants.sql`. | A4 | M |
| **F0-4** | Set Auth policy: `enable_signup = false`, `minimum_password_length = 8`, `password_requirements = "lower_upper_letters_digits"` in `supabase/config.toml` **and** in the hosted project's dashboard. | S2 | S |
| **F0-5** | Add `next.config.ts` `images.remotePatterns` for the Supabase Storage host (plus any interim image host you actually use). | A1 | S |

**Phase gate:** a fresh clone + fresh Supabase project reaches a working
anonymous homepage, an admin can log in, and no secret lives in git.

---

## Phase F1 · Correctness of the competition engine (the real fixing phase, ~2–3 days)

These are the bugs that will produce *wrong published results*, which for a
competition platform is the worst failure mode.

| ID | Task | Closes | Size |
|---|---|---|---|
| **F1-1** | **Aggregate write-back.** In `trg_match_resolve`, for `is_two_legged` matches, set `new.home_score`/`new.away_score` to the leg aggregate. Make the summary score inputs read-only in the two-leg admin UI, and allow `status='played'` without manual scores when both legs are entered. | B1 | M |
| **F1-2** | **Show aggregates publicly.** `MatchCard` and `Bracket` display `Agg 3–2` plus per-leg scores and the pens line for two-legged ties. Requires `match_legs` in the public select. | B1 | M |
| **F1-3** | **Retract advancement.** In `trg_match_advance`, when a match's winner becomes `null` or changes, clear the previously-advanced team from the target slot before writing the new one. Add a regression test for edit → undo → re-edit. | B2 | M |
| **F1-4** | Fix the TBD both-winners highlight in `Bracket`. | B3 | S |
| **F1-5** | **Validate player stats server-side**: player's team ∈ {home, away}, `competition_id` = match's competition, match status = `played`. Consider a DB trigger so the rule holds regardless of caller. | B5 | M |
| **F1-6** | **Enforce VPL double round-robin server-side** — derive `doubleRound` from the competition code, ignore the form field. | B13 | S |
| **F1-7** | **Fail closed** in `updateCompetitionConfig` and `createStage` when the competition lookup returns null; **merge** rather than replace `config`. | B10, B11 | S |
| **F1-8** | **Block manual match creation for VCL group stages** in `createMatch`, and verify `stage_id` belongs to `competition_id`. | B14 | S |
| **F1-9** | Remove the duplicate generate button on VCL group stages. | B15 | S |
| **F1-10** | Gameweek integrity: unique `number` (DB constraint + friendly error), `deadline >= start_date` validation. | B16 | S |
| **F1-11** | Guard participant removal when the team already has matches/group memberships in that competition. | B17 | M |

**Phase gate:** run the manual matrix in
`docs/implementation-handoffs/schedule-generation-and-gameweek-rules.md` §12 end
to end (VPL even/odd, VCL Swiss + Groups, VCC/VSS brackets incl. a two-legged tie
that is entered, corrected and undone) and confirm every table and bracket is right.

---

## Phase F2 · Close the promised features (~2–3 days)

| ID | Task | Closes | Size |
|---|---|---|---|
| **F2-1** | **Supabase Storage uploads**: create the bucket + policies (admin all; manager own-team logo), an upload control used by team/player/manager/news forms, type + size limits, and store only the URL. This is the single largest missing feature. | A2 | L |
| **F2-2** | **Decide and act on kickoff dates** (see Q1). If keeping: add a date-time picker on the match page, order fixtures/results by `scheduled_at`, show the kickoff on cards, add `?from=&to=` filters. If dropping: delete `scheduled_at` and update `docs/03`, `docs/05`, `docs/08`. | B4 | M–L |
| **F2-3** | **Tie-breaker configuration**: read `competitions.tie_breakers` in `recompute_stage_standings` and build the ordering dynamically; add an admin editor (drag/reorder of points · GD · GF · H2H). Or, if you prefer the fixed order, remove the column and the promise from `docs/01`/`docs/03`. | B6 | L |
| **F2-4** | **Unify `MATCH_SELECT`** in `public-queries.ts`, use it on the competition hub, `/fixtures`, `/results`, `/teams/[slug]`, and delete the `any` casts so the compiler protects the shape. | B8 | M |
| **F2-5** | **BYE presentation**: `MatchCard` renders a proper BYE row; exclude byes from "fixtures" counts. | B9 | S |
| **F2-6** | Rename or remove the "Apps" column; if real appearances are wanted, that is a scope decision (Q4). | B7 | S |
| **F2-7** | Either wire `two_legged_ko` (default new knockout matches from it) or remove it from the config form. | B12 | S |
| **F2-8** | Add `/admin/matches` — a filterable list (competition · stage · round · gameweek · status) linking to match detail, as `docs/06` specifies. | Gap §3 | M |
| **F2-9** | Champion: let an admin set `champion_team_id` when a competition is completed, and show the champion highlight on the homepage hero (`docs/06` §3). | Gap §1 | M |
| **F2-10** | Stats: add the team filter; consider a "min. N matches" toggle. | Gap §1 | S |
| **F2-11** | Markdown rendering for news bodies (or switch the doc to plain text). | Gap §1 | S |
| **F2-12** | Make the rules page content-managed (a `rules` row/table or a news-like editor), or record in the docs that it ships in code. | Gap §1 | M |
| **F2-13** | Finish the "Gameweek" terminology pass (`/admin/matches/[id]` selector, public nav label). | E1 | S |

---

## Phase F3 · Quality gates the blueprint requires (~2–3 days)

| ID | Task | Closes | Size |
|---|---|---|---|
| **F3-1** | Add **Vitest** and unit-test the pure logic first: extract `roundRobin` from `fixtures-actions.ts` into `src/lib/round-robin.ts` and test round count, one-match-per-team-per-round, home/away balance, mirrored second half, and BYE placement for odd counts. | `docs/11` §2 | M |
| **F3-2** | Standings + aggregate tests against a local Postgres: points/GD/GF, head-to-head, two-leg aggregate, away-goals on/off, penalties. These are the "silent and costly" cases `docs/11` §1 calls out. | `docs/11` §2 | L |
| **F3-3** | Complete the RLS matrix in pgTAP: anon row and admin row (the manager row already exists). | `docs/11` §3 | M |
| **F3-4** | **CI**: GitHub Actions running install → `tsc --noEmit` → `eslint` → tests → `next build` on every PR, blocking merge. | `docs/09` §5 | M |
| **F3-5** | **Dev seed script** per `docs/13` §2 (8 teams, rosters, a generated VPL with results, a two-leg knockout, goals/assists, 2 gameweeks, news) with fixed IDs so tests and demos are deterministic. | `docs/13` §2 | L |
| **F3-6** | E2E smoke (Playwright) for the 3 highest-value flows: generate VPL → enter results → standings correct; build a bracket → results → winner advances; manager edits branding and cannot reach another team. | `docs/11` §2 | L |

---

## Phase F4 · Performance, SEO and launch (~1–2 days)

| ID | Task | Closes | Size |
|---|---|---|---|
| **F4-1** | Decide the caching model (see Q3) and implement it: either accept fully-dynamic and document the decision, or introduce cached public reads + tag-based revalidation from every admin mutation. | P1 | M–L |
| **F4-2** | Flatten the standings N+1: one query per stage joined to teams, and a single windowed form-guide query instead of a full match scan per table. | P2 | M |
| **F4-3** | Re-export the six brand logos at display size (WebP/AVIF). ~11 MB → well under 1 MB. | P3 | S |
| **F4-4** | Pagination/limits on `/results`, `/fixtures`, `/admin/players`. | P4 | M |
| **F4-5** | Replace the five raw `<img>` tags with `next/image` (now that F0-5 allows remote hosts) and reserve dimensions. | P5 | S |
| **F4-6** | Per-page OpenGraph metadata (competition, team, player, news); add player/manager URLs to `sitemap.ts`. | `docs/10` §2 | M |
| **F4-7** | Rate limiting on login and mutating actions. | S3 | M |
| **F4-8** | Error tracking (Sentry or equivalent) + an uptime check on the production URL. | S4 | S |
| **F4-9** | Accessibility pass: keyboard-only run of the primary flows, contrast audit of `--fg-muted`/`--fg-subtle` (the open item in `docs/08` §10), 360px mobile check. | `docs/10` §3–4 | M |
| **F4-10** | Lighthouse on the five key pages; fix what falls below 90. | `docs/10` §1 | M |

---

## Phase F5 · Documentation truth-up (do it as you go, not at the end)

| ID | Task |
|---|---|
| **DOC-1** | Rewrite `docs/07-roadmap.md` against reality: mark export/reset done, media upload not done, testing not done; replace M5 with the F0–F4 phases above. |
| **DOC-2** | Update `docs/03-database-design.md`: add `matches.next_slot`, the `swiss` stage type, and the actual `week_status` values; note that `standings` is rebuilt (delete+insert) per stage. |
| **DOC-3** | Update `docs/09-environment-devops.md` to the real env-var names (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`). |
| **DOC-4** | Update `docs/06-ui-ux-structure.md` for the real routes (single `/dashboard`; add `/admin/matches` once F2-8 lands). |
| **DOC-5** | Add a line to `docs/05-api-design.md` stating the logical API is implemented as server actions, and that `week_status` stays `open` in the DB while the UI says "Active". |
| **DOC-6** | Record the audit outcome in `docs/00-overview.md` and link this folder. |

---

## Suggested sequencing

```
Week 1   F0 (half day) → F1 (engine correctness)         ← highest value per hour
Week 2   F2-1 uploads · F2-2 dates decision · F2-4 · F2-5 · F2-8
Week 3   F3 tests + CI + seed (buy insurance before launch changes anything)
Week 4   F4 perf/SEO/a11y → deploy → smoke test          ← launch
DOC-*    continuously, in the same PR as the change it describes
```

**If you only have three days**, do F0 entirely, then F1-1, F1-2, F1-3, F1-5,
F0-5/A1, and F3-1. That removes every way the platform can publish a *wrong
result* and every way it can crash on a real logo — which is the difference
between "demo" and "trustworthy".
