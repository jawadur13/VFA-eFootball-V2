# VFA Platform — Testing Strategy

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.
> Decide *what* is tested and *how* before M0 scaffolding, so tests grow with the code.

## 1. Principles
- **Test the risky, derived logic hardest** — standings, aggregate/knockout resolution, and RLS. These are where bugs are silent and costly.
- Not chasing 100% coverage. Prioritize correctness of the competition engine and the permission boundary.
- Every non-trivial rule or bug fix gets a test.

## 2. Test Layers

### Unit tests (fast, pure logic)
- **Round-robin generator:** correct number of rounds, each pair plays twice (double), balanced home/away, correct BYE handling for odd team counts, second half mirrors first with venues swapped.
- **Standings computation:** points, GF/GA/GD, and **tie-breakers including head-to-head** across constructed scenarios.
- **Aggregate/two-leg resolution:** aggregate winner, **configurable away-goals** on/off, extra time, penalties.
- **Leaderboard aggregation:** per-competition totals and the **combined all-competitions** totals with filters; correct goal-involvement math.

### Integration tests (DB + RLS) — **critical**
Run against a real Postgres (Supabase local) with policies applied.
- **Public/anon:** can read published data; cannot read/write protected data.
- **Manager:** can edit **own team** branding only; **cannot** touch another team (ownership enforced by RLS, not app code).
- **Admin:** full access where intended.
- **Derived tables** (standings, leaderboards) not directly writable by non-admins.
- Standings **recompute trigger/function** produces correct rows after a saved result.

### End-to-end tests (key flows only)
Playwright (or similar) on the main journeys:
1. Admin: create team → add players → create manager account linked to team.
2. Admin: generate a VPL round-robin → enter results → standings correct.
3. Admin: build a knockout bracket → enter results → winner advances via `next_match_id`.
4. Admin: enter player goals/assists → leaderboards (per-competition + combined) correct.
5. Admin: assign matches to a competition week + deadline → public weekly schedule reflects it.
6. Manager: log in → edit branding → **blocked** from another team.
7. Anonymous visitor: reach all public info; pages server-rendered.
8. Admin: **export season data → verify → reset** clears competition data.

## 3. RLS Test Matrix (must-pass gate)
| Actor | Own team | Other team | Derived data (standings/stats) | Admin entities |
|---|---|---|---|---|
| Anon | read published | read published | read | ✗ |
| Manager | edit branding | ✗ | read | ✗ |
| Admin | full | full | full | full |

RLS tests are **required to pass** before merge (CI gate).

> **Implemented:** the manager-ownership row of this matrix is covered by a
> pgTAP test at `supabase/tests/rls_manager_ownership_test.sql` (impersonates a
> manager via JWT claims; asserts own-team edit succeeds, foreign-team edit is
> blocked by RLS, the branding column guard fires, and admin-only writes are
> denied). Run it with `npx supabase test db` against a local stack (Docker).

## 4. What We Do *Not* Test Heavily (MVP)
- Pixel-perfect visual regression (manual review + design system suffices for now).
- Exhaustive UI unit tests for presentational components.
- Load/stress testing (scale is modest — see NFR §7).

## 5. Tooling
- **Unit:** Vitest (or Jest).
- **Integration:** Vitest + Supabase local, seeded fixtures, per-role JWTs.
- **E2E:** Playwright against a preview/dev deploy.
- Runs in CI on every PR (see [09-environment-devops.md](./09-environment-devops.md) §5).

## 6. Test Data
- Deterministic seed set (see [13-data-seeding-content.md](./13-data-seeding-content.md)) reused by integration/E2E so results are reproducible.

## 7. Acceptance
- Round-robin, standings, aggregate, and leaderboard unit suites green.
- Full RLS matrix green.
- The 8 E2E flows pass on a preview deploy before M5 launch.
