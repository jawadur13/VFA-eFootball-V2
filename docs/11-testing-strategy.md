# 11 · Testing

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.

## 1 · The principle

Most of what can go wrong here is invisible to a type-checker: a trigger that
ranks a table wrongly, an RLS policy a shade too generous, an admin page that
renders for the owner and explodes for everyone else. So the testing weight sits
on **scripted checks against the real project**, not on mocked unit tests of
code that mostly delegates to Postgres.

A lesson the project learned the hard way, and which shaped the rest: `tsc`,
ESLint, the production build and an anonymous smoke run were all green while an
admin page threw on every request — because an anonymous request never reaches
an admin page. Green checks are only as good as what they execute.

## 2 · Unit tests — Vitest

For pure logic, where a property can be stated and held:

| File                       | Covers                                                                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/rulebook.test.ts` | Numbering: nesting, bullets that consume no number, reorder, delete, inherited numbers, unique anchors, unpublished-change counting                                                |
| `src/lib/markdown.test.ts` | The grammar: marks, escapes, word-boundary underscores, refused link schemes, and that angle brackets are never markup                                                             |
| `src/lib/fixtures.test.ts` | The scheduler: round counts, every pair meets once, nobody plays twice in a round, each team rests exactly once, and a double season reverses the venue with even home/away counts |
| `src/server/cache.test.ts` | Invariants over the source: every action that revalidates also expires, every table an action writes is in the tag map, every public read is cached and tagged                     |
| `src/lib/utils.test.ts`    | Helpers                                                                                                                                                                            |

```bash
npm test
```

`cache.test.ts` is the unusual one: it asserts over the source files rather than
over behaviour, because "someone added an action and forgot to expire a tag" is
a mistake that lives in the source and shows up nowhere else. It found two real
gaps the day it was written.

## 3 · The harnesses

Each runs against the real Supabase project, creates what it needs, and removes
it.

| Script                  | Proves                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `db:engine-check`       | Standings, head-to-head, the manual override and its auto-discard, points adjustments **surviving a later result**, two-legged aggregates, away goals, bracket advancement **and retraction**, and the rules behind the three awards — a man of the match must play for one of the two clubs, un-playing a match takes it back, and a player of the week belongs to a club that played that Gameweek. One rolled-back transaction — nothing is left behind. |
| `db:rls-check`          | The boundary as anon / a manager / a results-only admin / the owner, through PostgREST with real JWTs. Includes Storage uploads, and that admin pages refuse politely rather than crashing.                                                                                                                                                                                                                                                                 |
| `db:permission-matrix`  | One admin per capability, eleven times over: what each can do **and** what they cannot, plus that the three reserved capabilities cannot be granted.                                                                                                                                                                                                                                                                                                        |
| `db:season-close-check` | The close sequence in the order the action writes it, the lock in both directions, owner-only reopen, and that the honours page reads the archive back.                                                                                                                                                                                                                                                                                                     |
| `db:tiebreak-check`     | Commits a real tie and renders `/admin/standings` — which `engine-check` cannot do from inside a transaction.                                                                                                                                                                                                                                                                                                                                               |
| `db:rulebook-check`     | That a draft edit is invisible on `/rules` until it is published, and visible immediately after — plus that the rows a move writes are ones the database depth guard accepts.                                                                                                                                                                                                                                                                               |
| `smoke`                 | Every route fetched and asserted — signed out, and signed in as the owner and a manager. A route it could not build for want of data is reported as SKIPPED and fails the run, because "37/37 passed" once meant six routes had quietly gone untested.                                                                                                                                                                                                      |

Six more check the interface rather than the database. They need a running
site and take `--base`, so they can be pointed at production as easily as at
localhost:

| Script          | Proves                                                                                                                                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui:filters`    | Every search, filter and sort, against real rows: that a term narrows the list, that a term matching nothing empties it **and** shows the empty state, and that a hand-edited `sort` is refused rather than run.       |
| `ui:contrast`   | Every colour pair on screen against WCAG 2.2 — 4.5:1 for text, 3:1 for the edge of a control.                                                                                                                          |
| `ui:responsive` | Every page scanned for what would push it wider than a 360px phone. A static check: it finds overflow, not ugliness.                                                                                                   |
| `ui:og`         | What a pasted link looks like — an image that exists, loads and is small enough for WhatsApp; a title that names the page rather than the site; an `og:url` that is the page's own; and nothing advertising localhost. |
| `ui:mobile`     | The same pages **laid out** at 390px in the Chrome already on the machine, driven over the DevTools Protocol. Reports what actually sticks out, blames the innermost box rather than `<main>`, ignores anything inside something that scrolls, and opens the admin drawer to check its last link can be reached. |
| `news:check`    | The archive articles against `scripts/lib/archive-news.mjs` — each one present, titled and dated as written, no piece naming a season later than its own, and every cover on a host `next.config.ts` will load.        |

