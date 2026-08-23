# 14 · Build Execution Plan

> **This is the working document. I follow it strictly and keep it updated.**
> Product decisions live in [06-decisions-and-revised-plan.md](./06-decisions-and-revised-plan.md)
> (D1–D50); specs in [07](./07-spec-multi-season-archive.md),
> [08](./08-spec-rulebook-cms.md), [11](./11-spec-admin-permissions.md).
> This file is *how* and *in what order*, plus the progress log.

---

## 0 · Rules of engagement

### 0.1 Verification policy (per your instruction — no browser babysitting)

| Level | When | What |
|---|---|---|
| **Self-review of the diff** | after every task | I re-read what I changed against the spec before moving on. This is the discipline that replaces clicking. |
| `tsc --noEmit` + `eslint` | after every task group | ~15s, catches the majority of real breakage |
| `next build` | at the end of every phase | catches build-time and RSC boundary errors |
| **Scripted smoke** (`scripts/smoke.mjs`) | end of every phase after P3 | headless `fetch` over every route: asserts 200 + expected markers + no error-boundary text. Seconds, no browser. |
| **Scripted permission check** (`scripts/rls-check.mjs`) | after P1 apply, after P5 permissions | hits the real database as anon / manager / admin / limited-admin and asserts what each can and cannot do. This is the one thing I will not skip — silent authorization bugs are unrecoverable. |
| **Your eyes** | 3 checkpoints only | (1) after P3, site renders with seed data; (2) after the rulebook editor; (3) pre-launch |

**What I will do instead of browsing:** at the end of each phase I list anything I
could not verify statically, so you know exactly where to look. I never claim
something works when I only know it compiles.

### 0.2 Conventions

- **Branch: none — everything on `main`** (your call). Small, conventional commits
  per task group so each step stays reviewable and revertable with
  `git revert <sha>`. **Nothing is pushed** without you asking.
- **Migrations:** authored as SQL files, applied with a Node script over
  `SUPABASE_DB_URL` (adds `pg` as a devDependency). Non-interactive, no Docker, no
  CLI login needed.
- **Schema is squashed.** The database is new and empty, so `0001`–`0008` are
  replaced by a fresh baseline. The old files stay in git history.
- **Secrets:** only ever read from `.env.local`. Never printed, never committed,
  never echoed into a tool result.
- **Next 16:** before using any Next API I have not already used here (`use cache`,
  `cacheTag`, `after`, route handlers, `proxy`), I read the guide in
  `node_modules/next/dist/docs/` first — per `AGENTS.md`, this version has breaking
  changes.
- **Deviations:** if reality contradicts this plan, I record it in §9 with the
  reason and the new approach — I do not silently improvise.

### 0.3 Defaults I am proceeding with (say the word to change any)

| Item | Default |
|---|---|
| Branch | none — direct to `main`, small commits |
| Migration mechanism | Node + `pg` over `SUPABASE_DB_URL` |
| Old migrations | squashed into one baseline set |
| First season seeded | **Season 09**, status `active` |
| Owner account | `admin@vfa.com`, password from `ADMIN_PASSWORD` |
| Dev seed data | 8 teams · ~40 players · a played VPL · a knockout with a two-legged tie · 3 Gameweeks · news · a rulebook |

---

## 1 · Phase P0 · Foundations *(no credentials needed)*

| ID | Task | Done when |
|---|---|---|
| P0.1 | Commit the audit pack (`docs/audit/`) so `main` starts clean | `git status` clean |
| P0.2 | `.env.example` with all keys (no values); add `!.env.example` to `.gitignore` | a fresh clone can follow the README |
| P0.3 | `scripts/seed-admin.mjs` reads `ADMIN_EMAIL`/`ADMIN_PASSWORD` from env, exits if absent; hardcoded pair deleted | no credential in git |
| P0.4 | `next.config.ts`: `images.remotePatterns` for `*.supabase.co` storage | remote crest cannot crash a page |
| P0.5 | Re-encode the six brand PNGs to WebP at display size (sharp if available, else record as a manual TODO) | `public/logos` well under 1 MB, or a logged TODO |
| P0.6 | Add `vitest` + `scripts/smoke.mjs` skeleton | `npm test` runs; smoke script callable |
| P0.7 | Add `pg` devDependency + `scripts/db-migrate.mjs` (applies `supabase/migrations/*.sql` in order, tracked in a `_migrations` table) | script runs and reports "0 pending" against an empty target |

