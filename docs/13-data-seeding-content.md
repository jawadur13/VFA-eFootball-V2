# 13 · Data and content

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.

## 1 · Three kinds of data

| Kind           | What                                        | Where it comes from                                |
| -------------- | ------------------------------------------- | -------------------------------------------------- |
| **Structural** | The season and its four competitions        | `0006_seed.sql`                                    |
| **Content**    | The rulebook                                | `0009_seed_rulebook.sql`, then edited in the admin |
| **Real**       | Clubs, players, managers, fixtures, results | Entered by admins                                  |

There is no fourth kind. Demo data was created once and the script deleted — see
§3.

## 2 · What the migrations seed

`0006_seed.sql` created **Season 09** as the active season with four
competitions in draft. That season was a placeholder: Season 8 is the one being
played, and Season 9 never existed. Everything invented for it was removed on
28 August by [`clear-demo.mjs`](../scripts/clear-demo.mjs) — see
[next.md](./next.md) §1. The season row itself was kept, because the twelve
clubs' squads were imported against it, and is to become Season 08.

The season number is explicit rather than derived, which is what makes that
correction a single `update` instead of a migration.

`0009_seed_rulebook.sql` moves the rulebook out of a React component and into
the tree, then publishes it — so `/rules` was not empty on the day the editor
shipped. It only runs on an empty rulebook, so it can never overwrite real
editing.

`npm run seed:admin` creates the owner account from `ADMIN_EMAIL` and
`ADMIN_PASSWORD`. It is idempotent.

## 3 · Demo data

Demo managers, clubs and players were created once — eFootball-style club names,
real footballer names, 20–30 players per club — and **the script that made them
was deleted afterwards**, deliberately, so it cannot fire again by accident.

That is worth knowing before wanting more demo data: recreating it means writing
a fresh script, not re-running an old one. The trade was made knowingly — a
re-runnable seed that can double a roster is worse than a one-off.

Two demo scripts were kept, because both are safe to re-run and both fill in
something that is otherwise blank on a page:

- `scripts/seed-motm.mjs` — a man of the match for every played match in the
  live season that has none. The match's top scorer, or a player from the
  winning side chosen by a hash of the match id.
- `scripts/seed-awards.mjs` — a player of the week for each Gameweek and a
  player of the tournament for each competition, by goals then assists.

Both touch only the season marked active, both skip what is already chosen
unless given `--force`, and both have a `--dry-run`. Seasons 01–07 are left
empty on purpose: nobody recorded these at the time, and a plausible invention
reads as a record rather than as a guess.

## 4 · Club crests

`scripts/generate-crests.mjs` produced the SVG crests that were uploaded to
Storage. Crests are now uploaded through the admin panel like any other image;
the script remains as a record of how the originals were made.

## 5 · The rulebook

The live tree in `rule_nodes` is a draft only admins can read. The public sees
the latest row in `rule_publications`, which holds the whole document
serialised.

Publishing the document whole rather than node by node is what keeps the
numbering coherent — a half-published rulebook would have gaps. Every
publication is kept, so previous versions can be read back, and closing a season
copies the current one into that season's snapshot.

## 6 · News

Markdown, written in the shared editor, with a cover image and an excerpt.
Drafts are invisible until published. The link picker searches clubs, players,
managers, competitions, articles and rule points, so an article can cite rule
3.2 by its number without anyone typing a URL.

## 7 · Exports

Any season, open or closed, can be exported as JSON from `/admin/seasons`:
competitions, stages, groups, rounds, Gameweeks, matches, legs, player
statistics, standings, roster memberships, snapshots and awards — plus the
clubs, players and managers needed to read it.

It is generated on demand and streamed straight to the admin, never written to
Storage, so no copy of the full dataset is left lying around.
