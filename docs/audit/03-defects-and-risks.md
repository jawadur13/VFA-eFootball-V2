# 3 · Defects & Risks

> **Historical.** This is the audit of the codebase *as it was before the
> rebuild*. Its file links — `0004_competition_engine.sql`,
> `src/lib/public-queries.ts`, `src/app/admin/weeks/` — deliberately no longer
> resolve: those files were replaced. The document is kept as the record of
> what was found and why the rebuild happened, not as a map of the code.
> Every item here is either fixed or accounted for in
> [06-decisions-and-revised-plan.md](./06-decisions-and-revised-plan.md).

> Part of the [audit pack](./README.md). Every item below was read in the source,
> not inferred. Severity:
> **P0** blocks launch / corrupts data · **P1** wrong behaviour users will hit ·
> **P2** incomplete vs. spec · **P3** polish.
>
> Items marked **[verify]** need a running Supabase/dev environment to confirm —
> the audit was static plus a build run.

---

> ## Status, re-checked 2026-08-24
>
> This document is a **dated snapshot** — it records what was true on
> 2026-08-20 at commit `4f2a05e`, and it is left intact so the record of what
> was found stays readable. Much of it has since been fixed.
>
> What follows is a re-check against the code as it stands today. Anything not
> listed was **not re-verified** and should be read as "unknown", not "still
> broken".
>
> | # | Then | Now |
> |---|---|---|
> | A1 | Remote logos would break every crest | **Fixed** — `remotePatterns` in `next.config.ts` |
> | A2 | Storage upload never built | **Fixed** — `components/admin/image-upload.tsx` |
> | A3 | No `.env.example` | **Fixed** — the file exists and is committed |
> | B1 | Aggregate never reached `matches` | **Fixed** — written by the engine; `engine-check` asserts it |
> | B2 | Advancement never retracted | **Fixed** — `engine-check` asserts undo *and* replace |
> | B4 | Matches have no date | **Settled, not a defect.** VFA schedules by Gameweek alone; `scheduled_at` was dropped. Confirmed by Jawadur, 2026-08-24 |
> | B9 | BYE rendered as "Team vs TBD" | **Fixed** — `MatchCard` renders a bye as a bye |
> | B11 | `config` clobbered wholesale | **Fixed** — merged, with the reason in a comment |
> | B17 | Removing a participant left data behind | **Fixed** — refused per club, by name, with the group place cleared |
> | P1 | No caching layer | **Fixed** — Cache Components; ten server modules use `"use cache"` |
> | P3 | Brand logos 1.3–2.1 MB PNGs | **Fixed** — 16–20 KB webp |
> | P5 | Five raw `<img>` tags | **Fixed but one**, deliberately: the upload preview shows a local blob URL, which `next/image` cannot optimise |
> | S3 | No rate limiting | **Partly** — a limiter exists; it counts per server instance. Left as-is by decision, see [reminders.md §7](../reminders.md) |
> | S4 | No error tracking | **Open by decision** — the `reportError()` seam exists and points nowhere |
> | — | `players.rating` unused | Never a defect; dropped in migration `0007`. A later claim of mine that it still existed was **wrong** |
>
> Verification harnesses that did not exist when this was written now cover much
> of it: `engine-check` (20), `rls-check` (26), `permission-matrix` (28),
> `tiebreak-check` (11), `rulebook-check` (16), `season-close-check` (16),
> `smoke` (44), `ui:filters` (55), `ui:contrast` (63), plus 163 unit tests.

## A · Launch blockers (P0)

### A1 · Remote team logos will break every page that renders a crest
`TeamCrest` renders `next/image` with an arbitrary remote URL, and
[next.config.ts](../../next.config.ts) is empty — no `images.remotePatterns`.
Next.js refuses remote sources that are not allow-listed (`node_modules/next/dist/docs/01-app/01-getting-started/12-images.md`:198),
so the moment an admin or manager saves a `logo_url`, every page that renders that
crest (home, fixtures, results, standings, teams, team profile, match cards,
bracket) throws into the error boundary.

