# VFA Platform

The official website for the **Virtual Football Alliance (VFA)** — a competitive
eFootball organization running professionally managed leagues, cups and tournaments.

The platform serves three audiences:

- **Public visitors** — competitions, fixtures, results, standings, brackets,
  club / player / manager profiles, stats leaderboards, honours, the season
  archive, the rulebook and news.
- **Team managers** — an admin-provisioned dashboard for their own club's
  branding (bio, socials, crest) and a read-only squad list.
- **Admins** — clubs, players, managers, the four competitions, fixtures and
  results, goals and assists, Gameweeks, standings tie-breaks, news, and the
  season lifecycle.

Two principles run through the whole thing:

- **Standings and leaderboards are derived in the database** — Postgres
  triggers, functions and views. Admins enter raw scores and goals/assists;
  nothing about a table is hand-edited.
- **Permissions are enforced by Row-Level Security, not by hidden buttons.** The
  app hides what an admin cannot use, but the database is what actually refuses.

## Tech stack

- **Next.js 16** (App Router, Turbopack, Cache Components) + **React 19** + **TypeScript** (strict)
- **Tailwind CSS v4** (CSS-first `@theme`, no config file) + **shadcn/ui** (new-york)
- **Supabase** — Postgres 17, Auth, Storage, Row-Level Security
- Fonts: **Sora** (display) + **Inter** (body)
- Deploy target: **Vercel** + hosted Supabase

> Next.js 16 renames `middleware` → `proxy`. The root `src/proxy.ts` handles
> session refresh and role-based route guards.

## The four competitions

| Code    | Name                 | Format                     |
| ------- | -------------------- | -------------------------- |
| **VPL** | VFA Premier League   | Double round-robin         |
| **VCL** | VFA Champions League | Swiss / groups + knockout  |
| **VCC** | VFA Crown Cup        | Single-elimination bracket |
| **VSS** | VFA Super Shield     | Knockout                   |

All four exist in every season; a season may simply run fewer of them.

## Seasons

Seasons are **kept, not reset**. Clubs, players and managers carry across; only
competition data belongs to a season. The live season sits on the short
canonical paths (`/standings`, `/fixtures`, `/competitions/vfa-premier-league`),
so a link shared today still works next season, and closed seasons get their own
permanent addresses under `/seasons/<slug>`.

Closing a season writes its honours and squad snapshots and then **locks it in
the database** — results, standings, brackets and Gameweeks stop accepting
writes. Only the owner can reopen one.

## Getting started

### 1. Install

Node 22.18 or newer in the 22 line (`.nvmrc` pins 22.18; `engines` says `22.x` so
Vercel stays on 22 rather than jumping to 24): the scripts import TypeScript
modules from `src/` directly and rely on Node's built-in type stripping, which
needs 22.18 or later.

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

| Variable                               | Where       | Purpose                                                                                                                                                                     |
| -------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | public      | Supabase project URL                                                                                                                                                        |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public      | Browser-safe key, only ever exposes RLS-guarded reads                                                                                                                       |
| `NEXT_PUBLIC_SITE_URL`                 | public      | Canonical origin, used for metadata, sitemap and robots. Falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then to `http://localhost:3000`                                     |
| `SUPABASE_SECRET_KEY`                  | server only | Bypasses RLS. Never expose to the browser                                                                                                                                   |
| `SUPABASE_DB_URL`                      | server only | Direct Postgres connection string, used by the migration runner                                                                                                             |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD`       | scripts     | The owner account, seeded once and used by the verification scripts                                                                                                         |
| `ADMIN_NAME`                           | scripts     | Optional. Display name for the seeded owner. Defaults to `VFA Admin`                                                                                                        |
| `CRON_SECRET`                          | server only | Shared secret for the keep-alive route that stops the free tier pausing                                                                                                     |
| `ERROR_WEBHOOK_URL`                    | server only | Optional. Server-side failures are POSTed here as JSON as well as logged                                                                                                    |
| `GEMINI_API_KEYS`                      | server only | The assistant's model keys, comma-separated. Unset, the assistant says it is unavailable                                                                                    |
| `GEMINI_MODEL`                         | server only | Optional. Primary model. Defaults to `gemini-3.1-flash-lite`                                                                                                                |
| `GEMINI_FALLBACK_MODELS`               | server only | Optional. Comma-separated models tried after the primary fails. Defaults to `gemini-3.5-flash-lite,gemini-3.6-flash`                                                        |
| `CHAT_DAILY_CAP`                       | server only | Optional. Questions the assistant answers per league day, from everybody together. Defaults to `2000`                                                                       |
| `CHAT_HISTORY_SECRET`                  | server only | Signs the assistant's past answers so a visitor cannot forge them. Any long random string, the same on every instance. Falls back to one derived from `SUPABASE_SECRET_KEY` |
| `CHAT_IP_SALT`                         | server only | Optional. Salt for the hashed visitor address in `chat_messages.ip_hash`. Falls back to one derived from `SUPABASE_SECRET_KEY`                                              |
| `CHAT_DIGEST_TOKEN_BUDGET`             | server only | Optional. Token budget for the league digest sent to the model. Defaults to `200000`; over it, the oldest seasons lose their match rows first                               |

Optional, for the verification scripts: `SMOKE_BASE_URL` (defaults to
`http://localhost:3000`) and `SMOKE_MANAGER_EMAIL` / `SMOKE_MANAGER_PASSWORD` to
include the manager dashboard in the smoke run.

