# 10 · Non-functional

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> The "how well" side. Where a number appears here it was measured, not hoped
> for; where something is a known limit it is named as one.

## 1 · Performance

**Caching.** Cache Components is on. Public reads are `use cache` scopes with a
lifetime matched to how often the data actually moves:

| Data | Lifetime |
|---|---|
| Results, fixtures, standings, leaderboards | minutes |
| Seasons, competitions, squads, news | hours |
| Honours, the rulebook | days |

Admin actions expire tags rather than waiting for a lifetime to lapse, so a
saved result is visible immediately. This was verified against a **production**
server, not the dev server: in dev, every cache entry is invalidated on each
request, so a check there proves nothing.

**Queries.** The read layer avoids the N+1s the audit found:

- One query per competition for all its tables, not one per group.
- One windowed query for every club's form guide, not one scan per table.
- Two-legged ties fetch their legs in one query for the whole list.

**Payload.** Long lists are paginated — fixtures, results, the archive's
results, and the admin player list, which was the heaviest page in the app at
1087kb and is now 350kb. Each page fetches one row more than it shows, so "is
there a next page" costs no second query.

**Images.** Crests and photos are served from Supabase Storage through
`next/image`. An admin-supplied address on another host falls back to a plain
tag rather than throwing, because `next/image` refuses hosts that are not
allow-listed and a broken link should not take a page down.

## 2 · Availability

The free-tier database pauses when idle, so a Vercel cron pings
`/api/keep-alive`. If that ever stops, the symptom is a cold database on the
first request after a quiet period, not data loss.

## 3 · Limits worth knowing

- **The rate limiter counts per server instance.** On a platform that runs
  several, it is a speed bump rather than a wall, and a restart forgets
  everything. It stops a naive password-guessing loop and a runaway client;
  it is not a defence against a distributed attempt. RLS remains the real
  boundary. A shared store would fix it and the interface would not change.
- **There is no separate backup mechanism** beyond Supabase's own and the JSON
  season export.
- **Error tracking is a seam, not a service.** `reportError()` writes one
  structured line and optionally posts to a webhook. Pointing it at Sentry is a
  change in one file.

## 4 · Accessibility

Targeting WCAG 2.1 AA, and measured:

- Text contrast: the weakest token is **5.48:1** on the raised surface; the rest
  are 7.97 and above.
- Form-field boundaries: **3.07:1**, meeting 1.4.11 for a boundary that carries
  meaning. Decorative dividers stay softer on purpose.
- A visible focus ring on everything reachable by keyboard.
- A skip link on both shells; column headers scoped; every icon-only control
  named.
- Checked down to 360px: every wide element scrolls inside its own container, so
  the page never scrolls sideways.

## 5 · SEO

- Per-page titles, descriptions and OpenGraph on competitions, clubs, players,
  managers, seasons and articles.
- A sitemap of 200+ URLs: static pages, the live competitions, every archived
  season and its sections, clubs, players, managers and articles.
- Archived seasons are self-canonical, and the live season keeps the short path,
  so a shared link does not rot when the season turns over.

## 6 · Browser support

Current Chrome, Edge, Firefox and Safari, desktop and mobile. No IE, no
polyfills. The site is server-rendered, so the content is there before any
JavaScript runs.
