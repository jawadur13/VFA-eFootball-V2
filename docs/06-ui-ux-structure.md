# VFA Platform — UI/UX Structure

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.

## 1. Sitemap

```
PUBLIC
  /                         Homepage
  /news                     News list
  /news/[slug]              Article
  /competitions             Overview of VPL, VCL, VCC, VSS
  /competitions/[slug]      Competition hub (tabs below)
      ├─ Standings / Groups
      ├─ Fixtures
      ├─ Results
      └─ Bracket (knockout)
  /fixtures                 Global schedule (all competitions)
  /schedule                 Weekly schedule (competition weeks + deadlines)
  /results                  Global results
  /standings                Combined standings entry
  /teams                    Team directory
  /teams/[slug]             Team profile (info, roster, fixtures, results)
  /players/[id]             Player profile
  /managers/[id]            Manager profile
  /stats                    Statistics (per-competition + combined filtered leaderboards)
  /rules                    Rules & regulations
  /login                    Login (manager/admin)

MANAGER  (auth)
  /dashboard                Overview of own team
  /dashboard/team           Edit bio / socials / logo
  /dashboard/squad          View squad (read-only)

ADMIN  (auth)
  /admin                    Admin home / summary
  /admin/competitions       List + configure the four competitions
  /admin/competitions/[id]  Format, participants, stages, brackets
  /admin/teams              Manage teams
  /admin/players            Manage rosters
  /admin/managers           Manage managers + accounts
  /admin/matches            Fixtures & results entry
  /admin/weeks              Weekly deadline management (weeks + match assignment)
  /admin/news               Manage news
  /admin/season             Export + reset season
```

## 2. Navigation

- **Public top nav:** Home · News · Competitions · Fixtures · Schedule · Results · Standings · Teams · Stats · Rules · [Login].
- **Competition hub** uses a tabbed sub-nav (Standings/Groups · Fixtures · Results · Bracket) shown contextually per format.
- **Manager nav** (post-login): Dashboard · Team · Squad · Logout.
- **Admin nav:** sidebar with the admin sections above.

## 3. Key Page Layouts (wireframe notes)

### Homepage
- Hero (branding + current/next big fixture, or the current-season champion highlight once a competition is completed).
- Latest news (3–4 cards).
- Upcoming fixtures strip.
- Recent results strip.
- Standings snapshot (VPL top few) with link to full table.

### Competition hub (`/competitions/[slug]`)
- Header: competition name, format badge, status.
- Format-aware body:
  - `round_robin` → single standings table + fixtures/results.
  - `groups_ko` → group tables + group fixtures, then bracket tab.
  - `swiss_ko` → single Swiss table, then bracket tab.
  - `knockout` → bracket only.

### Team profile (`/teams/[slug]`)
- Header: logo, name, manager link, socials.
- Tabs: Overview (bio) · Squad (roster grid) · Fixtures · Results.

### Stats page (`/stats`)
- View toggle: **Per Competition** / **Overall Combined**.
- Competition switcher and filters.
- Leaderboards for **Top Scorers**, **Top Assisters**, and **Goal Involvement**.
- Built from player goal/assist totals with both competition-scoped and all-competitions aggregation.

### Manager dashboard
- Team summary card.
- Quick edit access to bio/branding.
- Squad list (read-only).
- Clear "you can only edit branding" affordance.

### Admin — match results entry
- Filterable match list (by competition/stage/round).
- Inline result editor: score, ET toggle, penalties, two-leg entry.
- Secondary player-stat entry for goals and assists after saving the match result.
- Save → visible standings/bracket update confirmation.

### Admin — bracket builder
- Visual bracket; drag/select teams into slots; wire advancement (`next_match_id`).
- For VPL/VCL groups: a "Generate rounds" action instead.

### Weekly schedule (public `/schedule`)
- List of competition weeks; each shows name/number, start date, deadline, and its matches (cross-competition) with status badges (Not Played / Completed / Postponed).

### Admin — weekly deadline manager (`/admin/weeks`)
- Create/edit weeks (number, start date, deadline); mark completed.
- Assign/reassign matches from any competition to a week; update match status.

### Admin — season reset (`/admin/season`)
- Export/download ending season data before reset.
- Clear confirmation explaining that competition data, weekly schedules, standings, and player stats will reset, while teams/managers/players remain.

## 4. UX Principles
- **Public-first & fast:** anonymous users reach any info in ≤2 clicks; server-rendered for SEO.
- **Format-aware UI:** the same competition page adapts to league/group/knockout.
- **Clear role affordances:** managers never see controls they can't use.
- **Mobile-first:** tables become horizontally scrollable/condensed; brackets scroll.
- **Consistency:** shadcn/ui components, one design language across public/admin.

## 5. Design System (to define at build time)
- Color palette + VFA branding, typography scale, logo usage.
- Component inventory: cards, tables, tabs, bracket, badges (status/format), forms.
- Empty/loading/error states for each data view.