"Public" variables are inlined into the browser bundle; everything else is read
on the server only. `.env.example` lists the same variables.

### 3. Apply database migrations

Migrations live in `supabase/migrations/` and are applied by a small runner that
talks to Postgres directly — **no Docker and no Supabase CLI login required**.
Each file runs in its own transaction and is recorded in `schema_migrations`, so
re-running only applies what is new.

```bash
npm run db:migrate      # apply pending migrations (against the live project: add -- --apply --production)
npm run db:status       # list applied / pending, change nothing
```

Regenerate the typed client after a schema change:

```bash
npm run db:types
```

### 4. Seed the owner account

```bash
npm run seed:admin
```

### 5. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

Scripts that write refuse to run against the production project unless you pass
both `--apply` and `--production` (`assertSafeTarget()` in `scripts/lib/env.mjs`).
`scripts/clear-demo.mjs` is a dry run unless `--apply` is given. Scripts with a
`--dry` / `--dry-run` / `--status` mode can read production without the flags.

| Command                            | Description                                                  |
| ---------------------------------- | ------------------------------------------------------------ |
| `npm run dev`                      | Start the dev server                                         |
| `npm run build`                    | Production build                                             |
| `npm start`                        | Serve the production build                                   |
| `npm run lint`                     | ESLint                                                       |
| `npm run typecheck`                | `tsc --noEmit`                                               |
| `npm test`                         | Vitest unit tests                                            |
| `npm run test:coverage`            | Vitest with a v8 coverage summary for `src/lib` and `src/server` |
| `npm run db:migrate` / `db:status` | Apply / list migrations                                      |
| `npm run db:types`                 | Regenerate `src/lib/database.types.ts`                       |
| `npm run db:engine-check`          | Standings, tie-breaks, aggregates, bracket advancement       |
| `npm run db:rls-check`             | The permission boundary, as real users                       |
| `npm run smoke`                    | Fetch every route and assert it rendered                     |
| `npm run db:season-close-check`    | Season close, the read-only lock, and reopen                 |
| `npm run db:tiebreak-check`        | A real tie, offered and resolved on screen                   |
| `npm run db:rulebook-check`        | A draft edit stays invisible until it is published           |
| `npm run db:permission-matrix`     | Every capability, one admin at a time                        |
| `npm run ui:contrast`              | Every colour pair on screen, against WCAG 2.2                |
| `npm run ui:responsive`            | Every page scanned for what would push it wider than a phone |
| `npm run ui:filters`               | Every search and filter, proved against real rows            |
| `npm run ui:og`                    | What a link to the site looks like pasted into a chat        |

### Security headers

`next.config.ts` sends `X-Frame-Options: DENY`, `nosniff`, a Referrer-Policy and
a Permissions-Policy on every route. The Content-Security-Policy goes out as
**`Content-Security-Policy-Report-Only`** until it has been checked in a
browser: load the public pages, `/admin` and `/dashboard` with the console
open, fix every violation it logs, then switch `CSP_HEADER` in
`src/lib/security-headers.ts` to `Content-Security-Policy` to enforce it.

## Verification