**Phase gate:** `tsc`, `eslint`, `next build` green; commit.

---

## 2 · Phase P1 · Schema baseline *(authored without credentials, applied in P2)*

One coherent schema, written fresh, incorporating every decision D1–D50 and every
engine fix from [03-defects-and-risks.md](./03-defects-and-risks.md).

| ID | File | Contents |
|---|---|---|
| P1.1 | `0001_schema.sql` | enums + all tables. Changes vs. the old schema: **no `scheduled_at`** (D1); `players.team_id` nullable + `players.status` (D34); `status` on `teams`/`managers` (D30); `seasons` + `season_id` on `competitions` and `competition_weeks` (D12/D14); `competition_weeks.is_current` (D26); `roster_memberships` (D43); `season_team_snapshots`, `season_awards` (D39/D40); `standings_overrides` (D5/D19); `rule_nodes`, `rule_publications` (D8/D24); `admin_capabilities` + `profiles.is_owner`/`is_super_admin` (D31/D35); `audit_log` (D42); `player_match_stats.player_id` **on delete restrict** (D34) |
| P1.2 | `0002_engine.sql` | `trg_match_resolve` **with two-leg aggregate write-back** (B1); `trg_match_advance` **with retraction** (B2); leg-touch trigger; `recompute_stage_standings` with head-to-head **and** the manual override as the final tie-break (D19–D21), auto-discarding overrides whose teams are no longer level (D20) |
| P1.3 | `0003_rls.sql` | `has_capability()` (three tiers), every policy re-pointed at its capability, the `matches` column-split trigger, the manager branding column guard, the **closed-season write lock** (D18), and explicit `GRANT`s for `anon`/`authenticated` (defect A4) |
| P1.4 | `0004_views.sql` | `player_competition_stats`, `player_season_stats` (no career view — D29) |
| P1.5 | `0005_storage.sql` | buckets + policies for team logos, player/manager photos, news covers (D2/D33) |
| P1.6 | `0006_seed.sql` | Season 09 `active` + its four competitions in `draft` |
| P1.7 | Delete `0001`–`0008` old files; keep `supabase/tests/` | one baseline set on disk |

**Self-review checklist for this phase** (replaces "try it and see"):
every FK's delete behaviour is deliberate · every unique constraint considers NULLs
· every trigger's fire order is stated in a comment · no policy grants more than its
capability · the season lock fires before capability checks.

**Phase gate:** SQL reviewed line by line against the three specs; commit.

---

## 3 · Phase P2 · Apply, generate, seed *(needs `.env.local`)*

| ID | Task | Done when |
|---|---|---|
| P2.1 | Run `scripts/db-migrate.mjs` against the new project | all files applied, no errors |
| P2.2 | Regenerate `src/lib/database.types.ts` | types match the new schema |
| P2.3 | Seed the owner account from env | login works with `ADMIN_EMAIL` |
| P2.4 | `scripts/rls-check.mjs`: anon can read published data and write nothing; a manager can edit only their own branding; a limited admin can do only its capability | script passes |
| P2.5 | `scripts/seed-dev.mjs` — the dev dataset from §0.3 | one command fills a browsable site |
| P2.6 | `app/api/keep-alive/route.ts` + `vercel.json` cron (daily) | route returns ok; cron declared |

**Phase gate:** rls-check green (this is the gate that matters); commit.

---

## 4 · Phase P3 · Data-access layer + app on the new schema

The big mechanical phase: 39 files currently import a Supabase client directly.

