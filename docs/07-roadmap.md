# 07 · Roadmap

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> The working plan, with its progress log and its record of what could not be
> verified, is [14-build-execution-plan.md](./audit/14-build-execution-plan.md).

## Where the project stands

The platform was audited, re-specified against fifty decisions, and rebuilt on a
new schema. Everything below is in `main`.

| Phase                                  | State                                                                 |
| -------------------------------------- | --------------------------------------------------------------------- |
| **P0** Foundations                     | Done — audit pack, tooling, assets                                    |
| **P1** Schema baseline                 | Done — one reviewed baseline instead of nine contradictory migrations |
| **P2** Apply, types, owner             | Done — plus a keep-alive cron for the free tier                       |
| **P3** Data-access layer               | Done — pages moved off raw queries onto a typed read layer            |
| **P4** Engine & UI correctness         | Done — all ten defects from the audit                                 |
| **P5** Features                        | Done, drag-and-drop included (below)                                  |
| **P6** Performance, SEO, accessibility | Done                                                                  |
| **P7** Tests, CI, documentation        | Done                                                                  |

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
- **The rulebook CMS** — a numbered tree, draft → preview → publish, reordered
  by drag or by button
- **Uploads** — every image field, with the bucket enforcing type and size

## On the drag-and-drop (P5.8)

It landed last, and **on top of** the buttons rather than instead of them. Both
work out where a point should end up and hand that to one `planMove`, which is
unit-tested for the things a tree gets wrong: dropping a point inside its own
subtree, pushing a descendant past 1.2.3.4, and leaving a gap in the list a
point came from.

The buttons are not a fallback. They are how this works on a phone and with a
keyboard, and they stay for that reason — the drag is shorthand for people with
a mouse.

## What came after the rebuild

The seven phases above finished on 23 August 2026. Everything since has been
built on top of them, in this order:

|        |                                                                                                                |
| ------ | -------------------------------------------------------------------------------------------------------------- |
| 24 Aug | Seasons 01–07 imported from the old database — 603 matches, 13 honours                                         |
| 25 Aug | The archive: club history, results across every season, `/records`, head-to-head, `/seasons` as its front door |
| 25 Aug | Share cards for every kind of page, and the metadata bugs behind them                                          |
| 25 Aug | Club short names, chosen rather than generated                                                                 |
| 25 Aug | `/matchday`, and search on the three lists that had none                                                       |
| 26 Aug | Man of the match, player of the week, player of the tournament                                                 |

**What is open now is [next.md](./next.md)**, not this page. Two things from
the old "what would come next" list survive there: a shared rate-limit store
(deliberately not done — see next.md §4) and season-over-season comparisons,
which still need a second closed season before they have anything to show.
Error tracking was answered "no".
