# VFA Platform — Data Seeding & Content Plan

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.
> Defines what data goes in — for development, for testing, and for real launch.

## 1. Two Kinds of Data
| Kind | Purpose | Where |
|---|---|---|
| **Seed / demo data** | Dev + automated tests; deterministic and disposable. | Seed script (not a migration). |
| **Real launch data** | Actual VFA teams, players, competitions entered by the admin. | Entered via admin UI (M1–M2). |

Seed data must **never** be run against production.

## 2. Seed Data Set (dev + tests)
A small, deterministic fixture reused by integration and E2E tests (see [11-testing-strategy.md](./11-testing-strategy.md)):
- 1 admin account; 2–3 manager accounts.
- ~8 teams, each with a small roster of players.
- One configured **VPL** with a generated double round-robin and a few entered results (to exercise standings + tie-breakers).
- One small **knockout** bracket (VCC or VSS) with two-leg ties (to exercise aggregate/away-goals).
- A few player goals/assists (to exercise per-competition + combined leaderboards).
- 1–2 competition weeks with deadlines and assigned matches.
- A couple of news articles.

Fixed IDs/slugs so tests can assert against known values.

## 3. Real Launch Content (entered by admin, not seeded)
Decide the source and entry method for each before M2 launch:
| Content | Source | Entry method |
|---|---|---|
| Teams (name, crest, colors) | VFA records | Admin UI (M1); logos to Storage. |
| Players / rosters | VFA records | Admin UI (M1). |
| Managers | VFA records | Admin creates accounts, links to teams (M1). |
| Competition config (format, participants, tie-breakers) | Admin decision | Admin UI (M2). |
| VPL fixtures | Auto-generated round-robin | Generator (M2). |
| VCL / VCC / VSS brackets & Swiss | Admin-authored | Admin UI (M2). |
| Weekly deadlines | Admin decision | Admin UI (M2). |
| News / rules pages | VFA | Admin UI (M2–M3). |

## 4. Bulk vs. Manual Entry (decision needed)
- **MVP recommendation:** **manual entry via admin UI.** Simpler, no import tooling to build, and volumes are modest (tens of teams, hundreds of players).
- Add a **CSV/bulk import** later **only if** the roster volume makes manual entry painful. Not in MVP scope unless the admin says so.
- ➤ **Open question for the user:** how many teams/players at launch, and do you already have them in a spreadsheet? If yes and large, a one-time import may be worth it.

## 5. Media Assets
- Team crests, player photos, news covers → Supabase Storage (public-read published, admin/own-team write).
- Enforce type/size limits (see [12-security-privacy.md](./12-security-privacy.md) §4).
- Provide crest/photo fallbacks (design system §6/§8) so missing media never breaks layout.

## 6. Season Reset & Export Interaction
- On season reset, competition data (fixtures, results, standings, weekly deadlines, player stats) is cleared; **teams/players/managers persist** and rosters are editable at the new season's start.
- **Export before reset** produces the backup file (see architecture §8, security §6).
- Seed script can re-populate a fresh dev season quickly after a reset for testing.

## 7. Acceptance
- Seed script produces a fully browsable dev environment (public + admin + manager flows) in one command.
- Test suites run against the seed set deterministically.
- Launch-content entry paths all exist in the admin UI by end of M2.
