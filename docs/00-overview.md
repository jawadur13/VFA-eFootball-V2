# VFA Platform — Project Blueprint (Overview)

> Planning documentation for the **Virtual Football Association (VFA)** website.
> Status: **Phase 1 MVP in progress** — M0–M4 complete (foundation, admin core,
> competition engine, public site, manager dashboard). **M5 (Polish & Launch)** remains.

## What VFA Is
A competitive eFootball organization that runs professionally managed
tournaments, leagues, and community events. This website is its central
platform, serving public visitors, team managers, and administrators.

## Document Index
1. [01-requirements.md](./01-requirements.md) — product requirements, scope, user stories, the four competitions.
2. [02-roles-permissions.md](./02-roles-permissions.md) — roles, permission matrix, RLS strategy.
3. [03-database-design.md](./03-database-design.md) — full schema, tables, relationships, standings logic.
4. [04-architecture.md](./04-architecture.md) — stack, system design, data flow, security.
5. [05-api-design.md](./05-api-design.md) — endpoints, contracts, auth boundaries.
6. [06-ui-ux-structure.md](./06-ui-ux-structure.md) — sitemap, navigation, page layouts.
7. [07-roadmap.md](./07-roadmap.md) — milestones, phases, acceptance criteria.
8. [08-design-system.md](./08-design-system.md) — visual language, tokens, components.
9. [09-environment-devops.md](./09-environment-devops.md) — environments, env vars, migrations, CI/CD.
10. [10-non-functional-requirements.md](./10-non-functional-requirements.md) — performance, SEO, a11y, reliability targets.
11. [11-testing-strategy.md](./11-testing-strategy.md) — test layers, RLS matrix, key flows.
12. [12-security-privacy.md](./12-security-privacy.md) — auth, secrets, PII, pre-launch checklist.
13. [13-data-seeding-content.md](./13-data-seeding-content.md) — seed data, real content plan, media.

Source of competition rules: [references/tournaments/](./references/tournaments/00-index.md) (one file per competition) and [references/weekly-deadline-management.md](./references/weekly-deadline-management.md).

## Locked Decisions (single source of truth)
| Topic | Decision |
|---|---|
| Team model | 1 team = 1 human **Manager** + roster of **in-game players** (players are data, not users). |
| Manager relationship | One manager owns exactly one team. |
| Manager accounts | **Admin-provisioned only** — no public signup. |
| Stats scope | Match results **plus player-level goals and assists**. Top scorers, top assisters, and goal involvement are calculated from them. Stats are available **per competition** and as one **combined all-competitions leaderboard** with filters. They reset with the competition/season data. |
| Seasons | **Single active season**; competition data resets when a season ends (no multi-season/archive). Teams/players/managers **persist** and rosters are editable at each new season's start. |
| Match model | Score + extra time + penalties + **two-legged (aggregate) ties** (away-goals rule **configurable**). |
| Competitions | Four fixed: VPL, VCL, VCC, VSS (see requirements). |
| Automation | Auto **round-robin** (VPL + VCL groups). Swiss + all knockouts **admin-authored**. |
| Weekly deadlines | Unified **competition weeks** with deadlines; admin assigns matches from any competition to a week. |
| Backup/export | Before or during season reset, admin can **download/export the ending season's data** as a backup. |
| Trophies | **No** trophy/champion record in the platform for now (kept externally; added later). |
| Participants | Admin manually selects competition participants. |
| Stack | Next.js + TypeScript, Supabase (Postgres/Auth/Storage/RLS), Tailwind + shadcn/ui, Vercel. |
| Delivery | Lean MVP first; transfers = Phase 2. |

## The Four Competitions (summary)
- **VPL** — Premier League, double round-robin, auto-generated rounds.
- **VCL** — Champions League, admin chooses Swiss+KO or Groups+KO (groups auto-generate fixtures; knockout is manual).
- **VCC** — Crown Cup, fully admin-controlled single-elimination bracket.
- **VSS** — Super Shield, admin-controlled knockout curtain-raiser.

## Resolved Decisions
- ✅ Teams/players **persist** across a season reset; can be added/edited/deleted at a new season's start.
- ✅ Away-goals rule for two-legged ties is **configurable**.
- ✅ Player-level stats are limited to **goals + assists**, with derived leaderboards for top scorers, top assisters, and goal involvement, available both **per competition** and **combined across all competitions**.
- ✅ Before reset, admin can **export/download** the ending season's data as a backup.
- ✅ **No** champion/trophy record in the platform for now (kept externally).

## Open Questions (carried forward)
- Transfer system requirements (Phase 2) — to be defined.
- Final fonts (licensing) — *Resolved.* Using **Sora** (display) and **Inter** (body), both SIL OFL free licenses. Brand palette is locked (see [08-design-system.md](./08-design-system.md) §3, dark-navy single theme).
- Launch data volume + bulk-import need — *Resolved.* Season 1: ~12 teams, ~350 players, 2–3 admins; **manual entry** (no bulk import). See [13-data-seeding-content.md](./13-data-seeding-content.md) §4.

## Next Step
M0–M4 are implemented. The remaining Phase 1 work is **M5 — Polish & Launch**
in the roadmap: season export/reset, responsive/a11y/empty-state pass, SEO/perf
audit, and deploy to Vercel + production Supabase.
