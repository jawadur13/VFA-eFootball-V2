# VFA Platform — Environment & DevOps

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.
> This is the M0 scaffold: everything that must exist before feature code.

## 1. Environments
| Environment | Web | Database/Auth/Storage | Purpose |
|---|---|---|---|
| **Local dev** | Next.js dev server | Supabase local (CLI) **or** a dedicated dev project | Day-to-day development, seeded sample data. |
| **Production** | Vercel | Production Supabase project | Live site. |

- **Two Supabase projects** (dev + prod) is the recommended minimum so migrations and seed data never touch live data. A single project with care is acceptable for a solo build but riskier.
- No shared secrets between environments.

## 2. Environment Variables
Managed via `.env.local` (dev, git-ignored) and Vercel project settings (prod).

| Variable | Scope | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client | Public. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client | Public; RLS-guarded reads only. |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Never exposed to the browser; used only in server actions/route handlers where required. |
| `SUPABASE_DB_URL` | tooling | For migrations/CI. |
| `NEXT_PUBLIC_SITE_URL` | client | Canonical URL for SEO/metadata. |

- Provide a committed **`.env.example`** listing every key (no values).
- Rotate keys if ever leaked; service role key never appears in client bundles.

## 3. Source Control & Branching
- Git from day one. Single `main` branch that always deploys to production.
- Short-lived feature branches → PR → merge to `main`.
- Conventional-ish commit messages (`feat:`, `fix:`, `chore:`, `docs:`).
- `.gitignore`: `node_modules`, `.env*` (except `.env.example`), `.next`, build output, local Supabase volumes.

## 4. Database Migrations
- **Every schema change is a versioned migration file** (Supabase CLI / SQL).
- Migrations are the source of truth for schema — no manual edits in the dashboard on prod.
- Order: write migration → apply to dev → verify → commit → apply to prod on deploy.
- Includes RLS policies and the standings recompute function/trigger.
- Seed script kept separate from migrations (see [13-data-seeding-content.md](./13-data-seeding-content.md)).

## 5. CI (pre-merge checks)
Run on every PR (GitHub Actions or equivalent):
1. `install` (clean, locked deps).
2. **Typecheck** (`tsc --noEmit`).
3. **Lint** (ESLint) + **format check** (Prettier).
4. **Tests** (unit + RLS/integration — see [11-testing-strategy.md](./11-testing-strategy.md)).
5. Build (`next build`) to catch build-time errors.

Merges to `main` are blocked if any check fails.

## 6. CD (deployment)
- **Vercel** auto-deploys `main` (production) and gives preview deploys per PR.
- Preview deploys point at the **dev** Supabase project, never prod.
- Production migrations applied as part of the release step (manual gate or CI job) **before** the new code goes live.
- Rollback: Vercel instant rollback for code; DB rollbacks handled via forward-fix migrations (avoid destructive down-migrations on prod).

## 7. Tooling Baseline
- Node LTS (pin version via `.nvmrc` / `engines`).
- Package manager pinned (npm/pnpm — pick one, commit the lockfile).
- ESLint + Prettier + TypeScript strict mode.
- Supabase CLI for local stack + migrations.

## 8. Monitoring & Ops (lightweight for MVP)
- Vercel Analytics + runtime logs for the web app.
- Supabase dashboard for DB/auth/storage health and logs.
- Error tracking (e.g. Sentry) optional in MVP, recommended before launch (M5).
- Uptime check on the production URL.

## 9. Backups
- Supabase provides managed DB backups (verify retention on the chosen plan).
- Application-level **season export** (admin action) is a separate, product feature — see [04-architecture.md](./04-architecture.md) §8 and roadmap M5.

## 10. M0 Definition of Done
- Repo initialized; CI green on an empty scaffold.
- Dev + prod Supabase projects created; env vars set in both places.
- Initial migration (schema + RLS + standings fn) applies cleanly to dev.
- App boots locally and on a Vercel preview; admin can log in.