- Source: [src/components/public/team-crest.tsx:21](../../src/components/public/team-crest.tsx#L21)
- Why it is invisible today: no team has a logo yet, so the fallback initials path always runs.
- Fix: add `images.remotePatterns` for the Supabase Storage host (and any interim
  host), or render crests with a plain `<img>`; ship it **before** anyone enters a logo.

### A2 · Media upload to Supabase Storage was never built
`docs/01` §4.3, `docs/08` §8 and roadmap M1 all specify Storage-backed uploads for
team logos, player/manager photos and news covers, with bucket policies
(admin all, manager own-team logo). There is **zero** storage code in `src/`
(`grep -r "storage|upload"` → no hits). Every image is a hand-pasted URL, which
also means the platform depends on third-party hosts staying alive, and the
"restrict type and size" control in `docs/12` §4 cannot exist.

### A3 · No `.env.example`, and `.gitignore` would exclude it
[README.md](../../README.md) instructs `cp .env.example .env.local`; the file has
never existed in git history, and [.gitignore](../../.gitignore) ignores `.env*`
with no `!.env.example` negation. A new machine or a new contributor cannot boot
the project without reverse-engineering variable names from the source.
`docs/09` §2 requires the committed example file.

### A4 · Table privileges are never granted **[verify]**
The migrations create tables/views and enable RLS, but contain **no `GRANT`
statements** (only `reset_season` has grants). New Supabase projects no longer
auto-expose new `public`-schema entities to `anon`/`authenticated` — the project's
own [supabase/config.toml:24](../../supabase/config.toml#L24) documents this and
leaves `auto_expose_new_tables` unset (i.e. *not* auto-exposed). RLS policies do
not grant privileges; they filter rows that a role is already permitted to read.
On a freshly provisioned production project this can surface as blanket
`permission denied for table …` on every public page.

- Verify: `supabase db reset` on a clean local stack, then load `/` anonymously.
- Fix if confirmed: a `0009_grants.sql` migration granting `select` to
  `anon, authenticated` on public tables/views and `insert/update/delete` to
  `authenticated` (RLS still decides rows).

---

## B · Functional bugs (P1)

### B1 · Two-legged aggregate never reaches `matches.home_score/away_score`
`saveLeg` writes only to `match_legs`; the resolve trigger reads the legs to
decide a winner but does **not** write the aggregate back to the parent match.
Consequences:

1. Public bracket and match cards show a two-legged tie with **no score** —
   [src/components/public/bracket.tsx:42](../../src/components/public/bracket.tsx#L42) prints `–` because `home_score` is null.
2. To mark the tie played the admin must hand-type an aggregate into the summary
   score fields, because `saveResult` refuses `status='played'` without both
   scores — [src/app/admin/matches/[id]/actions.ts:55](../../src/app/admin/matches/[id]/actions.ts#L55).
3. That hand-typed number is never validated against the legs, so the public
   score and the actual legs can silently disagree.

`docs/08` §6 explicitly wants "score, **agg score**, ET/pens" on the match card.

**Fix direction:** compute the aggregate in `trg_match_resolve` and write it into
`new.home_score/new.away_score` for two-legged matches; make the summary fields
read-only in the two-leg UI; surface "Agg 3–2" plus per-leg scores in `MatchCard`
and `Bracket`.

### B2 · Knockout advancement is never retracted
[supabase/migrations/0004_competition_engine.sql:123](../../supabase/migrations/0004_competition_engine.sql#L123) only pushes a winner
forward when `new.winner_team_id is not null`. If an admin corrects a mistake —
clears the score, flips status back to `scheduled`, or deletes the tie — the
already-advanced team **stays** in the next round's slot. The bracket then shows a
team that did not qualify, and because `trg_match_resolve` derives the next
match's winner from whatever teams sit in its slots, the error propagates.

**Fix direction:** in `trg_match_advance`, when the winner transitions to `null`
(or changes), clear the target slot if it still holds the old winner, then let the
downstream match re-resolve.

### B3 · TBD bracket ties highlight both teams as the winner
[src/components/public/bracket.tsx:93](../../src/components/public/bracket.tsx#L93) computes
`isWinner={m.winnerTeamId === m.homeTeamId}`. For an unplayed tie all three values
are `null`, so `null === null` is `true` for **both** sides and both render in
winner styling.

**Fix:** guard on a non-null winner (`m.winnerTeamId !== null && m.winnerTeamId === m.homeTeamId`).

### B4 · Matches have no date, anywhere
`matches.scheduled_at` exists in the schema and in the generated types and is
**never written or read** by the application (`grep scheduled_at src/` → only
`database.types.ts`). Everything is ordered by `created_at`:
[src/lib/public-queries.ts:83](../../src/lib/public-queries.ts#L83), `:95`, `:120`, plus
`/fixtures`, `/results`, `/competitions/[slug]`, `/teams/[slug]`.

Consequences: "Upcoming fixtures" is really "oldest created fixtures"; no kickoff
time on any card; the homepage "current/next big fixture" from `docs/06` §3 is
impossible; `docs/05`'s `?from=&to=` filters cannot exist; and `docs/08` §6's
date-time picker requirement is unmet.

**Note:** this may be intentional if VFA schedules purely by Gameweek deadline —
see [05-open-questions.md](./05-open-questions.md) Q1. If so, delete the column and
the doc references so it stops looking like an unfinished feature.

### B5 · Player goal/assist entry has no server-side validation
[src/app/admin/matches/[id]/actions.ts:122](../../src/app/admin/matches/[id]/actions.ts#L122)
takes `team_id`, `player_id` and `competition_id` straight from the form and
upserts. `docs/03` §5 states the rule — *"a player's recorded stats must belong to
one of the two teams in the match"* — and `docs/12` §4 repeats it. The UI only
offers players from the two teams, but a crafted request (or a future bulk tool)
can attribute a goal to any player in any competition. Goals are also never
reconciled against the match score.

**Fix:** validate server-side (player's `team_id` ∈ {home, away}, `competition_id`
= match's competition), and consider a DB-level constraint/trigger.

### B6 · Configurable tie-breakers are not configurable
`competitions.tie_breakers` is seeded as `["points","gd","gf","h2h"]` and is
**never read**. The ranking order is hardcoded in
[supabase/migrations/0004_competition_engine.sql](../../supabase/migrations/0004_competition_engine.sql)
(`points desc, goal_diff desc, goals_for desc, h2h desc`), and no admin UI exposes
it. `docs/01` §3.1 promises "additional tie-breakers if required by
administrators"; `docs/01` §4.3 lists "configure tie-breakers" as an admin feature.

Head-to-head itself is implemented but only breaks ties between teams identical on
points **and** GD **and** GF, which matches the documented order — that part is fine.

### B7 · "Apps" on the leaderboards is not appearances
Both stats views count rows in `player_match_stats`, and `savePlayerStat` **deletes**
the row when goals and assists are both zero
([actions.ts:141](../../src/app/admin/matches/[id]/actions.ts#L141)). So "Apps" means
"matches in which this player scored or assisted", not appearances. Displayed as
"Apps" on [/stats](../../src/app/(public)/stats/page.tsx) and `/admin/stats`.

**Fix:** rename the column (e.g. "Matches scored/assisted in"), or drop it, or
start recording real appearances (which is a scope increase — see Q4).

### B8 · Round labels silently disappear on three surfaces
`toPublicMatch` reads `m.rounds`, `m.stages` and `m.competitions.name`, but four of
the six `MATCH_SELECT` constants do not request those relations, and the rows are
cast through `any`, so the loss is invisible to the type-checker:

- [src/app/(public)/competitions/[slug]/page.tsx:13](../../src/app/(public)/competitions/[slug]/page.tsx#L13)
- [src/app/(public)/fixtures/page.tsx:10](../../src/app/(public)/fixtures/page.tsx#L10)
- [src/app/(public)/results/page.tsx:10](../../src/app/(public)/results/page.tsx#L10)
- [src/app/(public)/teams/[slug]/page.tsx:10](../../src/app/(public)/teams/[slug]/page.tsx#L10)

(Only `src/lib/public-queries.ts` and `/schedule` request the full shape.)

Handoff task 9 is therefore only half-delivered. **Fix:** hoist the single
`MATCH_SELECT` from `public-queries.ts` and use it everywhere; delete the `any`
casts so the compiler enforces it.

### B9 · BYE rows render as "Team vs TBD"
Generated BYE rows (`status='bye'`, `away_team_id = null`) are filtered out of
`/fixtures` and the homepage, but **not** out of the competition hub's Fixtures tab
or the team profile's fixtures, where they display as `Team X vs TBD` with a "Bye"
badge. Intended behaviour per handoff task 6 was a *visible, clear* BYE.

**Fix:** render a dedicated BYE row ("Team X — BYE, Round 4") in `MatchCard`
whenever `status === 'bye'`.

### B10 · Competition-format validation fails open
`updateCompetitionConfig` ([actions.ts:67](../../src/app/admin/competitions/[slug]/actions.ts#L67))
and `createStage` ([actions.ts:160](../../src/app/admin/competitions/[slug]/actions.ts#L160))
wrap their rule checks in `if (comp) { … }`. If the lookup fails (RLS hiccup,
deleted row, transient error) the guard is skipped and the write proceeds. Fail
closed instead.

### B11 · `updateCompetitionConfig` clobbers the whole `config` object
[actions.ts:78](../../src/app/admin/competitions/[slug]/actions.ts#L78) replaces
`config` with `{ away_goals, two_legged_ko }`, discarding any other key. Any future
setting silently disappears the next time an admin saves the form. Merge instead.

### B12 · `two_legged_ko` is a decorative setting
It is written by the config form and read by nothing. New knockout matches take
`is_two_legged` from a per-match checkbox, so the competition-level rule has no
effect. Either default new knockout matches from it or remove it from the UI.

### B13 · VPL can still be generated as a single round-robin
`generateRounds` reads `double_round` from the form
([fixtures-actions.ts:89](../../src/app/admin/competitions/[slug]/fixtures-actions.ts#L89));
"double" is enforced only by a hidden input in the UI. Handoff acceptance for task
3 says the admin *"cannot accidentally generate single round-robin for VPL"* —
server-side, they can. **Fix:** derive `doubleRound` from the competition code, not the form.

### B14 · Manual match creation is not blocked for VCL group stages server-side
`createMatch` only special-cases Swiss. Handoff task 4's acceptance ("manual match
creation is not available for VCL group stages") is UI-only. Same function also
never checks that the posted `stage_id` actually belongs to the posted
`competition_id`.

### B15 · Duplicate "Generate fixtures" buttons on VCL group stages
In [stages-manager.tsx](../../src/app/admin/competitions/[slug]/stages-manager.tsx),
`competitionCode === "VCL" && stage.type === "group"` renders the group-specific
button, and `canGenerateFixtures("VCL","group")` renders the generic one too — two
buttons that do the same thing, with different labels and warnings.

### B16 · Gameweek data-integrity gaps
`competition_weeks.number` has no unique constraint and `createWeek`/`updateWeek`
never check for duplicates or that `deadline >= start_date`
([weeks/actions.ts](../../src/app/admin/weeks/actions.ts)). Deadlines are displayed
but never enforced or warned about anywhere in the product.

### B17 · Removing a participant leaves their data behind — fixed
Was: deleting the `competition_teams` row left the club's matches, group place
and standings row behind, so a non-participant kept appearing in tables and
fixtures.

Both halves are now in `setParticipants`: a club with matches in the
competition is refused by name ("already has 6 fixtures — delete those first"),
and one without has its group place cleared along with its entry. The refusal is
per club rather than per submission, so removing eight clubs of which one has
fixtures saves the other seven and says which one stayed.

---

## C · Security & operations (P1–P2)

### S1 · Hardcoded admin credentials in the repo
[scripts/seed-admin.mjs:38](../../scripts/seed-admin.mjs#L38) contains
`admin@vfa.com` / `Vfa1234efootball` in plain text, committed. If this account is
ever created on production with that password, the platform is open.
**Fix:** read from env/CLI args, fail if absent, and rotate the credential now if
it was ever used on a real project.

### S2 · Supabase Auth is at defaults, contradicting the spec
[supabase/config.toml:176](../../supabase/config.toml#L176): `enable_signup = true`,
`minimum_password_length = 6`, `password_requirements = ""`. The blueprint says
**no public signup** (`docs/02` §1) and a real password policy (`docs/12` §1).
Local config and the hosted project's Auth settings both need to be set
(signup off, min length ≥ 8, complexity on).

### S3 · No rate limiting on login or mutations
`docs/12` §4 requires it. Nothing exists at the app layer.

### S4 · No error tracking / uptime monitoring
`docs/09` §8 and `docs/10` §9 want it before launch. Not present.

### S5 · Export payload is broad
`exportSeason` includes `teams`, `players`, `managers` and `news` alongside
competition data, which is correct for a backup but makes the file sensitive
(`docs/12` §6). It is generated on demand and never stored — good. Worth a note in
the UI that the file contains personal-ish data.

---

## D · Performance & architecture (P2)

### P1 · Everything is dynamic; the specified caching layer does not exist
Build output: 28 of 31 routes are `ƒ` (server-rendered per request). `docs/10` §1
requires SSR/**ISR** with revalidation on data change. There are no `revalidate`
exports, no `use cache`, and no cache tags; admin actions revalidate only admin
paths (plus `/news` and `/` for news). Today this means correct-but-slow; the day
someone adds caching, results will go stale because the revalidation strategy was
never built.

### P2 · Standings pages issue N+1 queries
[/standings](../../src/app/(public)/standings/page.tsx) loops competitions → stages
→ groups with an `await` per table, and each `getStandings` call runs
`getFormGuides`, which **fetches every played match** in the competition and filters
in JavaScript ([public-queries.ts:104](../../src/lib/public-queries.ts#L104)). The
competition hub does the same. Fine at 12 teams; it will not stay fine.

### P3 · Brand logos are 1.3–2.1 MB PNGs
`public/logos/` totals ~11 MB for six files. `next/image` resizes them at request
time, so users are protected, but build/deploy weight and image-optimisation cost
are not. Re-export at display size (and as WebP/AVIF).

### P4 · Unbounded list queries
`/results`, `/fixtures`, `/admin/players`, `/admin/teams` and the stats views load
every row with no pagination. Supabase's default `max_rows = 1000` becomes a
silent truncation ceiling as the season fills up.

### P5 · Five raw `<img>` tags bypass image optimisation
News covers (list, homepage, article) and player photos use `<img>` with
eslint-disable comments — no optimisation, no dimensions, so they are also the most
likely source of CLS on those pages.

---

## E · Documentation drift (P2)

| Doc | Drift |
|---|---|
| `docs/07-roadmap.md` | Claims M1 media upload done (it is not) and M5 export/reset outstanding (it is done). Testing track claims nothing. |
| `docs/03-database-design.md` | Missing `matches.next_slot` and the `swiss` stage type; still describes `scheduled_at` as a live field. |
| `docs/09-environment-devops.md` | Names `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`; the code uses `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SECRET_KEY`. |
| `docs/06-ui-ux-structure.md` | Lists `/dashboard/team`, `/dashboard/squad`, `/admin/matches` — none exist. |
| `docs/05-api-design.md` | Describes REST endpoints; the implementation is server actions only. Fine, but say so explicitly. |
| `docs/00-overview.md` | "M0–M4 complete, M5 remains" — see above. |

### E1 · Terminology is still mixed
`/admin/matches/[id]` shows "Week 1 — …" in the Gameweek selector; the public nav
calls it "Schedule" while the page heading says "Gameweek schedule"; the DB and
code use `competition_weeks`/`week_id` throughout. Pick one user-facing word
("Gameweek") and finish the pass.