| ID | Task |
|---|---|
| P3.1 | `src/server/db.ts` — one place a client is constructed: `publicClient()` (cookie-free → cacheable later) and `authedClient()` (cookies) |
| P3.2 | `src/server/auth.ts` — `getActor()`, `requireAdmin()`, `requireManager()`, `requireCapability(cap)` |
| P3.3 | `src/server/public/*.ts` — every public read as a named function; **one** `MATCH_SELECT` (B8); Gameweek-first ordering (D1/D28); unassigned **fixtures** hidden, played matches always shown (D36); season scoping with "active season" resolution |
| P3.4 | `src/server/admin/*.ts` — every admin read/write, each starting with `requireCapability`, each writing to `audit_log` |
| P3.5 | Rewrite public pages to call P3.3 only; delete every `any` cast |
| P3.6 | Rewrite admin pages/actions to call P3.4 only |
| P3.7 | Rewrite dashboard; split into `/dashboard`, `/dashboard/team`, `/dashboard/squad` (D7) with sub-nav |

**Phase gate:** `tsc` + `eslint` + `next build` + smoke script over all routes; commit.
**Checkpoint 1 for you:** the site renders with seed data.

---

## 5 · Phase P4 · Engine & UI correctness

Every remaining defect from [03](./03-defects-and-risks.md), now against the new schema.

| ID | Task | Closes |
|---|---|---|
| P4.1 | Two-leg UI: aggregate + per-leg scores + pens on `MatchCard` and `Bracket`; summary score inputs read-only for two-leg ties | B1 |
| P4.2 | Bracket: TBD ties no longer highlight both sides | B3 |
| P4.3 | BYE rows render as "Team — BYE, Round n" | B9 |
| P4.4 | Player goal/assist entry validated server-side (team ∈ match, competition matches, match played) | B5 |
| P4.5 | VPL double round-robin forced server-side; VCL group manual creation blocked; `stage_id` verified against `competition_id`; validation fails closed; `config` merged | B10, B11, B13, B14 |
| P4.6 | Duplicate "Generate fixtures" button removed; knockout `is_two_legged` defaults from competition config | B15, B12 |
| P4.7 | Gameweek: `is_current` toggle (D26), unique number per season, `deadline ≥ start_date` | B16, D26 |
| P4.8 | Participant removal guarded when the team has matches/groups | B17 |
| P4.9 | "Apps" column removed from both leaderboards | B7 |
| P4.10 | `/admin/matches` list page | gap |

**Phase gate:** build + smoke; commit.

---

## 6 · Phase P5 · Features

| ID | Task | Spec |
|---|---|---|
| P5.1 | **Admin permissions UI** — `/admin/admins`, presets, capability-aware nav and action visibility | [11](./11-spec-admin-permissions.md) |
| P5.2 | **Seasons admin** — `/admin/seasons`: create · activate · close (owner/super, multi-step + forced export) · owner-only reopen · export · delete; season indicator in the admin shell | [07 §3](./07-spec-multi-season-archive.md) |
| P5.3 | **Public archive** — `/seasons`, `/seasons/[slug]/…`, season switcher on standings/results/stats | [07 §4–5](./07-spec-multi-season-archive.md) |
| P5.4 | **Honours** — `/honours`, trophies on team and player profiles, awards written at close (joint winners, per-competition + combined) | [07 §2.5](./07-spec-multi-season-archive.md) |
| P5.5 | **Tie resolution** — still-level detection, admin ordering, auto-discard, no public marker | D19–D21 |
| P5.6 | **Shared editor** — markdown storage, bold/italic/link toolbar, internal-link picker, safe renderer (no raw HTML), live preview | [08 §4](./08-spec-rulebook-cms.md) |
| P5.7 | **Rulebook CMS** — tree model, numbering in `src/lib/rulebook.ts` (+ unit tests), server actions, admin tree UI with button-based structure ops, draft → preview → publish, public `/rules` with anchors and TOC | [08](./08-spec-rulebook-cms.md) |
| P5.8 | **Rulebook drag-and-drop** — `@dnd-kit` on top of the button ops. If it fights React 19, ship without and log it | [08 §5](./08-spec-rulebook-cms.md) |
| P5.9 | **Uploads** — replace every URL text field with a Storage upload control (type + size limits, manager scoped to own team) | D2/D33 |
| P5.10 | News on the shared editor; stats team + season filters | D25/D41 |

