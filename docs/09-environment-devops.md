# 09 · Environment and DevOps

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> Running the project locally is in [the README](../README.md); this is the
> operational picture.

## 1 · Environments

| Environment | Runs on       | Data                                                     |
| ----------- | ------------- | -------------------------------------------------------- |
| Local       | `npm run dev` | The hosted Supabase project — there is no local Postgres |
| Production  | Vercel        | The same Supabase project                                |

Working against the real database locally is a deliberate trade: it means no
Docker and no schema drift between machines, and it means **being careful**. The
verification scripts all create their own throwaway rows and remove them, and
`engine-check` runs entirely inside a rolled-back transaction.

## 2 · Configuration

| Variable                                         | Purpose                                                                                                                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`                       | Project URL                                                                                                                                                       |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`           | Browser-safe key — only ever exposes RLS-guarded reads                                                                                                            |
| `NEXT_PUBLIC_SITE_URL`                           | Canonical origin, for metadata, sitemap and robots. Falls back to Vercel's production URL, then to localhost — set it anyway, it is the only one true on any host |
| `SUPABASE_SECRET_KEY`                            | **Server only.** Bypasses RLS                                                                                                                                     |
| `SUPABASE_DB_URL`                                | Direct Postgres connection, for the migration runner                                                                                                              |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD`                 | The owner account; also used by the verification scripts                                                                                                          |
| `CRON_SECRET`                                    | Shared secret for the keep-alive route                                                                                                                            |
| `ERROR_WEBHOOK_URL`                              | Optional. Server-side failures are POSTed here as well as logged                                                                                                  |
| `GEMINI_API_KEYS`                                | **Server only.** Comma-separated Gemini keys for the assistant. Unset, the chat endpoint errors and nothing else is affected                                       |
| `GEMINI_MODEL`                                   | Optional. Defaults to `gemini-3.5-flash-lite`. Set it when that 404s — see below                                                                                   |
| `SMOKE_BASE_URL`                                 | Optional. Where the scripts point; defaults to localhost:3000                                                                                                     |
| `SMOKE_MANAGER_EMAIL` / `SMOKE_MANAGER_PASSWORD` | Optional. Includes the manager dashboard in the smoke run                                                                                                         |

Supabase's newer key naming is used throughout: `sb_publishable_…` and
`sb_secret_…`, not the legacy anon/service-role names.

### `GEMINI_API_KEYS`, and why it is a list

The assistant sends the whole league — around 74,000 tokens — with every
question, so input quota is the only quota that matters. One key is the normal
case, and the code rotates through a list of one without noticing.

**Adding a second key only helps if it comes from a second Google account.**
Google applies free-tier limits per *project*, not per key: five keys made in
one account share one quota and buy nothing at all. More quota means more
accounts, each with its own project, and each a thing to maintain — a flagged
account's key stops working *silently*, and nothing tells you which one died.

Before going down that road, price the alternative. At a thousand questions a
month, a paid key on Flash-Lite is roughly a dollar or two: less trouble than
five Google accounts, no question about the terms of service, and the paid tier
does not train on what visitors type.

### When the model 404s

`gemini-2.5-flash-lite` was the first default here and the key issued on 4
September could not use it: **"no longer available to new users"** — a 404, for
a model still serving everybody who already had it. So a working deployment can
keep running while a fresh key cannot start.

The fix is one environment variable, which is why the model is one. List what a
key can actually reach:

```bash
curl "https://generativelanguage.googleapis.com/v1beta/models?key=$KEY"
```

and set `GEMINI_MODEL` to whichever flash-lite is current. `gemini-flash-lite-latest`
is a floating alias that never 404s — but it lets the model change underneath a
prompt tuned against a specific one, which is a worse surprise than a clear
error.

Rotation behaviour: round-robin, and a key that returns `429` is rested for
sixty seconds while the ring moves on. If every key is cooling, the request
fails fast rather than waiting — a visitor watching an empty panel is not helped
by a request that eventually succeeds.

### Vercel function limits

`vercel.json` raises `/api/chat` to `maxDuration: 30`. The Hobby default is ten
seconds, and a long answer over a prompt that size can exceed it — being cut off
mid-sentence is the worst failure available, because it reads as a bug in the
answer rather than a timeout.

## 3 · Migrations

```bash
npm run db:migrate     # apply what is pending (against the live project: npm run db:migrate -- --apply --production)
npm run db:status      # list applied / pending, change nothing
npm run db:types       # regenerate src/lib/database.types.ts
```

`scripts/db-migrate.mjs` connects directly with `pg` over `SUPABASE_DB_URL` — no
Docker, no Supabase CLI login. Each file runs in its own transaction and is
recorded in `public.schema_migrations` by name and hash, so re-running applies
only what is new and an edited file is noticed.

`scripts/gen-types.mjs` generates the typed client by querying the catalog
directly, for the same reason: `supabase gen types` needs Docker.

Migrations are **append-only**. An applied file is never edited; a correction is
a new file. `0007_drop_player_rating.sql` and `0010_match_write_capabilities.sql`
both exist for exactly that reason.

## 4 · Deployment

Vercel, building from `main`. The build prerenders public pages, which reads the
database, so the Supabase variables must exist in the Vercel project.

A Vercel cron calls `/api/keep-alive` so the free-tier database is not paused
for inactivity. It authenticates with `CRON_SECRET`.

### The custom domain

The site answers on **<https://vfa-efootball.pro.bd/>**. The old
`vfa-efootball-v2beta.vercel.app` address still resolves and 308-redirects here,
so nothing that links to it is broken and there is no duplicate content.

**`NEXT_PUBLIC_SITE_URL` must be set in the Vercel project** for the custom
domain to be the canonical one. Without it `SITE_URL` falls back to
`VERCEL_PROJECT_PRODUCTION_URL`, which was still the vercel.app address — so
`robots.txt` named the wrong host, all 685 sitemap URLs pointed at it, and every
`og:url` and `og:image` sent a shared link back to the beta address. All three
read the same resolver, so one variable fixes all of them:

```
NEXT_PUBLIC_SITE_URL = https://vfa-efootball.pro.bd
```

`www.vfa-efootball.pro.bd` has no certificate — it is not registered as a domain
in the Vercel project, so anyone typing `www` gets a browser security warning.
Adding it there issues a certificate and redirects it.

## 5 · Continuous integration

`.github/workflows/ci.yml`, in three jobs:

| Job        | Runs                            | When                                                                                                                                |
| ---------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **static** | typecheck → lint → unit tests   | Every push and pull request                                                                                                         |
| **build**  | `next build`                    | When the Supabase secrets exist — a fork's PR cannot have them, and the job says so rather than failing for a reason nobody can fix |
| **verify** | engine check, permission matrix | Pushes to `main` only, with secrets                                                                                                 |

The static job is the gate that must stay green; it needs no credentials, so it
is the same for everyone.

## 6 · Backups

A season can be exported as JSON from `/admin/seasons` at any time, and the
close dialog offers it before locking anything. Beyond that, Supabase's own
backups apply — this project adds no separate backup mechanism, which is worth
knowing rather than assuming.
