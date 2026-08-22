# 6 · Decisions & Revised Plan

> Part of the [audit pack](./README.md). Built from your answers across four rounds:
> [05](./05-open-questions.md), [10](./10-followup-questions.md),
> [12](./12-followup-questions.md) and [13](./13-followup-questions.md).
>
> **This document supersedes [04-fix-plan.md](./04-fix-plan.md).** It is the plan to
> execute. **Every product question is answered — nothing is blocked.**

---

## 1 · Decision log

### Round 1 (product shape)

| # | Decision | Consequence |
|---|---|---|
| **D1** | **Gameweek-only** — no per-match kickoff times | Drop `matches.scheduled_at`. Ordering everywhere: Gameweek № → competition → stage → round → team name. |
| **D2** | Media hosting decided with the backend | Unblocked by D13 below → Supabase Storage stays on the table. |
| **D3** | "Best for performance and visitor experience" | Cheap wins now; `cacheComponents` + tagged caching once the data-access layer exists. |
| **D4** | **No line-ups** — goals and assists only | No appearance tracking, ever. |
| **D5** | Fixed tie-breaker chain + manual override when teams are *still* level | Override table that survives recompute; details in D19–D21. |
| **D6** | Deadlines are **informational only** | No enforcement anywhere. |
| **D7** | Manager dashboard = **3 pages** | `/dashboard`, `/dashboard/team`, `/dashboard/squad`. |
| **D8** | **Rulebook CMS** | Spec: [08-spec-rulebook-cms.md](./08-spec-rulebook-cms.md). |
| **D9** | No deadline pressure | Correctness and tests are affordable. |
| **D10** | New database, same admin identity | Env-driven seed; `admin@vfa.com` kept, password rotated. |
| **D11** | Backend to be decided | → **D13**. |
| **D12** | **Multi-season archive** kept in the database, export retained | Spec: [07-spec-multi-season-archive.md](./07-spec-multi-season-archive.md). |

### Round 2 (mechanics)