**Phase gate:** build + smoke + rls-check (permissions changed); commit.
**Checkpoint 2 for you:** the rulebook editor and the markdown editor — the two
things I genuinely cannot judge without hands on them.

---

## 7 · Phase P6 · Performance, SEO, accessibility

| ID | Task |
|---|---|
| P6.1 | Read the Next 16 caching docs, then `cacheComponents: true` + `use cache`/`cacheTag` on public reads, `updateTag` from every admin action |
| P6.2 | Flatten the standings N+1; single windowed form-guide query |
| P6.3 | Pagination/limits on results, fixtures, admin players |
| P6.4 | Replace the five raw `<img>` with `next/image` |
| P6.5 | Per-page OpenGraph; season/player/manager URLs in `sitemap.ts` |
| P6.6 | Rate limiting on login + mutations; error tracking hook |
| P6.7 | Accessibility sweep: focus states, table semantics, contrast of `--fg-subtle`, 360px overflow |

**Phase gate:** build + smoke; commit.

---

## 8 · Phase P7 · Tests, CI, documentation

| ID | Task |
|---|---|
| P7.1 | Unit tests: round-robin generator, rulebook numbering, tie-break helpers |
| P7.2 | DB behaviour tests via the script harness: standings, head-to-head, override, two-leg aggregate, away goals, penalties, advancement retraction, season lock |
| P7.3 | Permission matrix test (extends `rls-check.mjs` to all fourteen capabilities) |
| P7.4 | GitHub Actions: install → typecheck → lint → test → build |
| P7.5 | Rewrite `docs/00`–`docs/13` for D1–D50 (seasons, honours, permissions, Gameweek-only, env names, keep-alive cron, CSV runbook) |

**Phase gate:** CI green on the branch; final summary of anything unverified.

---

## 9 · Progress log

Updated as I go. Status: ⬜ not started · 🔄 in progress · ✅ done · ⚠️ done with a caveat.

| Phase | Status | Notes |
|---|---|---|
| P0 Foundations | ✅ | commit `ece3076`. tsc/eslint/build/tests green. |
| P1 Schema baseline | ✅ | commit `697ade2`. 6 migrations applied first try; engine-check 14/14. |
| P2 Apply + seed | ⚠️ | commits `4e508f7`, `4dfdd40`. Types, owner, rls-check 18/18, keep-alive cron done. **Dev seed data (P2.5) deferred into P3** — it needs the same shapes the server layer defines. |
| P3 DAL + app | ✅ | commit `bde78e4`. tsc/eslint/build clean; smoke 15/15, engine 14/14, rls 18/18. **11 public routes became static** — the cookie-free read layer made prerendering possible. |
| P4 Correctness | ✅ | Shipped across `94ee0fe`…`5c4a676` but never ticked here. Re-checked P4.1–P4.10 in the code on 2026-08-23: two-leg UI, bracket TBD, BYE rows, server-side player-stat validation (club must be in the match), format/stage guards, Gameweek `is_current`, participant-removal guard, no Apps column, `/admin/matches`. |
| P5 Features | ✅ | Permissions `edb2039` · season close `4cf0f28` · honours `1c4c344` · archive `8ef6441` · tie resolution `b41d367` · editor + rulebook `542a36d` · uploads `db535ef` · drag-and-drop. P5.8 landed last, on top of the buttons rather than instead of them: both now compute a target and hand it to one tested `planMove`, so a drag can do nothing the keyboard cannot. |
| P6 Perf/SEO | ✅ | Cache Components + tagged expiry `8ea10e1` · N+1, pagination, images, SEO, limits `4eb7a89` · accessibility `84227bb`. Caching verified against a **production** server, since dev invalidates every entry per request. |
| P7 Tests/CI/docs | ✅ | Permission matrix + scheduler tests `509155a`, which found the match column guard running only on UPDATE (migration 0010). CI in `.github/workflows/ci.yml`. docs/00–13 rewritten against the built system. |

### Deviations from this plan