`ui:responsive` and `ui:mobile` are complements, not rivals. The static one
reads classes, so it catches a hazard on a page whose data happens not to
trigger it today; the browser one catches what only a layout engine knows. It
was written after `ui:responsive` reported zero hazards on eight pages that
scrolled sideways on a phone, one of them by 511px.

Two things `ui:mobile` learned about itself, both now in its comments: a blank
page has no horizontal overflow, so it waits for the URL it asked for; and an
app shell is stable while the page is still streaming, so it settles on the
element count and never before 1.5 seconds. Without those it reported thirty
blank pages as thirty clean ones.

```bash
npm run dev            # one terminal
npm run smoke          # another
npm run db:engine-check
npm run db:rls-check
npm run db:permission-matrix
npm run db:season-close-check
npm run db:tiebreak-check
npm run db:rulebook-check
npm run ui:mobile      # needs Chrome installed; no package to add
npm run news:check
```

## 3.5 · Running them against the live site

Only some of these can be pointed at production, and the split is not about
convenience.

**The seven HTTP checks are read-only and are the ones worth running there:**
`smoke`, `ui:filters`, `ui:contrast`, `ui:responsive`, `ui:og`, `ui:mobile`,
`news:check`. They fetch pages and assert on what comes back. Point them with
`--base` or `SMOKE_BASE_URL`:

```bash
SMOKE_BASE_URL=https://vfa-efootball.pro.bd npm run smoke
npm run ui:mobile -- --base https://vfa-efootball.pro.bd
```

`assertOurApp` fetches the home page and looks for the organisation's name
before any of them runs, so a wrong address fails loudly instead of passing
quietly against somebody else's server.

**The six `db:*` checks write, and there is only one Supabase project** — so
"against production" is not a choice anyone makes: they already are. Five of
them create real rows and delete them afterwards; only `engine-check` is safe by
construction, running everything inside one transaction and rolling it back at
the end. If one of the other five is interrupted, its cleanup does not run and
its fixtures stay. Two seasons from `season-close-check` are in the database that
way, and they are on the public `/seasons` page.

Two things a production run has already caught that a local one could not:

- `robots.txt`, all 685 sitemap URLs and every `og:url` naming the old
  vercel.app host, because `NEXT_PUBLIC_SITE_URL` was unset on the host and the
  fallback was Vercel's own project domain.
- `ui:responsive` reporting 101 hazards on pages that had none locally. A
  streaming response carries its later chunks as `<table hidden id="S:3">`
  fragments that an inline script moves into place; the check was reading the
  scaffolding. It now skips anything `hidden`.

## 4 · What these have caught

Not hypothetical:

- A results-only admin could **create and delete fixtures** — the column guard
  ran only on update. Found by the permission matrix, fixed in migration 0010.
- Editing a club **erased its crest**, because the form had no crest field while
  the action still read one.
- An RLS assertion that was passing for the wrong reason: an UPDATE refused by
  RLS returns no error, just zero rows, so the check had to read the row back.
- A bulk insert silently dropping two matches, because PostgREST fills missing
  keys with NULL rather than column defaults.

## 5 · What is not covered

Stated plainly rather than left to be discovered:

- **No browser-level end-to-end tests.** Interactions are exercised by rendering
  pages over HTTP and asserting their markup, which catches a broken page but
  not a broken click.
- **`updateTag` invalidation is verified by inspection**, not end-to-end: a
  server action cannot be invoked over plain HTTP without its build-specific id.
  What _is_ verified is that the cache is genuinely live in production, and that
  every action calls `expire()` with the right tables.
- **Visual regression** is not tested at all.
