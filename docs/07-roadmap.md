# 07 · Roadmap

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> The working plan, with its progress log and its record of what could not be
> verified, is [14-build-execution-plan.md](./audit/14-build-execution-plan.md).

## Where the project stands

The platform was audited, re-specified against fifty decisions, and rebuilt on a
new schema. Everything below is in `main`.

| Phase | State |
|---|---|
| **P0** Foundations | Done — audit pack, tooling, assets |
| **P1** Schema baseline | Done — one reviewed baseline instead of nine contradictory migrations |
| **P2** Apply, types, owner | Done — plus a keep-alive cron for the free tier |
| **P3** Data-access layer | Done — pages moved off raw queries onto a typed read layer |
| **P4** Engine & UI correctness | Done — all ten defects from the audit |
| **P5** Features | Done except drag-and-drop (below) |
| **P6** Performance, SEO, accessibility | Done |
| **P7** Tests, CI, documentation | Done |

## What P5 delivered

- **Admin permissions** — `/admin/admins`, presets, a capability-aware sidebar,
  and polite refusals
- **Season close and reopen** — honours, snapshots, the rulebook snapshot, and a
  database-level lock; reopen is the owner's alone
- **Honours** — the board, the most-titles table, trophies on club and player
  pages
- **The archive** — `/seasons` and everything beneath it, sharing its views with
  the live pages
- **Tie resolution** — only the clubs that are genuinely level, ordered by hand,
  discarded automatically when a result separates them
- **The shared editor** — markdown behind a toolbar, an internal link picker,
  and a renderer with no HTML path at all
- **The rulebook CMS** — a numbered tree, draft → preview → publish
- **Uploads** — every image field, with the bucket enforcing type and size

## Deliberately not done

**Drag-and-drop in the rulebook tree (P5.8).** The spec allows shipping without
it: every structural move already has a button, which is what makes the feature
work on a phone and with a keyboard, and drag would sit on top of that rather
than replace it. It is the one item consciously left, not forgotten.

## What would come next

Nothing is blocking. In rough order of value:

1. **Drag-and-drop** on the rulebook tree, on top of the existing button ops.
2. **A real rate-limit store.** The current limiter counts per server instance,
   which is honest in its comment and enough for a naive loop, but a shared
   store would make it a wall rather than a speed bump.
3. **Error tracking.** `reportError()` is the seam; pointing it at Sentry is a
   change in one file.
4. **Season-over-season comparisons** on club and player pages, once there is
   more than one closed season to compare.
