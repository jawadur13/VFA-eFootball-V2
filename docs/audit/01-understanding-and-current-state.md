# 1 · Project Understanding & Current State

> Part of the [audit pack](./README.md). Read this before touching code.

---

## Part A — What the project is supposed to do

### A.1 The product in one sentence

A single Next.js + Supabase web platform for the **Virtual Football Association**,
an eFootball organisation that runs four fixed competitions per season, serving
three audiences from one codebase: anonymous **visitors** (read everything),
**team managers** (one private dashboard, branding edits only), and **admins**
(full control over every piece of competition data).

### A.2 The domain model the docs lock in

| Concept | Rule (from `docs/01`, `docs/00` "Locked Decisions") |
|---|---|
| Team | Exactly one human manager + a roster of in-game players. |
| Manager | Real human, **admin-provisioned account**, owns exactly one team. |
| Player | An in-game footballer — **data, never a user**, never logs in. |
| Season | **One live season only.** No archive. Reset clears competition data; teams/players/managers persist. |
| Match | Score + extra time + penalties + optional **two-legged aggregate tie** (away-goals rule configurable). |
| Gameweek | Competition-agnostic weekly bucket (start date + deadline) that any competition's matches can be assigned to. |
| Stats | **Only goals and assists.** Derived leaderboards: top scorers, top assisters, goal involvement — per competition *and* combined. |
| Standings | **Always derived** from played matches. Never hand-edited. |

### A.3 The four competitions and what the system must automate

| Code | Competition | Format | System responsibility |
|---|---|---|---|
| **VPL** | Premier League | Double round-robin | **Auto-generate rounds** — balanced home/away, one match per club per round, BYE on odd counts. |
| **VCL** | Champions League | Admin picks Swiss+KO **or** Groups+KO | Groups: **auto-generate** group fixtures. Swiss: admin authors every matchup. Knockout: admin authors the bracket. |
| **VCC** | Crown Cup | Single-elimination | **No generation.** Admin builds the whole bracket; system records results and advances winners. |
| **VSS** | Super Shield | Knockout curtain-raiser | Same as VCC. |

> The rule the whole engine hangs on: **only two generators exist** —
> round-robin (VPL) and group round-robin (VCL groups). Everything else is
> admin-authored and the system's job is to *record, compute and display*.

### A.4 Non-negotiables stated in the blueprint

1. **RLS is the authoritative permission boundary** — app-layer guards are convenience only (`docs/02` §3, `docs/12` §2).
2. **Public pages server-rendered and cached (SSR/ISR)** for SEO, LCP < 2.5s, Lighthouse ≥ 90 (`docs/10` §1–2).
3. **Standings and leaderboards derived, never hand-edited** (`docs/10` §5).
4. **Season export must succeed and be verified before a destructive reset** (`docs/10` §5).
5. **Every schema change is a versioned migration**; CI runs typecheck + lint + tests + build on every PR (`docs/09` §4–5).
6. **Tested hardest:** round-robin generator, standings incl. head-to-head, aggregate/away-goals resolution, leaderboard aggregation, and the full RLS matrix (`docs/11`).

### A.5 The two implementation handoffs (the most recent intent)

`docs/implementation-handoffs/schedule-generation-and-gameweek-rules.md` is the
newest and most specific statement of intent — 12 tasks tightening the "flexible
competition engine" into exact VFA rules (format/stage-type enforcement,
generation restrictions, BYE visibility, one-match-per-team-per-round, Gameweek
active/completed, Gameweek display with competition + round context, "Gameweek"
terminology).

`response-schedule-generation-and-gameweek-rules.md` claims **all 12 completed**.
Audit finding: **10 of 12 are genuinely done; 2 are UI-only and bypassable
server-side** — see [02-gap-analysis.md](./02-gap-analysis.md) §5.

---

## Part B — How the project is actually built today

### B.1 Stack as-built

| Layer | As-built | Matches plan? |
|---|---|---|
| Framework | Next.js **16.2.11** App Router, React 19.2.4, TS strict | ✅ |
| Proxy/middleware | `src/proxy.ts` → `updateSession()` (Next 16 renamed `middleware` → `proxy`) | ✅ correctly adapted |
| UI | Tailwind v4 CSS-first `@theme` + shadcn/ui (new-york), lucide, sonner | ✅ |
| Data | Supabase Postgres + Auth + RLS | ✅ |
| Storage | **Not used at all** | ❌ planned, absent |
| Keys | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SECRET_KEY` (new Supabase key naming) | ⚠️ docs still say `ANON_KEY` / `SERVICE_ROLE_KEY` |
| Hosting | Vercel target; **not yet deployed** | ⬜ pending |

### B.2 Database as-built (8 migrations, 920 lines)

```
0001_schema.sql            9 enums + 16 tables, matching docs/03 almost exactly
0002_rls.sql               RLS on all 16 tables + is_admin()/current_manager_id()
                           helpers + manager column guard trigger on teams
0003_standings.sql         recompute_stage_standings() + match trigger
0004_competition_engine.sql  home/away nullable (TBD slots), next_slot column,
                           trg_match_resolve (winner: score → aggregate →
                           away goals → penalties), trg_match_advance (bracket),
                           leg-touch trigger, standings recompute WITH head-to-head,
                           player_competition_stats + player_overall_stats views
