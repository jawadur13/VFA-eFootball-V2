# VFA Platform — Development Roadmap

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.

## Delivery Philosophy
Lean MVP first: public site + admin data control + basic manager dashboard.
Advanced features (transfers) deferred to Phase 2. Build in dependency order:
foundation → admin data → competition engine → public site → manager dashboard → polish.

---

## Phase 1 — MVP

> **Progress:** ✅ M0 · ✅ M1 · ✅ M2 · ✅ M3 · ✅ M4 · ⬜ M5 (remaining).

### M0 · Foundation & Setup ✅
**Goal:** Runnable skeleton with auth and schema.
- Initialize Next.js + TypeScript + Tailwind + shadcn/ui.
- Create Supabase project; author schema migrations (all tables from database doc).
- Configure Supabase Auth; seed one admin account.
- Implement `profiles` + role plumbing; base RLS policies.
- **Acceptance:** app boots; admin can log in; schema deployed; RLS blocks cross-role access.

### M1 · Admin Core (data entities) ✅
**Goal:** Admin can manage the base entities.
- CRUD: teams, players (rosters), managers.
- Create manager accounts and link to teams.
- Media upload (logos/photos) to Storage.
- **Acceptance:** admin creates a team, adds players, creates a manager account linked to it.

### M2 · Competition Engine ✅
**Goal:** Competitions run end to end.
- Configure the four competitions (format, participants, tie-breakers).
- Stages/groups creation; **round-robin auto-generation** (VPL + VCL groups).
- Manual match creation (Swiss + knockout); bracket wiring (`next_match_id`).
- Match result entry incl. ET, penalties, **two-legged legs**.
- Player goal/assist entry per match; derived leaderboards for top scorers, top assisters, and goal involvement, both per competition and combined across all competitions with filters.
- **Standings recompute** function/trigger; knockout advancement.
- **Weekly Deadline Management:** competition weeks (start date + deadline), assign/reassign matches across competitions, mark weeks completed.
- **Acceptance:** admin runs a full VPL (generate → enter results → correct standings) and a knockout (build bracket → results → winner advances); player goals/assists produce correct leaderboards; matches can be grouped into a week with a deadline.

### M3 · Public Site ✅
**Goal:** Everything browsable, SEO-ready.
- Homepage, news list/article, competitions overview + hubs.
- Fixtures, results, standings, group tables, knockout brackets.
- **Weekly schedule** page (competition weeks + deadlines + statuses).
- Team/player/manager profiles; stats page with per-competition and combined filtered leaderboards for top scorers, top assisters, and goal involvement; rules page.
- SSR/ISR + metadata for SEO.
- **Acceptance:** an anonymous visitor can reach all public info; pages render server-side.

### M4 · Manager Dashboard ✅
**Goal:** Managers manage their branding.
- Login flow; own-team dashboard.
- Edit bio/socials/logo (column-scoped RLS); read-only squad view.
- **Acceptance:** a manager logs in, edits branding, cannot access another team (verified by RLS test).

### M5 · Polish & Launch ⬜ (next)
**Goal:** Production-ready.
- Responsive pass, empty/loading/error states, accessibility.
- Season export/download action + reset confirmation.
- SEO/perf audit; deploy to Vercel + production Supabase.
- **Acceptance:** full smoke test of public + admin + manager flows in production.

---

## Phase 2 — Post-MVP (requirements TBD)
- **Transfer system** (manager-facing; rules to be defined).
- Optional: lightweight trophy/champion record.
- Automatic cross-competition qualification (if multi-season is ever added).

---

## Cross-Cutting Tracks (throughout)
- **Testing:** unit tests for round-robin generator & standings; RLS policy tests; key E2E flows.
- **Migrations:** every schema change as a versioned migration.
- **Seed data:** sample teams/players for dev + demos.

## Risk Notes
- **Standings correctness** (tie-breakers incl. head-to-head) — highest-value area to test.
- **Two-legged aggregate resolution** (away-goals/penalties config) — validate rules early.
- **RLS ownership** for managers — must be verified, not assumed.
