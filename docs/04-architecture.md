# 04 · Architecture

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.

## 1 · Stack

- **Next.js 16** (App Router, Turbopack, Cache Components) + **React 19** + **TypeScript** strict
- **Tailwind CSS v4** — CSS-first `@theme`, no config file — with **shadcn/ui** (new-york)
- **Supabase** — Postgres 17, Auth, Storage, Row-Level Security
- **Vercel** for hosting, hosted Supabase for data

> Next.js 16 renames `middleware` → `proxy`. The root `src/proxy.ts` refreshes
> the session and applies role guards.

## 2 · Layout

```
src/
  app/
    (auth)/            Login. Reads nothing about the request, so it is static.
    (public)/          The site everyone sees
    admin/             The admin console
    dashboard/         The manager dashboard
    api/keep-alive/    Cron ping that stops the free tier pausing
  proxy.ts             Session refresh + role guards
  server/
    db.ts              The only place a database client is constructed
    auth.ts            Actor, capabilities, requireX guards
    audit.ts           Who changed what
    cache.ts           Cache tags, and which tables invalidate which
    rate-limit.ts      Fixed-window limiter
    observability.ts   One reportError() seam
    public/            The cached read layer for the public site
    admin/             Season close, tie-breaks, rulebook, shared helpers
  components/
    public/            Public UI, incl. season/ views shared by live and archive
    admin/             Admin-only UI
    editor/            The shared markdown editor
    ui/                shadcn/ui primitives
  lib/                 Pure logic: rulebook numbering, markdown, fixtures, utils
```

## 3 · The three clients

`src/server/db.ts` is the only module that constructs a Supabase client:

| Client | Identity | Used for |
|---|---|---|
| `publicClient()` | anonymous, **cookie-free** | Every public read. Touching no cookies is what lets these be cached. |
| `authedClient()` | the signed-in user | Everything an admin or manager does — RLS applies as them |
| `serviceClient()` | service role | The audit log, and account administration only |

Pages never import from `db.ts`. They call named functions in
`src/server/public/*` and `src/server/admin/*`. That seam is what made the
caching layer possible without touching a single page.

## 4 · Caching

Cache Components is on, so **everything is dynamic unless it opts in**.

- Every read in `src/server/public/*` is a `use cache` scope with a lifetime
  matched to how often that data moves — minutes for results and tables, hours
  for squads and competitions, days for honours and the rulebook — and each is
  tagged.
- Admin actions name the **tables** they wrote; `expire()` maps those to tags.
  So entering a result expires the match, the table and the leaderboards without
  the action needing to know which pages show them.
- Anything that depends on the request — the nav highlighting the current
  section, the admin sidebar, the signed-in name — suspends, so a static shell
  renders while it resolves.

`src/server/cache.test.ts` holds the wiring honest: every action that
revalidates also expires, every table an action writes is in the tag map, and
every public read is cached and tagged.

## 5 · Writes

Every mutation is a **server action** that starts the same way:

```ts
const actor = await requireCapability("results.enter");
const supabase = await authedClient();
```

and is wrapped in `guarded()`, which rate-limits, turns a thrown error or a
database refusal into a message the form can show, and reports the unexpected
ones. Actions return `{ error: string | null }` — one shape, everywhere.

## 6 · Rendering

Public pages are static or partially prerendered. Admin and manager pages are
dynamic by nature: they read a session. Client components exist only where
something must be interactive — dialogs, filters, the editor, the tree — and
they are leaves, not wrappers.
