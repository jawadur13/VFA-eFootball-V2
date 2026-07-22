# VFA Platform — Project Blueprint (Overview)

> Planning documentation for the **Virtual Football Association (VFA)** website.
> Status: **planning complete, pre-implementation.** No application code written yet.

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

Source of competition rules: [`../tournament-format.md`](../tournament-format.md).

## Locked Decisions (single source of truth)
| Topic | Decision |
|---|---|
| Team model | 1 team = 1 human **Manager** + roster of **in-game players** (players are data, not users). |
| Manager relationship | One manager owns exactly one team. |
| Manager accounts | **Admin-provisioned only** — no public signup. |
| Stats scope | **Match results only** (no player-level stats). |
| Seasons | **Single active season**; data resets when a season ends (no multi-season/archive). |
| Match model | Score + extra time + penalties + **two-legged (aggregate) ties**. |
| Competitions | Four fixed: VPL, VCL, VCC, VSS (see requirements). |
| Automation | Auto **round-robin** (VPL + VCL groups). Swiss + all knockouts **admin-authored**. |
| Participants | Admin manually selects competition participants. |
| Stack | Next.js + TypeScript, Supabase (Postgres/Auth/Storage/RLS), Tailwind + shadcn/ui, Vercel. |
| Delivery | Lean MVP first; transfers = Phase 2. |

## The Four Competitions (summary)
- **VPL** — Premier League, double round-robin, auto-generated rounds.
- **VCL** — Champions League, admin chooses Swiss+KO or Groups+KO (groups auto-generate fixtures; knockout is manual).
- **VCC** — Crown Cup, fully admin-controlled single-elimination bracket.
- **VSS** — Super Shield, admin-controlled knockout curtain-raiser.

## Open Questions (carried forward)
- Do teams/players persist across a season reset, or get re-selected each season? (Assumed: persist.)
- Away-goals default for two-legged ties? (Configurable.)
- Any lightweight champion/trophy record wanted despite no multi-season? (Currently out of scope.)
- Transfer system requirements (Phase 2) — to be defined.

## Next Step
Review these documents. Once approved, implementation begins at **M0 — Foundation & Setup** in the roadmap.
