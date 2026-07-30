# VFA Platform — System Architecture

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.

## 1. Technology Stack

| Layer | Choice | Rationale |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | One codebase; SSR/ISR for SEO-heavy public pages; server actions for protected writes. |
| UI | **Tailwind CSS + shadcn/ui** | Fast, consistent, accessible components. |
| Database | **PostgreSQL (Supabase)** | Relational competition data, strong constraints, SQL for standings computation. |
| Auth | **Supabase Auth (JWT)** | Email/password, admin-provisioned; role in `profiles`. |
| Authorization | **Postgres Row-Level Security** | Authoritative permission boundary at the data layer. |
| Storage | **Supabase Storage** | Team logos, player/manager photos, news covers. |
| Hosting | **Vercel** (web) + Supabase (backend) | Managed, scalable, minimal ops. |

## 2. High-Level Architecture

```
                       ┌─────────────────────────────┐
                       │           Browser            │
                       │  Public pages · Dashboards   │
                       └──────────────┬──────────────┘
                                      │ HTTPS
                       ┌──────────────▼──────────────┐
                       │        Next.js (Vercel)      │
                       │  ┌────────────┬────────────┐ │
                       │  │  Public    │  Auth-gated │ │
                       │  │  (SSR/ISR) │  dashboards │ │
                       │  └────────────┴────────────┘ │
                       │  Server actions / route      │
                       │  handlers (role checks)      │
                       └──────────────┬──────────────┘
                                      │ Supabase client (JWT)
          ┌───────────────────────────▼───────────────────────────┐
          │                        Supabase                        │
          │  Auth (JWT)   Postgres + RLS   Storage   Auto REST      │
          │        standings fn / triggers + player stat queries   │
          └────────────────────────────────────────────────────────┘
```

## 3. Data Flow Patterns

### Public read (SEO)
Public pages render on the server (SSR or ISR-cached). They read published data
directly via the Supabase client using the anon key, constrained by
"public read" RLS policies. Cached and revalidated for speed and indexability.

### Authenticated write (admin/manager)
Mutations go through **Next.js server actions / route handlers** that:
1. Verify the session JWT and role.
2. Call Supabase with the user's token.
3. RLS re-validates ownership/role at the database — the final gate.

### Standings recompute
A Postgres function/trigger recalculates the affected stage/group standings when
a match result is saved, so tables are always consistent and derived — never
hand-edited.

### Player stats aggregation
After a played match is saved, admins can enter player goals and assists for
that match. Competition leaderboards (top scorers, top assisters, goal
involvement) are aggregated from `player_match_stats`. The stats layer supports
both **per-competition** aggregation and one **combined all-competitions**
leaderboard with filters.

## 4. Module Boundaries (web app)
- `public/` — homepage, news, competitions, fixtures, results, standings, brackets, profiles, stats, rules.
- `dashboard/` — manager area (own team, squad view, bio/branding edit).
- `admin/` — competition management, teams/players/managers, fixtures/brackets, results entry, player stat entry, news, season export/reset.
- `lib/` — Supabase clients (server/browser), auth helpers, standings logic, player-stat aggregation, fixture-generation logic, types.

## 5. Fixture-Generation Logic (server-side)
Only two generators required:
- **Round-robin** (VPL, double): circle method; balanced home/away; BYE handling for odd counts; second half mirrors first with venues swapped.
- **Group round-robin** (VCL Option 2): apply the same generator per group. Group stages may be generated as single **or** double round-robin (admin choice; single is the default).

Swiss league matchups and all knockout brackets are **admin-authored** — stored, displayed, and progressed via `winner_team_id` / `next_match_id`, no generation needed. Swiss is a distinct `stage_type = 'swiss'`: it computes standings like a league table but never auto-generates fixtures (matches and rounds are created manually on the Fixtures tab).

## 6. Security Notes
- Anon (public) key only ever exposes RLS-guarded public reads.
- Admin/manager actions require a valid session; RLS enforces scope regardless of client.
- Secrets/service keys live only in server environment, never shipped to the browser.
- Storage buckets: public-read for published media; writes restricted to admins (and managers for own-team logo).
- **Static brand assets** (VFA logo + the 4 tournament logos) live in the repo at `/public/logos/`, not Storage. Dynamic media (team logos, player/manager photos, news covers) go to Supabase Storage with only the URL stored in the DB. See [08-design-system.md](./08-design-system.md) §8.

## 7. Environments
- **Local dev** — Supabase local or a dev project; seeded sample data.
- **Production** — Vercel + production Supabase project.
- Schema changes managed via migration files (see roadmap M0).

## 8. Backup Export
Before or during season reset, the app should offer an admin-only export action
that downloads the ending season's data set (for example as JSON, CSV bundle, or
zipped export). This export should include competitions, structure, matches,
standings, weekly deadlines, and player goal/assist stats.