Most of what can go wrong here is invisible to a type-checker: a trigger that
ranks a table wrongly, an RLS policy that is a shade too generous, an admin page
that renders for the owner and explodes for everyone else. So the project leans
on scripted checks that run against the real project rather than on clicking
through the UI.

| Harness                       | What it proves                                                                                                                                                                                                                                                                          |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine-check.mjs`            | Standings, head-to-head, manual override and its auto-discard, two-legged aggregates, away goals, bracket advancement **and retraction**. Runs in one rolled-back transaction and leaves nothing behind.                                                                                |
| `rls-check.mjs`               | The boundary as anon / a manager / a limited admin / the owner, through PostgREST with real JWTs — plus that a results-only admin is _refused politely_ and never shown a section they cannot open.                                                                                     |
| `smoke.mjs`                   | Every route fetched and asserted, signed out **and** signed in as the owner and a manager. Anonymous requests never reach admin pages, so that second pass is the only thing that executes them.                                                                                        |
| `season-close-check.mjs`      | The close sequence in the order the action writes it: everything lands before the lock, nothing after it, and the honours page reads the archive back.                                                                                                                                  |
| `tiebreak-check.mjs`          | Commits a genuine tie and renders the admin screen, which `engine-check` cannot do from inside a transaction.                                                                                                                                                                           |
| `rulebook-check.mjs`          | That an admin can restructure the rules mid-season and nobody sees it until they publish.                                                                                                                                                                                               |
| `permission-matrix-check.mjs` | One admin per capability, eleven times over — what each can do **and** what they cannot. It found a real hole the day it was written.                                                                                                                                                   |
| `contrast-check.mjs`          | 63 colour pairs against WCAG 2.2 — text 4.5:1, control boundaries 3:1. Needs no server. Thirteen failed the first time it ran, including the default button's own label.                                                                                                                |
| `filter-check.mjs`            | Every list's search, against real rows: a real term narrows it, a nonsense term empties it, and a hand-edited `?sort=` is refused. A filter that is silently ignored returns the full list, which looks exactly like a filter that matched everything — this is what separates the two. |
| `responsive-check.mjs`        | Reads the rendered HTML of every page for what would push it past 360px. It cannot lay a page out, so it reports candidates and a human reads each one — which is how the player page's three stat tiles were found overflowing on the word "Involvement".                              |

Run them with the dev server up:

```bash
npm run dev                     # one terminal
npm run db:engine-check         # another
npm run db:rls-check
npm run smoke
npm run db:season-close-check
npm run db:tiebreak-check
npm run db:rulebook-check
npm run db:permission-matrix
npm run ui:contrast             # this one needs no server
npm run ui:responsive
```

Two things worth knowing about running them:

- They point at `http://localhost:3000` unless `SMOKE_BASE_URL` says
  otherwise, and each **identifies the app before it trusts it** — if another
  project is on that port, the run fails loudly instead of passing on
  somebody else's HTML.
- Anything a run could not cover is named under the pass rate. Missing seed
  data fails the run; missing optional credentials only warn. "37/37 passed"
  once meant six routes had quietly gone untested — the lookups behind them
  were dropping their errors and reading a failed query as an empty table.

Vitest covers the pure logic: rulebook numbering, the markdown grammar, the
round-robin scheduler, and invariants over the cache wiring.

CI runs typecheck, lint and the unit tests on every push and pull request; the
build and the database checks run where the project secrets exist.

## Design

Dark navy, single theme. The system is written down in
[docs/08-design-system.md](./docs/08-design-system.md), and rendered by the
site's own CSS at `/design-preview` in development — a written design system
goes stale the moment a token moves, so the page is built from the same tokens
the app is.

Two rules carry most of it:

- **Depth is the surface ramp, never a border as well.** A card is visible
  because it is lighter than the page. Before the redesign the steps separated
  by 1.11, so every card needed an outline to be seen, and every screen read as
  a stack of equal boxes.
- **Headings are chosen from roles, not sizes.** `text-display`,
  `text-title`, `text-subtitle` — plus `text-score`, `text-stat` and
  `text-rank`, which is why a scoreline stops being the same size as the club
  name beside it.

Why it is shaped this way, and what the build found that the plan did not:
[docs/design.md](./docs/design.md).

## Project structure