- **`supabase/tests/` was deleted, not kept.** P1.7 said to keep the pgTAP
  ownership test. It needs Docker, nothing referenced it, and it was never run
  once the scripted harnesses existed — `rls-check` covers the same ground with
  26 assertions instead of 6, and `permission-matrix` covers all fourteen
  capabilities. Keeping a test nobody runs is worse than not having it, because
  it reads as coverage. `docs/implementation-handoffs/` went the same way: its
  conclusions became D1, D6, D26 and D32, so the brief was a second, staler
  copy of decisions that now live in one place.
- **P2.5 dev seed → one-off demo seed, then deleted.** Rather than keeping a
  re-runnable seed script, the demo data was created once and the script removed
  at your request, so it cannot fire again by accident. Recreating demo data
  later means writing a fresh script.
- **`week_status` enum was renamed `active`/`completed`** instead of keeping the
  database value `open` behind a presentation mapping (the old D8 compromise).
  The rebuild made it free, and it removes a lie between the UI and the data.
- **`competition_weeks` → `gameweeks`, `week_id` → `gameweek_id`.** Same reason:
  the schema now uses the word everyone actually says.

### Traps worth remembering

- **A heredoc collapses `\n` in generated code.** Writing a patch script through
  a shell heredoc turned `"\nStorage uploads"` into a real line break, producing
  an unterminated string — twice, hours apart. Worse, the same collapse made a
  *search* string silently fail to match, so a patch reported success and changed
  nothing. Use the file-writing tools for anything containing an escape.
- **Cache Components hides nothing in dev.** `use cache` entries are invalidated
  on every request while developing, so a probe there proves neither that the
  cache works nor that invalidation does. Build and start a production server to
  check it.

- **An UPDATE blocked by RLS returns no error** — it matches zero rows. Assert on
  the data, never on the absence of an error.
- **Signing the same user in twice in quick succession can invalidate the first
  session.** Supabase rotates refresh tokens, so running tiebreak-check
  immediately before smoke made every admin route in smoke redirect to /login —
  eight red rows with nothing wrong in the app. Re-run rather than debug.
- **A rolled-back transaction is invisible over HTTP.** engine-check works
  inside one, so anything that has to be *rendered* needs its own committed
  fixture (tiebreak-check) rather than an assertion bolted onto engine-check.
- **PostgREST bulk insert does not fill defaults per row.** Given an array whose
  objects have different keys, it builds one statement from the union of columns
  and puts NULL — not the column default — where a key is missing. Every row in a
  bulk insert must carry the same keys. This silently swallowed two matches in the
  demo seed until the insert was error-checked.

### Things I could not verify statically

**P0** — nothing functional. Two cosmetic items worth a glance whenever you next
open the site: the WebP logos (re-encoded and padded to square, so competition
crests should now look *better*, not worse), and `VFA_banner.webp`, which no code
references at all — it may simply be unused.

**P1/P2** — the engine and the permission boundary are verified by script against
the live database (14/14 and 18/18), which is stronger than a visual check. Two
things a script cannot judge:
- **Storage upload limits** (2 MB, images only) are declared on the bucket but no
  file has been uploaded through them yet — that gets exercised in P5.9.
- **The keep-alive cron** only runs once deployed to Vercel; locally the route
  returns `{ ok: true }` but the schedule itself is untested until deploy.

**P3** — the whole app runs on the new schema and every route answers 200, but
these are the things a script cannot judge, in the order I would look at them:

1. **Nothing has been seen in a browser yet.** Layout, spacing and the dark theme
   are unchanged from a build that looked right, but the new components —
   `MatchList` (Gameweek grouping), the BYE row, the two-leg aggregate line, the
   three-page dashboard nav — have only ever been type-checked and fetched.
2. **The site is empty.** Every page currently renders its empty state, which is
   why the smoke test is a weak signal for layout. The dev seed (next task) is
   what makes a real visual check possible.
3. **Admin flows were exercised through SQL and PostgREST, not the forms.** The
   engine and permissions are proven; the *forms* that drive them are not.
4. `/rules` is still the hardcoded page — the CMS is P5.
