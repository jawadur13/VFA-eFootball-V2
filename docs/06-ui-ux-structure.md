# 06 · UI structure

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.

## 1 · The URL scheme

The live season sits on the short paths, so a link shared today still works next
season (D15). Closed seasons get their own permanent addresses.

```
/                                  Homepage — current season
/news  /news/<slug>                News
/matchday                          The Gameweek being played, and nothing else
/competitions                      The four competitions
/competitions/<slug>               Standings · fixtures · results · bracket
/fixtures  /results                Across all competitions, paginated
/results?season=all                Every match ever played, searchable
/schedule                          Gameweeks, deadlines, players of the week
/matches/<id>                      One match: score, scorers, head-to-head, MOTM
/standings                         Every league and group table
/teams  /teams/<slug>              Clubs, squads, form, trophies, opponents
/players/<id>  /managers/<id>      Profiles
/stats                             Leaderboards, filterable
/records                           Every season counted at once
/honours                           Every champion, ever
/search                            One box across clubs, players and news
/seasons                           The archive index
/seasons/<slug>                    A closed season: honours + competitions
/seasons/<slug>/competitions|standings|results|stats
/rules                             The published rulebook, with anchors
/login
```

A **season switcher** appears on standings, results and stats, and in the
archive's own sub-navigation, so moving between seasons keeps you on the page
you were reading.

Archived seasons show results, standings, stats, brackets and squads — but not
"fixtures", because every match was played, and not Gameweek deadlines as if
they were live.

## 2 · The admin console

```
/admin                    Overview
/admin/teams              Clubs, crests, retirement
/admin/players            Squads, transfers, photos — paginated, filterable
/admin/managers           Accounts, club assignment
/admin/competitions       The four, per season
/admin/competitions/<slug>  Config · stages · groups · participants · fixtures
/admin/matches            Every match, filterable by status and competition
/admin/matches/<id>       Result, legs, penalties, goals and assists
/admin/gameweeks          Create, set current, complete
/admin/awards             Player of the week · player of the tournament
/admin/stats              Leaderboards as the admins see them
/admin/standings          Clubs the database cannot separate · points rulings
/admin/news               Draft and publish
/admin/rules              The rulebook tree, preview, publish
/admin/seasons            Create · activate · close · export · reopen
/admin/admins             Accounts and capabilities
/admin/audit              The activity log, in plain English
```

The sidebar lists only what the signed-in admin can open. Opening something they
cannot shows a `NoAccess` panel — a refusal, not an error.

## 3 · The manager dashboard

```
/dashboard          Their club at a glance
/dashboard/team     Bio, socials, crest
/dashboard/squad    Read-only
```

## 4 · Components worth knowing

| Component                     | Does                                                          |
| ----------------------------- | ------------------------------------------------------------- |
| `MatchCard` / `MatchList`     | A match, including a two-legged tie's aggregate and both legs |
| `StandingsTable`              | A table with form; scrolls rather than squeezes on a phone    |
| `Bracket`                     | A knockout, with TBD slots that do not pretend to be decided  |
| `TeamCrest`                   | A crest, or initials when there is none                       |
| `MarkdownEditor`              | The shared editor — toolbar, link picker, live preview        |
| `Markdown` / `MarkdownInline` | Renders that markdown, with no HTML path at all               |
| `RulebookView`                | The rulebook, used by `/rules` **and** the admin preview      |
| `HonoursStrip`                | Trophies on a club or player page                             |
| `ImageUpload`                 | Upload instead of pasting a URL                               |
| `Pagination`                  | Prev/next as plain links, so a paged list stays prerenderable |
| `RemoteImage`                 | Optimises what it can, falls back rather than crashing        |
| `NoAccess`                    | "You do not have access", said politely                       |
| `RuleTree`                    | The rulebook tree — drag by the handle, or move with buttons  |

## 5 · Responsiveness

Built mobile-first. Every wide element — standings, the fixtures grid, the
bracket, the admin tables — sits inside its own `overflow-x-auto` container, so
the page itself never scrolls sideways, checked down to 360px. The admin
sidebar collapses into a sheet; the public nav into a menu.

## 6 · Accessibility

- A visible focus ring on everything reachable by keyboard, because several
  controls are plain buttons and links and the browser default all but
  disappears on navy.
- A skip link on both shells.
- Column headers are `scope="col"`, so a screen reader announces "Points" with
  each number.
- Contrast measured, not assumed: the weakest text token is 5.48:1 against the
  raised surface, and form-field borders have their own brighter value to meet
  the 3:1 that a meaningful boundary needs.
- Every icon-only control has an accessible name.