```
src/
  app/
    (auth)/           Login flow
    (public)/         Public site — homepage, competitions, fixtures, schedule,
                      results, standings, teams, players, managers, stats,
                      honours, seasons (archive), rules, news
    admin/            Admin console — teams, players, managers, competitions,
                      matches, gameweeks, stats, standings (tie-breaks), news,
                      seasons, admins
    dashboard/        Manager dashboard — branding + read-only squad
    api/keep-alive/   Cron ping that stops the free tier pausing
  proxy.ts            Session refresh + role guards (Next.js 16 "proxy")
  server/
    db.ts             publicClient (cookie-free, cacheable) / authed / service
    auth.ts           Actor, capabilities, requireX guards
    audit.ts          Append-only record of who changed what
    public/           Read layer for the public site
    admin/            Season close, tie-breaks, shared action helpers
  components/
    public/           Public UI, incl. season/ views shared by live and archive
    admin/            Admin-only UI
    ui/               shadcn/ui primitives
  lib/                Competition metadata, database types, utils
supabase/
  migrations/         0001 schema · 0002 engine · 0003 RLS · 0004 views ·
                      0005 storage · 0006 seed · 0007 drop rating ·
                      0008 level teams · 0009 rulebook · 0010 match writes
scripts/              Migration runner, type generator, verification harnesses
docs/                 Original blueprint (00–13) + docs/audit (the rebuild)
```

## Permissions

Three tiers, and fourteen capabilities in between:

- **Owner** — holds everything, including reopening a closed season. Exactly one.
- **Super admin** — holds everything except reopening a closed season.
- **Admin** — holds only what has been granted on `/admin/admins`.

`season.close`, `season.reopen` and `admins.manage` are reserved and can never be
handed out as ordinary grants. Every capability is checked twice: in the app, so
the UI never offers a control that will refuse, and in Postgres via
`has_capability()`, which is what actually decides.

## Documentation

- **[`docs/next.md`](./docs/next.md) — what is still open.** Start here. Every
  item has a box to answer in.
- [`docs/audit/`](./docs/audit/README.md) — the decision record: the
  audit, the decisions (D1–D50), the specs for multi-season/archive, the
  rulebook CMS and admin permissions, and
  [the build execution plan](./docs/audit/14-build-execution-plan.md) with its
  progress log.
- [`docs/00`–`docs/13`](./docs/00-overview.md) — what exists: requirements,
  permissions, schema, architecture, routes, design tokens, environment, testing,
  security and content. Rewritten against the built system. `docs/audit/` is the
  decision record; these are the description; `supabase/migrations/` wins over
  both.
- Closed records, kept for their reasoning: [`design.md`](./docs/design.md),
  [`archive-import.md`](./docs/archive-import.md),
  [`short-names.md`](./docs/short-names.md),
  [`player-of-the-week.md`](./docs/player-of-the-week.md),
  [`player-identity.md`](./docs/player-identity.md),
  [`season-08-clubs.md`](./docs/season-08-clubs.md).

## Status

Everything planned is built: the schema, engine and permission boundary; the
public site, manager dashboard and admin console; seasons with close, lock and
owner-only reopen; honours and the archive; standings tie resolution; the shared
markdown editor and the rulebook CMS; image uploads; caching, SEO and an
accessibility pass; and the test and CI phase.

The rulebook tree reorders by drag **and** by button. Both compute a target and
hand it to one tested planner, so a drag can do nothing the keyboard cannot —
and the buttons stay, because they are how this works on a phone.

The interface has since been redesigned end to end — surfaces, type, the
public site and the admin console — without a migration or a change to what any
page does. What that cost and what it turned up is in
[docs/design.md](./docs/design.md).

Since the rebuild finished: Seasons 01–07 imported from the old database (603
matches), the archive that reads them — club histories, `/records`,
head-to-head, `/seasons` as its front door — share cards for every kind of
page, `/matchday`, chosen club short names, and three awards an admin gives:
man of the match, player of the week, player of the tournament.

Since then, Season 8 stopped being a table of results: 847 goals and assists
with names on them, a man of the match in 151 matches, `/players` and
`/managers` as directories, a crest on all twenty-nine clubs, a manager on
twenty-eight of them with the history of who ran what in which season, and
fifty-four news articles covering all eight seasons — every figure in them read
from the database as at the date the piece carries.

The site is live at <https://vfa-efootball.pro.bd/>. What is still
open is [docs/next.md](./docs/next.md); how the rebuild itself went is
[§9 of the build execution plan](./docs/audit/14-build-execution-plan.md).
