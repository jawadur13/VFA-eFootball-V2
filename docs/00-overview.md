# 00 · Overview

> Documentation for the **Virtual Football Alliance (VFA)** platform.
> Status: **built and live** at <https://vfa-efootball-v2beta.vercel.app/>.
> The public site, manager dashboard and admin console are complete, including
> seasons, honours, the archive, permissions, the rulebook CMS, the seven
> imported seasons and the awards. What is still open is
> [next.md](./next.md).

## What this is

A website for a competitive eFootball organization that runs four competitions
in parallel, keeps every season it has ever played, and is administered by
several people with different levels of trust.

Three audiences:

| Audience            | What they get                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Public visitors** | Competitions, fixtures, results, standings, brackets, club / player / manager profiles, stats, honours, the season archive, the rulebook, news    |
| **Team managers**   | A dashboard for their own club's branding and a read-only squad list                                                                              |
| **Admins**          | Clubs, players, managers, competitions, fixtures, results, goals and assists, Gameweeks, tie-breaks, news, the rulebook, and the season lifecycle |

## Two principles

1. **Derived data is derived.** Standings, ranks, aggregates, bracket
   advancement and leaderboards are computed by Postgres triggers, functions and
   views. Admins enter raw scores and goals; nothing about a table is typed in.
2. **Row-Level Security is the boundary.** The app hides what an admin cannot
   use, but the database is what refuses. Every permission is checked twice, and
   the second check is the one that counts.

## Where the truth lives

| Question                             | Read                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| What are the competitions, really?   | [`docs/references/`](./references/README.md) — the VFA's own rules              |
| Why is it built this way?            | [`docs/audit/`](./audit/README.md) — the audit, decisions D1–D50, and the specs |
| What is still open?                  | [next.md](./next.md)                                                            |
| How the rebuild went, phase by phase | [14-build-execution-plan.md](./audit/14-build-execution-plan.md) §9             |
| How do I run it?                     | [The README](../README.md)                                                      |
| What does the schema look like?      | [03-database-design.md](./03-database-design.md), and `supabase/migrations/`    |

These numbered documents (00–13) describe **what exists**. Where they and the
audit pack disagree, the audit pack is the decision record and this is the
description — and if either disagrees with `supabase/migrations/`, the
migrations win.

## The index

| #                                         | Document             | Covers                                  |
| ----------------------------------------- | -------------------- | --------------------------------------- |
| 00                                        | This page            | The shape of the project                |
| [01](./01-requirements.md)                | Requirements         | What the platform must do               |
| [02](./02-roles-permissions.md)           | Roles & permissions  | Three tiers, fourteen capabilities      |
| [03](./03-database-design.md)             | Database design      | Tables, the engine, the locks           |
| [04](./04-architecture.md)                | Architecture         | How the app is laid out                 |
| [05](./05-api-design.md)                  | Data access          | Server actions and the read layer       |
| [06](./06-ui-ux-structure.md)             | UI structure         | Every route, and what is on it          |
| [07](./07-roadmap.md)                     | Roadmap              | What shipped, what is next              |
| [08](./08-design-system.md)               | Design system        | Tokens, type, components                |
| [09](./09-environment-devops.md)          | Environment & DevOps | Config, migrations, deployment, CI      |
| [10](./10-non-functional-requirements.md) | Non-functional       | Performance, caching, accessibility     |
| [11](./11-testing-strategy.md)            | Testing              | The harnesses, and what each one proves |
| [12](./12-security-privacy.md)            | Security & privacy   | Auth, storage, uploads, audit log       |
| [13](./13-data-seeding-content.md)        | Data & content       | Seeding, demo data, the rulebook        |

Several loose files sit outside the numbered set. Two are live:

- [`next.md`](./next.md) — everything still open, with a box under each item
  for Jawadur to answer in. Start here.
- [`season-09-clubs.md`](./season-09-clubs.md) — the twelve clubs of Season 8,
  read off the old site: which exist, which are new, and the questions that
  have to be answered before any of it is written down

The rest are closed records, kept because they hold the reasoning behind
things that are now built:

- [`design.md`](./design.md) — why the interface looks the way it does
- [`suggestions.md`](./suggestions.md) — forty proposals and Jawadur's answer
  to each, from August 2026
- [`archive-import.md`](./archive-import.md) — how Seasons 01–07 came across
  from the old database, and what every season from here has to keep
- [`archive-plan.md`](./archive-plan.md) — what was built once they were in
- [`short-names.md`](./short-names.md) — every club's abbreviation, and what it
  was before
- [`player-of-the-week.md`](./player-of-the-week.md) — the plan for the awards,
  and the answers that shaped them
- [`player-identity.md`](./player-identity.md) — how one player survives a draft
  every season, and the seven phases that made it so

Two folders sit outside it too: [`references/`](./references/README.md) holds
the VFA's own competition rules, and [`audit/`](./audit/README.md) holds the
decision record.
