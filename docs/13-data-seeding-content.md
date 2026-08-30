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

All twenty-nine clubs have a real crest. The twelve still playing came from the
old site; the seventeen retired ones were supplied by the association on 30
August and imported by
[`import-retired-crests.mjs`](../scripts/import-retired-crests.mjs).

That script resizes rather than uploading what it was given: the files were
1920×1920 and about 5 MB each, the `media` bucket refuses anything over 2 MB,
and the crests already there are 512×512 at around 100 KB. A palette PNG holds
that — 148 KB at the worst of them, no visible loss at the sizes a crest is
drawn at, and transparency survives, which JPEG would not have. The file-to-club
mapping is written out by hand rather than matched from filenames: two of the
files are spelt the way the artwork is rather than the way the club is, and a
fuzzy match that got one wrong would put the wrong badge on a club with nothing
to complain about it.

Crests are otherwise uploaded through the admin panel like any other image.
`scripts/generate-crests.mjs` produced the original placeholder SVGs and remains
as a record of how those were made.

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

### The archive articles

`/news` sat empty while the database held eight seasons nobody had written up.
Fifty-three pieces now cover them, written by
[`seed-archive-news.mjs`](../scripts/seed-archive-news.mjs) from
[`lib/archive-news.mjs`](../scripts/lib/archive-news.mjs), which is the source
of what each one says and when it is dated.

Three things about them are worth knowing before editing any of it.

**Every figure was read from the database, as at the date the piece carries.**
That second half is the hard part: a Season 1 report cannot say "778 matches
across eight seasons", because in Season 1 there had been forty. Eighteen of the
first thirty-four pieces had some version of that fault. Where a fact only
becomes true later, the piece stating it is dated later — which is why three sit
in the season *after* the one they describe. A club has not "failed to come
back" until the next season's entries are in. `npm run news:check` is the gate.

**The dates before Season 8 are reconstructed, not historical.** Only Season 8
has real ones, from its Gameweeks. The rest are laid out backwards at four and a
half months a season with a short break between, so the archive reads in order
and an older piece looks its age. `SEASON_DAYS` is the whole of the assumption.

**The covers are composed from VFA's own assets** — its logos, the four
competition marks, and the club crests — by
[`lib/news-cover.mjs`](../scripts/lib/news-cover.mjs). Not photographs:
`next.config.ts` allows images from Supabase storage and nowhere else, so an
external link renders as nothing at all, and eFootball artwork and press
photographs are not ours to publish.

A transfer-window piece is deliberately absent. `roster_memberships` holds
eleven moves and there were more that have not reached the database, so an
article counting them was counting the ones we happen to know about.

## 7 · Exports

Any season, open or closed, can be exported as JSON from `/admin/seasons`:
competitions, stages, groups, rounds, Gameweeks, matches, legs, player
statistics, standings, roster memberships, snapshots and awards — plus the
clubs, players and managers needed to read it.

It is generated on demand and streamed straight to the admin, never written to
Storage, so no copy of the full dataset is left lying around.