| # | Decision | Consequence |
|---|---|---|
| **D13** | **Reason for leaving Supabase = free-tier pausing after 7 days idle**; no monthly cost; Vercel preferred | A keep-alive cron solves it for €0. → **confirmed as D33: stay on Supabase.** |
| **D14** | Seasons are **numbered**: "Season 09", "Season 10" | `seasons.name = 'Season 09'`, `slug = 'season-09'`. Never year-based. Starting number set by D38. |
| **D15** | URL scheme **(a)** | Live season on today's URLs; archive under `/seasons/season-09/…`. |
| **D16** | **Trophies are tracked** | Reverses `docs/00` "no trophy record". Champion per competition per season + an `/honours` page. |
| **D17** | Roster snapshot at season close | **Superseded by D43** — membership is logged continuously instead. Identity snapshot at close stays (D40). |
| **D18** | **Closed seasons are locked**, with heavy warnings on close | DB-level write guard, not just UI. One escape hatch added by **D37** (owner-only reopen). |
| **D19** | Tie override **only** for teams identical after points → GD → GF → H2H | Admin orders just those teams. |
| **D20** | Override is **auto-discarded** when a later result breaks the tie | Recompute clears any override whose teams are no longer level. |
| **D21** | Override is **not** marked publicly | Public table just shows the final order. |
| **D22** | Rulebook depth = **4 segments max** (`1.2.3.4`) | Depth 0–3, not 0–4. Spec updated. |
| **D23** | Rulebook sections keep **both** heading and body | Optional at every level. |
| **D24** | Rulebook is **Draft → Preview → Publish** | Publication snapshot model — see [08 §7](./08-spec-rulebook-cms.md). |
| **D25** | **News uses the same editor**, and needs **inline links to internal pages** | Editor must support links, so "bold/italic only" is off the table — see §2.3. |
| **D26** | **Current Gameweek = explicit admin toggle** | `competition_weeks.is_current` with one-per-season enforcement. |
| **D27** | **Unassigned matches are hidden from the public site** | Scoped by **D36**: hide unassigned *fixtures*; played matches are always visible. |
| **D28** | Match sorting inside a Gameweek: competition → stage → round → home team name | Agreed as proposed. |
| **D29** | **No `/records` page, no career stats** | Drop the `player_career_stats` view from the season spec. Rosters churn too much for career totals to mean anything. |
| **D30** | **Teams and managers can never be deleted**; players can | Teams/managers get a retired state; names editable; a team can be handed over. The player half is resolved by **D34** (retire, don't delete). |
| **D31** | **Permission-based admin roles** | New feature: the owner decides which admin can do what. Spec: [11-spec-admin-permissions.md](./11-spec-admin-permissions.md). |
| **D32** | Bulk import: **direct CSV into the database**, no admin UI | Answered in [12 Q53](./12-followup-questions.md) — yes it works, with three gotchas. A runbook instead of a feature. |

### Round 3 (settled)

| # | Decision | Consequence |
|---|---|---|
| **D33** | **Stay on Supabase** | D11/D13 closed. New project + keep-alive cron. RLS remains the boundary, Storage is available, uploads unblocked. No migration. |
| **D34** | Players are **retired, not deleted** — *and* seasons are snapshotted | Both, not either/or. Reasoning in [12 Q41](./12-followup-questions.md). "Clear roster" is the season-start action; hard delete only for players with no stats. |
| **D35** | **Season close is owner / super-admin only** | Introduces a third tier above ordinary admins — see §2.6. Capability granularity otherwise left to me: fourteen capabilities, **no per-competition scoping**. |
| **D36** | Unassigned matches: hide **fixtures**, always show **played** | Standings can never move without a visible result. |
| **D37** | **Owner-only "Reopen season"** | Closed seasons are locked at the database, with one escape hatch: owner, typed confirmation, written to the audit log. |
| **D38** | **VFA is currently on Season 09**; seasons 1–8 may be back-filled later | Season numbering starts at 9, not 1. Season creation must accept an arbitrary number, and the archive must tolerate partial back-filled seasons — see §2.5. |
| **D39** | **Honours = champion + runner-up + player awards**, shown on `/honours` and team profiles | `season_awards` table written at close (Golden Boot / most assists per competition per season). |
| **D40** | Archived pages show that season's names | Identity snapshot confirmed. |
| **D41** | Editor: **one editor, minimal set, extended later** | Bold · italic · link for both rulebook and news now. Markdown storage means adding headings/lists later is non-breaking. |
| **D42** | **Audit log is in scope** | `audit_log(actor, action, entity, before, after, at)` written by every mutating action. |
| **D43** | **Roster membership is tracked continuously** | Not a close-time snapshot: `roster_memberships` with joined/left, so mid-season signings and departures are archived correctly. |
| **D44** | A team-less manager **keeps their login** | Empty dashboard with an explanatory message; profile stays visible in archives. |
| **D45** | `/seasons` and `/honours` **visible from day one** | Because seasons 1–8 arrive later. |

---

## 2 · What the answers changed

### 2.1 The backend question is closed (D33) ✅

**Decision: stay on Supabase.** A new project plus a daily keep-alive cron
(`select 1` from a Vercel Cron route) removes the 7-day pause for €0. No migration,
no auth rebuild, no authorization rewrite.

What this unblocks immediately:

- **Storage** → uploads (R4-7) are back in scope, and every `logo_url` /
  `photo_url` / `cover_url` text field can become a real upload control.
- **RLS stays the permission boundary**, which is what makes D31/D35 (per-admin
  capabilities) safe to build — the rules live in the database, not in 40 server
  actions that each have to remember them.
- The R1-0 data-access layer is still worth building: it is what the caching work
  (R5) needs, and it keeps a future migration cheap if the free tier ever changes.

[09-backend-migration-brief.md](./09-backend-migration-brief.md) stays as the
reference if that day ever comes.

### 2.2 What the archive actually stores (D17, D39, D40, D43)

Team names are editable, managers are transferable and rosters churn, so an
archived season rendered from *live* rows would show the wrong history. Three
mechanisms, not one:

| Mechanism | When written | Holds |
|---|---|---|
| `roster_memberships` | **continuously** (D43) — every squad change | who was in which squad, `joined_on` / `left_on`, so a mid-season departure is archived correctly |
| `season_team_snapshots` | at season close | the club's name, short name, logo and manager **as they were that season** (D40) |
| `season_awards` | at season close | champion, runner-up, and player awards per competition (D39) |

D43 is the notable change from round 2: squad membership is a **live log**, not a
close-time photograph, so a player who left in Gameweek 5 still appears in the
archive with the right dates.

### 2.3 The editor needs links, so "markdown-lite" is no longer enough (D25)

In round 1 I recommended a dependency-free bold/italic editor. Your Q18 answer
("in an article keep an option to make any word link to any specific page or URL
within the website") plus Q24 ("news uses the same editor") changes that.

**New recommendation — one shared editor, markdown-backed:**

- **Storage:** markdown text. Portable, diff-able, survives any backend change.
- **Editing:** a toolbar (Bold · Italic · Link · and for news: heading, list,
  quote, image) writing markdown behind the scenes, with a live preview pane.
  Admins never have to know it is markdown.
- **Link picker:** a dialog that searches internal pages (team / player / manager /
  competition / news / rule point) and inserts `[text](/teams/…)`, or takes a
  pasted external URL. Internal links render as client-side `<Link>` — instant
  navigation, no full page reload.
- **Rendering:** a markdown renderer with **raw HTML disabled**, so stored XSS is
  impossible by construction; internal links mapped to `<Link>`, external links get
  `rel="noopener noreferrer"`.
- **Rulebook points** use the inline subset (bold, italic, link only — no headings
  or lists inside a rule point, since the tree already provides structure).

Per D41, **news ships with the same minimal set** (bold · italic · link) for now.
Because the storage is markdown, adding headings, lists, quotes and images later is
a purely additive change — no migration, no re-editing of existing articles.

### 2.4 Player lifecycle — resolved (D34) ✅

The contradiction between "players can be deleted" and "keep the archive" is
settled as **retire *and* snapshot**, not one or the other
([12 Q41](./12-followup-questions.md) has the full reasoning):

1. `players.team_id` becomes **nullable**; `players.status = active | retired`.
2. **"Clear roster"** at season start unassigns and retires every player in a team
   — one click, same experience as deleting, no data lost.
3. `player_match_stats.player_id` becomes `on delete restrict`; the database
   refuses to delete a player who has recorded anything.
4. **"Delete player"** remains, but only for players with no stats — the typo case.
5. Retired players never appear in admin pickers, so day-to-day work is unchanged.

Combined with D43's membership log and D39's awards table, an archived season is
fully readable even if every current roster is emptied.

### 2.5 Season 09 is the starting point, and 1–8 arrive later (D38)

New information from round 3: VFA is **currently on Season 09**, and earlier seasons
may be back-filled once the platform is built. Consequences:

- `seasons.number` starts at **9** for the first platform season. Season creation
  takes an explicit number, not "previous + 1", so 1–8 can be inserted later.
- The archive must tolerate **partial seasons**: a back-filled Season 04 may have
  only a champion and a final table, with no fixtures, no Gameweeks and no player
  stats. Public pages must degrade to "what exists" rather than assuming a full
  competition tree — see [13 Q55](./13-followup-questions.md).
- `/seasons` and `/honours` ship visible from day one (D45), initially listing only
  Season 09, and fill up as history is entered.

### 2.6 Three admin tiers, not two (D31, D35)

"Closing a season can only be done by super admin and owner" means the model needs
a level between *owner* and *ordinary admin*:

| Tier | How many | Holds | Set by |
|---|---|---|---|
| **Owner** | exactly 1 | everything, including reopening a closed season (D37) and transferring ownership | fixed (seeded account) |
| **Super admin** | few | every capability implicitly, including `season.close` and managing other admins | owner |
| **Admin** | many | only the capabilities ticked for them; **never** `season.close` or `admins.manage` | owner or super admin |

Capability granularity stays as spec'd — fourteen capabilities, **no per-competition
scoping** (you left it to me; per-competition roughly doubles the feature for a
league this size). Full spec: [11-spec-admin-permissions.md](./11-spec-admin-permissions.md).

### 2.7 Audit log (D42)

Every mutating action writes `audit_log(actor, action, entity, entity_id, before,
after, at)`. With several admins, an irreversible season close and an owner-only
reopen, this is what answers "who changed that score?". Half a day, and it also
gives the reopen action something to be logged *to*.

---

## 3 · Sequencing

```
R0  housekeeping                    today, ~2h
R1  engine correctness + DAL        ~3 days
R2  new Supabase project + baseline ~1 day     (D33 — no migration needed)
R3  season foundation + lifecycle   ~3 days    ← before any real data
R4  features from the answers       ~10-12 days
R5  performance + SEO               ~2 days
R6  tests + CI                      ~3 days
R7  docs truth-up                   continuous
```

Two hard rules:
- **No real Season 09 data before R3.** It would have to be migrated.
- **SQL written in R1 is folded into the R2 baseline schema** — write it as
  migrations now, squash when the new project is created.

---

## 4 · The plan

### Phase R0 · Housekeeping (~2 hours)

| ID | Task |
|---|---|
| **R0-1** | `.env.example` committed; `!.env.example` in `.gitignore`. |
| **R0-2** | Seed script reads `ADMIN_EMAIL` / `ADMIN_PASSWORD` from env; hardcoded pair removed; treat the old password as burned. |
| **R0-3** | `next.config.ts`: `images.remotePatterns` (or a plain `<img>`) so a team logo cannot crash the site. |
| **R0-4** | Re-export the six brand PNGs (~11 MB → < 1 MB, WebP). |

### Phase R1 · Engine correctness + data-access layer (~3 days)

| ID | Task | Closes |
|---|---|---|
| **R1-0** | `src/server/` data-access layer: pages call named functions, never a DB client. `publicRead` (cookie-free, cacheable) vs `authed` (cookies). | enables D3, keeps D13 reversible |
| **R1-1** | Two-legged aggregate written back to `matches.home_score/away_score` by the resolve trigger; summary inputs become read-only for two-leg ties. | [B1](./03-defects-and-risks.md) |
| **R1-2** | `Agg 3–2` + per-leg scores + pens shown in `MatchCard` and `Bracket`. | B1 |
| **R1-3** | Bracket advancement retracted when a winner is cleared or changes. | B2 |
| **R1-4** | TBD ties no longer highlight both teams as winner. | B3 |
| **R1-5** | Server-side validation of player goal/assist rows. | B5 |
| **R1-6** | VPL double round-robin forced server-side. | B13 |
| **R1-7** | Competition/stage validation fails closed; `config` merged not replaced. | B10, B11 |
| **R1-8** | Manual match creation blocked on VCL group stages; `stage_id` verified against `competition_id`. | B14 |
| **R1-9** | Duplicate "Generate fixtures" button removed. | B15 |
| **R1-10** | One shared `MATCH_SELECT`; `any` casts deleted; round labels restored everywhere. | B8 |
| **R1-11** | Proper BYE rendering. | B9 |
| **R1-12** | Gameweek integrity: unique number per season, `deadline ≥ start_date`. | B16 |
| **R1-13** | Participant removal guarded when the team already has matches/groups. | B17 |
| **R1-14** | **D1:** drop `scheduled_at`; Gameweek-first ordering (**D28**); homepage hero → current Gameweek. | B4 |
| **R1-15** | **D4:** "Apps" column removed from both leaderboards. | B7 |
| **R1-16** | **D36:** public queries hide **unassigned fixtures**; played matches always visible. | new |
| **R1-17** | **D26:** `competition_weeks.is_current` + admin toggle + one-current guard. | new |
| **R1-18** | Knockout matches default `is_two_legged` from the competition setting, with the per-match override kept ([12 Q52](./12-followup-questions.md) — "keep whatever's best"). | B12 |

### Phase R2 · New Supabase project + baseline (~1 day) — D33

| ID | Task |
|---|---|
| **R2-1** | New Supabase project; squash `0001`–`0008` + all R1 SQL + the season/permission schema into one reviewed baseline. |
| **R2-2** | Verify anonymous reads on the fresh project (the [A4](./03-defects-and-risks.md) GRANT question). |
| **R2-3** | Auth hardening: signup off, min length ≥ 8, complexity on, owner seeded from env (D10). |
| **R2-4** | **Keep-alive cron** — daily Vercel Cron route running `select 1` — plus an uptime check. |
| **R2-5** | Record the decision + the cron in `docs/04-architecture.md` and `docs/09-environment-devops.md`. |

### Phase R3 · Season foundation & lifecycle (~3 days)

| ID | Task |
|---|---|
| **R3-1** | **Multi-season schema** (D12/D14/D15/D38): `seasons` (numbers start at 9, arbitrary numbers allowed for back-fill), `competitions.season_id`, `competition_weeks.season_id`, per-season slugs, current-season resolution. |
| **R3-2** | **Archive mechanisms** (D17/D39/D40/D43): `roster_memberships` written on every squad change, `season_team_snapshots` and `season_awards` written at close. |
| **R3-3** | **Season close** (D18/D35): champions + runners-up + player awards, snapshots, rulebook snapshot, database-level lock, multi-step warning dialog, forced export offer. Owner / super-admin only. Replaces `reset_season()`. |
| **R3-4** | **Owner-only reopen** (D37): typed confirmation, audit-logged, invisible to everyone else. |
| **R3-5** | **Player/team/manager lifecycle** (D34/D44): nullable `players.team_id`, `status` on players/teams/managers, `on delete restrict` on stats, "Remove from squad" / "Clear roster" vs "Delete player", team-less managers keep their login. |
| **R3-6** | Public archive: `/seasons`, `/seasons/[slug]/…`, season switcher, per-season export. Tolerates partial back-filled seasons ([13 Q55](./13-followup-questions.md)). |
| **R3-7** | **Audit log** (D42): table + a write helper used by every mutating action. |

### Phase R4 · Features (~10–12 days)

| ID | Task | Size |
|---|---|---|
| **R4-1** | **D31/D35 · Admin permissions** — three tiers, fourteen capabilities, RLS + app enforcement, `/admin/admins`. [Spec](./11-spec-admin-permissions.md). | 2–2.5 d |
| **R4-2** | **D8 · Rulebook CMS** — depth 4, draft → preview → publish. [Spec](./08-spec-rulebook-cms.md). | 3–4 d |
| **R4-3** | **D25/D41 · Shared editor** — markdown + bold/italic/link + internal-link picker, used by rulebook and news. | 1–1.5 d |
| **R4-4** | **D5/D19–D21 · Tie resolution** — still-level detection, admin ordering, auto-discard, no public marker. | 1 d |
| **R4-5** | **D39/D45 · Honours** — `/honours` (champions, runners-up, player awards, most titles), trophies on team profiles, visible from day one. | 1 d |
| **R4-6** | **D7 · Split manager dashboard** into three pages + sub-nav. | 0.5 d |
| **R4-7** | **D2/D33 · Uploads to Supabase Storage** — bucket + policies, type/size limits, manager-own-team scope; replaces every URL text field. | 1 d |
| **R4-8** | `/admin/matches` list (filter by competition · stage · round · Gameweek · status). | 0.5 d |
| **R4-9** | Stats: team filter + season filter. | 0.5 d |

### Phase R5 · Performance & SEO (~2 days)

`cacheComponents` + `use cache`/`cacheTag` on public reads with `updateTag` from
every admin action (needs R1-0); flatten the standings N+1; pagination; `next/image`
everywhere; per-page OpenGraph; season URLs in the sitemap; accessibility and
Lighthouse pass; rate limiting; error tracking.

### Phase R6 · Tests & CI (~3 days)

Unit tests for the round-robin generator, standings/tie-break/aggregate rules, and
the rulebook numbering algorithm; RLS matrix extended to cover the new permission
system; GitHub Actions gate; a two-season dev seed; Playwright smoke on the three
critical flows.

### Phase R7 · Documentation truth-up

`docs/00`, `01`, `03`, `07` lose "single active season / no archive / no trophies";
`docs/02` is rewritten for D31; `docs/05`/`08` lose kickoff dates; `docs/06` gains
the 3-page dashboard, `/seasons/*`, `/honours`, `/admin/rules`, `/admin/admins`;
`docs/09` gets the real env-var names and the keep-alive cron.

---

## 5 · Product questions — all closed

**Nothing.** Every question across four rounds is answered
([13-followup-questions.md](./13-followup-questions.md) closed the last five):

| # | Answer | Effect |
|---|---|---|
| **D46** | Old seasons are **out of scope for now** — build the system clean, decide back-fill later | No "lightweight season" mode, no back-fill entry screen. The `seasons` table still ships (D12), seeded with one active season; earlier seasons can be added later without schema change. |
| **D47** | **No real data yet** — design for the system, not for a data import | Dev seed data is ours to invent; the site launches when the admin enters Season data through the UI. |
| **D48** | One `results.enter` capability across all four competitions | Confirmed — no per-competition matrix. |
| **D49** | Awards: **joint winners** kept, **per competition + one combined season list**, losing finalist = runner-up | `season_awards.competition_id` becomes nullable (null = combined award). |
| **D50** | The four competitions are fixed; a season may simply run fewer of them | **`competition_code` stays an enum** — no lookup table needed. |

## 6 · Estimate

| Phase | Days |
|---|---|
| R0 housekeeping | 0.25 |
| R1 engine correctness + data-access layer | 3 |
| R2 new project + baseline | 1 |
| R3 season foundation + lifecycle + audit log | 3 |
| R4 features | 10–12 |
| R5 performance & SEO | 2 |
| R6 tests & CI | 3 |
| **Total** | **≈ 22–25 working days** |

That is the full scope including everything new you asked for (archive, honours,
rulebook CMS, permissions, audit log, uploads). The **first 4.25 days (R0–R2)**
already produce a correct, deployable engine on a fresh, non-pausing database.