0005_seed_competitions.sql the 4 fixed competitions (idempotent)
0006_season_reset.sql      reset_season() security-definer RPC, admin-gated
0007_fix_team_column_guard.sql  service_role bypass for the column guard
0008_swiss_stage_type.sql  adds 'swiss' to stage_type enum
```

**What is genuinely good here:** the engine is real. Winner resolution, aggregate
resolution, away-goals, penalties, bracket advancement, standings recompute and
head-to-head are all in Postgres triggers/functions — exactly the "derived, never
hand-edited" architecture the docs demand. `src/lib/database.types.ts` is current
(includes `swiss`, `next_slot`, both views, `reset_season`).

**What is missing at the DB layer:** no `GRANT` statements (see
[03 §R1](./03-defects-and-risks.md)), no uniqueness on `rounds(stage_id, number)`
or `competition_weeks(number)`, no constraint tying `player_match_stats.team_id`
to the match's two teams, and `competitions.tie_breakers` is stored but never read.

### B.3 Application structure as-built

```
src/app/
  (auth)/login            login form + login/logout server actions
  (public)/               15 routes: /, news, news/[slug], competitions,
                          competitions/[slug], fixtures, schedule, results,
                          standings, teams, teams/[slug], players/[id],
                          managers/[id], stats, rules  (+ error/loading/not-found)
  admin/                  overview, teams, players, managers, competitions,
                          competitions/[slug] (config · participants · stages ·
                          fixtures), matches/[id], weeks, stats, news, season
  dashboard/              manager: branding form + read-only squad (single page)
  sitemap.ts robots.ts
src/lib/                  auth guards, competitions meta, public-queries, types
src/utils/supabase/       server / client / admin (secret-key) clients
src/components/           public/ (crest, match-card, standings-table, bracket,
                          form-guide, competition-badge, nav) + ui/ (15 shadcn)
```

Every mutation is a **server action** that calls `requireAdmin()`/`requireManager()`
first, then goes through the **RLS-scoped** client — the admin (secret-key) client
is used in only two places: manager account provisioning (`admin/managers/actions.ts`,
which needs `auth.admin`) and fixture generation's bulk delete/insert
(`fixtures-actions.ts`). That is a defensible split.

### B.4 Rendering & caching as-built — *the most consequential deviation*

Every page that touches Supabase calls `createClient()` → `cookies()`, which makes
the route **dynamic**. The build output confirms it:

```
28 of 31 routes are ƒ (Dynamic — server-rendered on demand)
static: /rules, /robots.txt, /_not-found
```

So there is **no ISR, no `use cache`, no `revalidate`, no cache tags** anywhere.
Every public page hits Postgres on every request. It works and it is always fresh,
but it is not what `docs/10` §1 specifies, and the standings page alone issues one
query per competition, one per stage, one per group, plus a full played-match scan
per table for the form guide.

### B.5 What is genuinely complete and good

- **RLS model** — public read / admin write on every table, manager scoped to their
  own team's row *and* columns (trigger-enforced), news drafts hidden, plus a real
  pgTAP ownership test (`supabase/tests/rls_manager_ownership_test.sql`, 6 assertions).
- **Competition engine** — generation, manual authoring, bracket wiring, result
  entry, two-leg entry, player goals/assists, standings with head-to-head.
- **Gameweeks** — create/edit/delete, per-match and per-round assignment,
  competition + round context in both admin and public views, "Gameweek" wording.
- **Season export + reset** — JSON download generated on demand (never stored),
  typed confirmation phrase, FK-safe single-transaction RPC. *(Filed as "M5 remaining"
  in the roadmap; it is done.)*
- **Design system** — `globals.css` implements `docs/08` §3 tokens faithfully
  (dark navy, competition accents, tabular numerals, Sora + Inter).
- **UX plumbing** — error/loading/not-found boundaries for public, admin and
  dashboard; empty states on every list; mobile nav; toast feedback on every action.

### B.6 Where the docs and reality disagree about status

`docs/07-roadmap.md` says **M0–M4 ✅, M5 ⬜**. Reality:

| Roadmap claim | Reality |
|---|---|
| M1 ✅ incl. "Media upload (logos/photos) to Storage" | ❌ **No upload code exists.** Logos/photos are plain URL text inputs. |
| M2 ✅ incl. "configure tie-breakers" | ❌ No tie-breaker UI; `tie_breakers` column ignored by the recompute function. |
| M3 ✅ "SSR/ISR + metadata for SEO" | ⚠️ SSR yes, ISR no; per-page OG tags no. |
| M5 ⬜ "Season export/reset" | ✅ **Already built.** |
| Cross-cutting "Testing: unit + RLS + E2E" | ⚠️ Only the RLS ownership test exists; no unit tests, no E2E, no CI. |

**Action:** the roadmap must be rewritten as part of the fixing phase, or it will
keep mis-directing work. See [04-fix-plan.md](./04-fix-plan.md) task `DOC-1`.
