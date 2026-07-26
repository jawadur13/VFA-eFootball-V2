# VFA Platform

The official website for the **Virtual Football Association (VFA)** — a competitive
eFootball organization running professionally managed leagues, cups, and tournaments.

The platform serves three audiences:

- **Public visitors** — browse competitions, fixtures, results, standings, brackets,
  team/player/manager profiles, stats leaderboards, and news.
- **Team managers** — an admin-provisioned dashboard to manage their own team's
  branding (bio, socials, logo) and view their squad.
- **Admins** — full control over teams, players, managers, the four competitions,
  match results, player goals/assists, weekly deadlines, and news.

Standings and leaderboards are **derived in the database** (Postgres triggers,
functions, and views), never hand-edited — admins only enter raw scores and
goals/assists.

## Tech stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS v4** (CSS-first `@theme`, no config file) + **shadcn/ui** (new-york)
- **Supabase** — Postgres, Auth, Storage, and Row-Level Security
- Fonts: **Sora** (display) + **Inter** (body)
- Deploy target: **Vercel** + production Supabase

> Note: Next.js 16 renames `middleware` → `proxy`. The root `src/proxy.ts` handles
> session refresh and role-based route guards.

## The four competitions

| Code | Name | Format |
|---|---|---|
| **VPL** | VFA Premier League | Double round-robin (auto-generated) |
| **VCL** | VFA Champions League | Swiss/Groups + knockout |
| **VCC** | VFA Crown Cup | Single-elimination bracket |
| **VSS** | VFA Super Shield | Knockout |

## Getting started

### 1. Install

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env.local` and fill in your Supabase project values:

```bash
cp .env.example .env.local
```

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-safe publishable key (RLS-guarded) |
| `NEXT_PUBLIC_SITE_URL` | Site origin (e.g. `http://localhost:3000`) |
| `SUPABASE_SECRET_KEY` | **Server only** — admin key that bypasses RLS. Never expose to the client. |
| `SUPABASE_DB_URL` | Direct DB connection string for migrations/CI |

### 3. Apply database migrations

Migrations live in `supabase/migrations/` and are applied via the Supabase CLI:

```bash
npx supabase db push --include-all
```

Regenerate the typed client after schema changes:

```bash
npx supabase gen types typescript --linked > src/lib/database.types.ts
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Project structure

```
src/
  app/
    (auth)/          Login flow
    (public)/        Public site (homepage, competitions, fixtures, results,
                     standings, teams, players, managers, stats, rules, news)
    admin/           Admin console (teams, players, managers, competitions,
                     matches, weeks, stats, news)
    dashboard/       Manager dashboard (branding + read-only squad)
  proxy.ts           Session refresh + role guards (Next.js 16 "proxy")
  components/
    public/          Shared public UI (crest, match card, standings table, …)
    ui/              shadcn/ui primitives
  lib/               Auth helpers, shared queries, database types, utils
  utils/supabase/    Server / browser / admin Supabase clients
supabase/
  migrations/        Versioned SQL migrations
  tests/             pgTAP tests (RLS ownership, …)
docs/                Project blueprint (00–13) — see docs/00-overview.md
```

## Testing

RLS ownership is verified with a pgTAP test that proves a manager can edit only
their own team. It runs against a local Supabase Postgres stack (requires Docker):

```bash
npx supabase start
npx supabase test db
```

See [docs/11-testing-strategy.md](./docs/11-testing-strategy.md) for the full plan.

## Documentation

The complete project blueprint lives in [`docs/`](./docs/00-overview.md) — requirements,
roles/permissions, database design, architecture, UI/UX, roadmap, design system,
DevOps, testing, security, and content plans.
