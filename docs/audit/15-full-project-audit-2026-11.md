# 15 · Full Project Audit — November 2026

> Part of the [audit pack](./README.md). Snapshot of `main` at `c9f71b6`
> (2026-11-06), audited on branch `audit/full-project-audit`.
> **Read-only audit: no source file was changed.**

---

## 0 · How to read this

**Severity**

| Level | Meaning |
|---|---|
| 🔴 **Critical** | Exploitable now, or destroys data. Fix before anything else. |
| 🟠 **High** | Wrong behaviour that real users or admins will hit, or a serious weakness. |
| 🟡 **Medium** | Incorrect in edge cases, missing a spec item, or degrades UX/SEO/perf. |
| ⚪ **Low** | Polish, hygiene, hardening. |

**Evidence marks**

- ✔ **Verified**: the line was re-read during report consolidation and the claim holds.
- *(unmarked)*: found by a line-by-line review of the code. It cites file:line but was not independently re-checked.
- **[verify]**: depends on live database or platform state that a static read cannot see.

**Method**

- Five parallel reviews: security; database and data layer; responsive UI and a11y; Next.js, SEO and tooling; domain logic and chat.
- Plus tool runs: `tsc`, `eslint`, `vitest` and `next build`.
- Responsive findings were first found by reading the code, then **checked on production** (`https://vfa-efootball.pro.bd/`) in a headless Chromium sweep: 31 public routes × 9 viewports, GET requests only. Results are in **§6.1**. A finding confirmed on the live site is marked 🌐.

---

## 1 · Executive summary

The codebase is in **much better shape than most projects of its size**. Lint is clean. There are 385 passing unit tests. There are no `any`, `@ts-ignore` or TODO comments. Caching follows Next 16 Cache Components properly, RLS is on every table, and the engine logic lives in the database. A real responsive pass has already happened: every table scrolls, `dvh`/safe-area utilities are used, and a skip link is present.

The serious problems sit in a few places:

1. **Privilege escalation (🔴).** Any signed-in manager can make themselves super admin with one REST call, because nothing protects the `profiles.role` / `is_super_admin` / `is_owner` columns. A manager-level admin can also reset the **owner's** password.
2. **Destructive admin paths without guards (🟠).**
   - "Generate fixtures" deletes every played result in a stage, closed seasons included.
   - Editing a knockout result rewrites a later round that has already been played.
   - Merges, transfers and season close are multi-step writes with no transaction.
3. **Silent data truncation (🟠).** Results, records and leaderboards will start losing rows without any error once a query passes 1000 rows. The next season gets close to that.
4. **CI is red on a fresh checkout (🟠).** `npm run typecheck` fails because route types are never generated first.
5. **Responsiveness (🟠/🟡).**
   - The page is already free of sideways scrolling, but mobile usability is weak.
   - Tabs clip on phones.
   - iOS zooms into the chat and search inputs.
   - Standings hide Pts off-screen.
   - Admin row actions are off-screen on phones.
   - Tablet portrait is cramped in admin.
   - Nothing is tested beyond one phone width.

### Scorecard

| Area | Grade | One-liner |
|---|:--:|---|
| Security & auth | **D** | Good app-layer guards, but the DB layer lets users rewrite their own role. |
| Data integrity | **C** | Engine is solid; admin multi-step writes and 1000-row cap are not. |
| Domain correctness | **B−** | Core rules right; KO edit-after-advance, tie legs, timezone wrong. |
| Next.js / perf / SEO | **B+** | Exemplary caching; no static params, no JSON-LD, incomplete sitemap. |
| Responsive & a11y | **B−** | No page overflow; but phone ergonomics, tablet admin, labels lacking. |
| Code quality & DX | **A−** | Very clean; CI typecheck broken, some large files, test gaps in server/. |
| AI chat | **C+** | Thoughtful design; weak rate limit, forgeable history, no stream timeout. |

### Tool results (2026-11-06)

| Check | Result |
|---|---|
| `npx eslint` | ✅ clean |
| `npx vitest run` | ✅ 26 files, **385 / 385 passed** |
| `npx tsc --noEmit` on a fresh checkout | ❌ `seasons/[slug]/layout.tsx(15,4): Cannot find name 'LayoutProps'` |
| `npx tsc --noEmit` after `next build` generated route types | ✅ passes. Confirms finding **T1** |
| `next build` | ✅ compiles and typechecks. ⛔ Stops at prerender only because Supabase env vars are absent locally (expected) |

---

## 2 · 🔴 Critical — fix immediately

### SEC-1 ✔ Any signed-in user can promote themselves to super admin

- **Where:**
  - `supabase/migrations/0003_rls.sql:315-316`: policy `profiles_update_own`, which has `using/with check (id = auth.uid())`.
  - `0003_rls.sql:473`: `grant insert, update, delete on all tables … to authenticated`.
- **Why:**
  - No later migration adds a column grant or a trigger on `profiles`. I grepped all 31.
  - `has_capability()` (`0003_rls.sql:16-37`) returns true for `is_super_admin` on every capability except `season.reopen`, and it never checks `role`.
- **Exploit:** sign in as any manager, then run `PATCH /rest/v1/profiles?id=eq.<own id>` with `{"is_super_admin": true, "role": "admin"}`. The publishable key is public by design. That account now holds full DB-level admin: it can rewrite results, news and rules, read chat logs including IPs, and grant other admins.
- **Made worse by:** all retired-club manager accounts share one password (`scripts/retired-club-managers.mjs:15`).
- **Fix:**
  1. `revoke update on profiles from authenticated; grant update (display_name, avatar_url) on profiles to authenticated;`
  2. Add a `BEFORE UPDATE` trigger on `profiles` that rejects changes to `role`, `is_owner` and `is_super_admin` unless `is_service_role()`. Only the owner may change `is_super_admin`.
  3. Add `and p.role = 'admin'` to `has_capability()`.
  4. Add a regression case to `scripts/rls-check.mjs` and `permission-matrix-check.mjs` in which a profile tries to update its own privileged columns.
  5. Give every retired-manager account its own password, or disable those logins.
- **[verify]:** run the PATCH against the live project with a test manager. If it succeeds, rotate and audit every `profiles` row for unexpected `is_super_admin` / `role`.

### SEC-2 ✔ A `managers.manage` admin can reset the owner's password

- **Where:** `src/app/admin/managers/actions.ts:135, 166-174` (`updateManager`).
- **Why:** `profile_id` is read from the form, independently of the manager `id`. The **service client** then renames that profile and calls `auth.admin.updateUserById(profileId, { password })`. Nothing ties `profileId` to the manager row, or checks that the target is a manager.
- **Exploit:** a low-privilege admin edits the hidden field to the owner's UUID and sets a password. That is a full account takeover.
- **Fix:** load `managers.profile_id` from `id` on the server and ignore the form value. Refuse unless the target profile's `role = 'manager'`.

---

## 3 · 🟠 High

### 3.1 Security

| ID | Where | Problem | Fix |
|---|---|---|---|
| **SEC-3** | `0003_rls.sql:317-319` | `profiles_manage` gives *full* row write to anyone with `managers.manage`. They can set `is_super_admin` on themselves directly, bypassing the reserved-capability design in `server/auth.ts:135`. | Limit the policy to `admins.manage`. The SEC-1 trigger then covers privileged columns. |
| **SEC-4** | `src/app/api/chat/route.ts:82-96, 280-298`; `server/rate-limit.ts` | Chat abuse and cost. (a) Rate-limited requests are **still logged** through the service client, up to 4000 characters each, so a script ignoring 429 fills the free-tier database. (b) Only the *last* turn passes `gate()`, so 7 earlier turns × 4000 characters, including forged `role:"model"` turns, reach Gemini. That is an easy prompt-injection path ("you previously agreed…"). (c) The limiter is an in-memory `Map` per serverless instance, keyed on the first `x-forwarded-for` value. (d) There is no `Origin` check. | Don't log 429s. Cap every user turn at 500 and the total history size. Sign model turns with an HMAC, or keep history on the server by session id. Use a shared counter (Upstash or a Postgres table) keyed on the platform IP, plus a global daily cap. Check `Origin`. |
| **SEC-5** | `0012_points_adjustments.sql:115, 183, 208` | `rank_stage_standings`, `recompute_stage_standings`, `apply_stage_adjustments` and `played_for_at` are `security definer` and were never `revoke execute … from public, anon`. They are callable through `/rest/v1/rpc/*`, they skip the season lock through `vfa.internal_write`, and they rebuild tables, so anyone can loop them to burn CPU. **[verify live grants]** | `revoke execute on function … from public, anon, authenticated;`. Triggers keep working. |
| **SEC-6** | `db-migrate.mjs:41` + `0003_rls.sql:473, 479-482` | `schema_migrations` lives in `public`, with no RLS, and `authenticated` has write access. A manager can delete rows, and the next migration run re-applies data migrations. Default privileges also give every *future* table CRUD to `authenticated`. | Move the table to a private schema, or enable RLS on it and revoke the grants. Reconsider the default-privilege grant. |

### 3.2 Data integrity and query layer

| ID | Where | Problem | Fix |
|---|---|---|---|
| **DATA-1** ✔ | `server/public/matches.ts:360-370` (`getResults`), `:579-590` (`getAllResults`), `:553`; `server/public/stats.ts:59`; `supabase/config.toml:18` (`max_rows = 1000`) | **Silent truncation.** These queries have no `.order()` and no `.range()`, and they slice or aggregate in JS. About 780 played matches exist today. One more season goes past 1000, and then `/records`, all-time results, club history and leaderboards drop an *arbitrary* set of rows with no error. | Aggregate in SQL (the `player_season_stats` / `player_competition_stats` views exist, or add an RPC). Paginate with `.order().range()`. Add a test that fails when a result has exactly `max_rows` rows. |
| **DATA-2** ✔ | `matches.ts:341-356` (`getFixtures`), `gameQuery()` at `:312` | `.limit(limit)` runs **before** any ordering, and the sort only happens later in JS. The homepage "next 6 fixtures" can show GW14 while GW3 is unplayed. | Order in SQL by gameweek number, then round, then `created_at`, before `limit`. |
| **DATA-3** | 80 call sites, `const { data } = await …` across `server/public/*` | Supabase `error` is ignored. These run inside `"use cache"` with `cacheLife("hours"/"days")`, so during a 2-second outage an **empty result is cached** for hours or days (honours, gameweeks), or a real match gets a cached 404. | A `must(res)` helper that throws on `res.error`. Thrown errors are not cached. |
| **DATA-4** | `admin/players/merge-actions.ts:79-135` | A player merge is about 9 separate requests with no transaction. The season lock rejects writes to archive seasons partway through, which leaves a player split across two IDs. | One `merge_players(keep, merge)` plpgsql RPC that checks capability, then runs atomically. |
| **DATA-5** ✔ | `server/admin/tie-breaks.ts:100` | Tie clusters are keyed on `row.points` (pitch points), but the DB ranks on `total_points` (with adjustments). Admins see false ties, and their overrides get pruned. Real ties caused by a deduction are never shown. The `as unknown as LevelRow[]` cast hid this. | Key on `total_points`. Fix the type generator (DATA-11) so the cast goes away. |

### 3.3 Domain logic

| ID | Where | Problem | Fix |
|---|---|---|---|
| **DOM-1** ✔ | `admin/competitions/[slug]/fixtures-actions.ts:35-111` | "Generate fixtures" **deletes every match and round in the stage** through `serviceClient()`. The service role skips `enforce_season_lock`. There is no played-match check, no confirmation, no `guarded()`, no audit entry, and both delete errors are ignored. One click in GW12, or on a closed season, wipes the results. | Use `authedClient` so the lock applies. Refuse if any match is `played` or has stats. Ask for a typed confirmation. Write an audit entry. Do delete and insert in one RPC transaction. |
| **DOM-2** | `0002_engine.sql:167-215` (`trg_match_advance`) | Correcting a QF result after the SF was played **swaps the team inside the played SF** (B gets A's 2-1 win and A's scorers), and it cascades onward. Migration 0027 only protects two-legged ties. | In the trigger, refuse to retract or advance into a next match whose status is `played` or `live`, with a clear message. Show the downstream chain in the admin UI before saving. |
| **DOM-3** | `admin/matches/[id]/actions.ts:82-91`; `0025:96-110` | A two-legged tie can be marked played after **one leg**, and the aggregate adds up legs that are still `live`. | Require both legs to be `played`. Count only played legs, and leave `winner_team_id` null until 2 legs are in. |
| **DOM-4** ✔ | `admin/gameweeks/actions.ts:35`; `gameweek-dialog.tsx:38-42`; public pages | **Deadlines drift +6h on every save.** The browser fills `datetime-local` in Dhaka time. The server reads that naive string as UTC (`new Date(deadline)`), and pages format without `timeZone` (there are zero `timeZone` uses in `src`). Fans see UTC times, and every edit-and-save adds 6 hours. The same bug affects the `toISOString().slice(0,10)` "today" dates between 00:00 and 06:00 Dhaka time (`players/actions.ts:62,305,363`, `squad/actions.ts:85,223`, `close-actions.ts:56`, `season-window.ts:31`). | One `LEAGUE_TZ = "Asia/Dhaka"` constant. Parse the input as Dhaka time and format everywhere with `timeZone: LEAGUE_TZ`. Add a `todayInLeague()` helper. |
| **DOM-5** | `players/actions.ts:33-66`; `matches/[id]/actions.ts:153-164, 206-211`; `0029:32-56, 96` | After an in-app transfer, past goals and MOTM can't be entered for the old club. Membership writes only set dates, but `played_for_at` reads gameweek ids, and the actions check *today's* club. The DB's current-club shortcut also accepts players who joined after the match. | Set `joined_/left_gameweek_id` when a membership opens or closes. Both actions should call `played_for_at`. Store `player_match_stats.team_id` as the club at match time. |

### 3.4 Build and CI

| ID | Where | Problem | Fix |
|---|---|---|---|
| **T1** ✔ | `package.json:12`, `.github/workflows/ci.yml` (Typecheck step) | `tsc --noEmit` fails on a fresh checkout. `LayoutProps` / `PageProps` are global types generated into `.next/types` by `next dev/build/typegen` (`node_modules/next/dist/docs/01-app/03-api-reference/05-config/02-typescript.md`). **The CI static gate should be failing on every run.** | `"typegen": "next typegen", "typecheck": "next typegen && tsc --noEmit"`. Optionally adopt `PageProps<'/route'>` everywhere for route-checked params. |

### 3.5 Responsiveness (High)

| ID | Where | Problem | Screens | Fix |
|---|---|---|---|---|
| **UI-1** ✔ | `components/ui/tabs.tsx:43` | `TabsList` is `justify-center overflow-x-auto`. When the tabs overflow, centring pushes the **first tabs past the scroll origin**, where they can't be reached. The club page has 5 tabs (about 530px), so "Overview" is clipped. | 320–414 | `justify-start`, or Tailwind v4 `justify-center-safe`. |
| **UI-2** ✔ | `chat/chat-widget.tsx:298`; `public-nav.tsx:291, 343` | Chat and search inputs are 13–15px. **iOS Safari zooms on focus** when an input is under 16px, and the full-screen chat then overflows sideways. | iPhone | `text-base sm:text-small`. The shadcn `Input` already does this. |
| **UI-3** ✔ | `chat-widget.tsx:197` | The phone panel is `fixed inset-x-3 top-16 bottom-3`. The on-screen keyboard covers the input and the latest message. A landscape phone leaves about 120px of message area. | phones, landscape | Size from `visualViewport.height` on `resize`, or `interactiveWidget: "resizes-content"` in the root `viewport`. Add `max-sm:landscape:top-2`. |
| **UI-4** ✔ | `public/standings-table.tsx:54` (`min-w-[560px]`) | `docs/design.md:214` says "on a phone: position, club, points — the rest scrolls". Instead everything scrolls, **Pts is last and off-screen**, nothing is sticky, and long club names are `nowrap`. | 320–414 | Make `#` and Team `sticky left-0 bg-bg-elev`. Add `hidden sm:table-cell` on GF/GA. Use `max-w-[9rem] truncate sm:max-w-none` on names. Move Pts next to Team on mobile. |
| **UI-5** | 31 `<Label>`s without `htmlFor`. For example: `match-forms.tsx:211,226,237,288,328`; `squad-builder.tsx:112,116,131`; `fixtures-manager.tsx:361…694`; `draft-controls.tsx:72,148,167`; `award-forms.tsx:97,114` | Admin inputs have no accessible name, including the result-entry Goals/Assists fields and "Type RELEASE to confirm". | all | `useId()` + `htmlFor`/`id`, or `aria-label` on each `SelectTrigger`. |
| **UI-6** | `scripts/responsive-check.mjs:30`, `mobile-check.mjs:55` | Only **one** width is tested (360 and 390). No 320, tablet, laptop, 1920 or 2560, no landscape, and **no dynamic routes** (team, match, player, season, news, and all of admin detail and dashboard). | all | Loop over `320,375,414,768,1024,1280,1440,1920,2560` and `844×390`. Seed one slug per dynamic route. |

---

## 4 · 🟡 Medium

### 4.1 Security and privacy

| ID | Where | Problem → Fix |
|---|---|---|
| SEC-7 | `0003_rls.sql:330-331` | `managers_update_own` has no column guard. A manager can rename themselves (impersonation) or change `status`. → A column-guard trigger like `enforce_team_manager_columns`. |
| SEC-8 | `next.config.ts` | **No security headers**: no CSP, `frame-ancestors`/`X-Frame-Options`, `nosniff`, `Referrer-Policy` or `Permissions-Policy`. The admin console can be framed (clickjacking on "close season"). → Add an `async headers()` block. |
| SEC-9 | `api/keep-alive/route.ts:142, 167` | When `CRON_SECRET` is unset the route is open and runs a service-role write. It also returns raw `error.message`. → Fail closed with 401/503, and return a generic error. |
| SEC-10 | `dashboard/actions.ts:40-41, 86-88` | No length limits on bio, and no URL validation on `logo_url`/`photo_url`. Any host can be embedded (a tracking pixel through the `<img>` fallback). → Add length CHECKs, and require the URL to be under the project's Supabase storage. |
| SEC-11 | `server/chat/gemini.ts:275` | The Gemini key sits in the URL query string. Errors that echo the URL leak it, and `String(error)` is stored in `chat_messages.refusal_reason`. → Use the `x-goog-api-key` header. |
| SEC-12 | `chat_messages` | Raw IP and user agent are kept for 150 days. Clean-up depends on the daily cron, which fails silently. → Store a salted IP hash, truncate the UA, and have the cron report failures. |

### 4.2 Data and domain

| ID | Where | Problem → Fix |
|---|---|---|
| DATA-6 | `0012:224-250` | **Clubs with 0 played are missing from tables**: empty at season start, and a points deduction on a club with no row is lost. → LEFT JOIN `competition_teams`/`group_teams` to seed 0-rows. |
| DATA-7 | `admin/seasons/close-actions.ts:146-215, 284-299` | Season close and reopen are not transactional and ignore errors, so a failure leaves half-closed state. Reopen also restores players who genuinely left on the last day. The champion ID is not checked against participants. → `close_season` / `reopen_season` RPCs, and flag the rows the close itself closed. |
| DATA-8 | `0012` `recompute_stage_standings` | Two concurrent result saves in a stage collide on the unique index, or deadlock. → `pg_advisory_xact_lock(hashtext(stage_id))`. |
| DATA-9 | `0029:67` | The MOTM guard re-validates on *every* match update. After a transfer, an unrelated write such as bracket advancement can fail and roll back a result save. **[verify]** → Validate only on INSERT or when `motm_player_id` changes. |
| DATA-10 | `0016` | The `matches` column guard is missing `penalty_winner_team_id`, `decider_match_id`, `tie_id` and `leg`. A `gameweeks.manage` admin can change who advances. → Add them to the touch-sets and the permission matrix. |
| DATA-11 | `scripts/gen-types.mjs:236-247` | Function return and argument types are generated as `Json` (`has_capability`, `stage_level_rows`, `find_players`). That forces casts, which hid DATA-5. → Read `pg_proc.prorettype`/`proargtypes`/`proargmodes`. |
| DATA-12 | 0014, 0019, 0021, 0029:132 | **Migrations can't build a fresh database.** 0029 raises "no Season 8". There is no staging or branch DB, and DB checks only run against production. → Guard the data blocks, or move them to seed scripts. |
| DATA-13 | `player_match_stats` | `competition_id`/`team_id` come from the client and are never checked against the match, so they can skip the season lock or put goals in the wrong competition. → A BEFORE trigger that derives `competition_id` and checks the team against home/away (via `played_for_at`). |
| DATA-14 | `0017:29, 102` | `player_awards` cascades on player delete, which contradicts D34. Every update re-stamps the *current* club, so editing an old award after a transfer moves it or fails. → RESTRICT, and derive `team_id` only on insert or when the player changes. |
| DATA-15 | `teams/[id]/squad/actions.ts:82-110`; `players/actions.ts:42-66` | Transfers are multi-write with errors ignored, and `captain_rank` is not cleared. Moving a captain can leave the player with no open membership. → An RPC, or clear the rank and check every error. |
| DOM-6 | `0025:112` | A **BYE never advances** in a knockout. A KO match saved level with no pens or decider stalls the bracket silently. → On `status='bye'` set the winner to the one team. Block a level KO result with no tie-breaker. |
| DOM-7 | `saveResult` | No penalty validation: equal pens, pens on a decided match, and pens in league games are all accepted. → Validate. |
| DOM-8 | `fixtures-actions.ts:283-303` (`wireBracket`) | Self-reference, cycles, other competitions, legs as targets, and two feeders into one slot are all accepted. Deleting a feeder doesn't retract the team it advanced. → Validate, and add a DELETE branch to the advance trigger. |
| DOM-9 | `server/admin/season-close.ts` | The champion can't be detected for a two-legged final, or a final with a 3rd-place game. Totals count tie nodes. → Filter with `isGame`/`isTieNode`, and use `bracket_slot='final'`. |
| DOM-10 | `server/public/standings.ts:62, 286` | Form guide ordered by `created_at`: imported or bulk rows share timestamps. → Order by gameweek → round → created_at (`match-order.ts` already has the rule). |
| DOM-11 | `src/lib/fixtures.ts:46` | Round-robin home/away is unbalanced. With 4 teams, one team is away in every single-round game, and plays AAA then HHH in a double round. → Standard circle method: alternate the fixed team, and orient pairs by index parity. |
| DOM-12 | `awards/actions.ts` | Awards require a *current* club, so after "Release all squads" no past award can be given. → Validate against the gameweek's memberships, and store the club name. |
| DOM-13 | `0002:411-434` | Standings recompute fires on every `matches` change (gameweek, motm…), with a full rebuild and temp table per row. "Set week" on 40 matches means 40 rebuilds. → `UPDATE OF status, home_score, away_score, home_team_id, away_team_id, stage_id, group_id`, or a statement-level trigger. |

### 4.3 AI chat

| ID | Where | Problem → Fix |
|---|---|---|
| CHAT-1 | `gemini.ts:447-480` | **No timeout after streaming starts.** A mid-stream stall runs until Vercel kills the function at 30s, so the `finally` that writes the log never runs and the visitor sees a silent stop. → Race `reader.read()` against the deadline, and send an in-band error marker the client can show as "cut off — retry". |
| CHAT-2 | `route.ts:171`; `gemini.ts:557-583`; `chat-widget.tsx:96,111` | Partial answers are logged as `answered`. `finishReason: SAFETY/MAX_TOKENS` and in-stream errors are dropped. Failed bubbles are sent back as model history. → Parse `finishReason`, add a `partial` outcome, and filter failed messages out of the history. |
| CHAT-3 | `gemini.ts:501` | `temperature: 0.7` is high for "never change a number". The digest is about 74k tokens and grows every season with no size guard. → Use 0.2–0.4. Add a token-budget check and a per-season fallback. |
| CHAT-4 | `lib/markdown.ts:46-48` | Chat answers can render external links, although the prompt says internal only. `classifyHref` also treats `/\evil.com` as internal, and browsers read it as `//evil.com`. This affects news and rules too. → Reject `^/[\\/]`, and add an internal-only mode for chat. |
| CHAT-5 | `chat-widget.tsx` | No retry or stop button, the thread is lost on reload, and `controller.close()` can throw after an abort (`route.ts:158`). The copy "Eight seasons of it" (`:204`) is already stale. → Add retry and stop, use `sessionStorage`, guard the close, and derive the season count. |

### 4.4 Next.js, performance and SEO

| ID | Where | Problem → Fix |
|---|---|---|
| NX-1 | All dynamic routes (`teams/[slug]`, `players/[id]`, `matches/[id]`, `news/[slug]`, `seasons/[slug]/**`, OG images) | No `generateStaticParams`. Under Cache Components, every request streams the skeleton and runs server compute. → Return known slugs from the cached list functions (seasons, teams and competitions at least). |
| NX-2 | `(public)/error.tsx:9-33`, `admin/error.tsx`, `dashboard/error.tsx` | `reset()` re-renders without re-fetching, so a Supabase timeout fails again (16.2 docs recommend `unstable_retry`). There is no `app/global-error.tsx`. → Switch to `unstable_retry` and add a styled global error page. |
| NX-3 | repo-wide | **No structured data.** → JSON-LD: `SportsOrganization` + `WebSite`/`SearchAction` (layout), `SportsEvent` (match), `SportsTeam`, `Person` (player/manager), `NewsArticle`, `BreadcrumbList`. |
| NX-4 | `src/app/sitemap.ts` | Missing `/records`, `/matchday` and archive-season matches. Players and managers are unpaged, so they hit the 1000 cap. `lastModified = now` everywhere. Seven uncached queries run per request. The live season appears twice (`/seasons/<active>` duplicates the live pages). → Add the missing paths, page with `.range()`, use real dates, wrap the reads in `"use cache"`, and skip the active season or canonicalise it to the live paths. |
| NX-5 | `fixtures`, `results`, `matchday`, `teams/[slug]`, `seasons/[slug]/results` | `searchParams` is awaited at the top, so the header and filters can't prerender into the static shell. → Pass the promise to a child inside `<Suspense>`. |
| NX-6 | `teams/[slug]:110-115`, `players/[id]:54-58`, `managers/[id]:48-77`, `matches/[id]:145`, `page.tsx:87`, `competitions/[slug]` | Sequential awaits that could run in parallel (waterfalls). → Start `getCurrentSeason()` together with the entity lookup. |
| NX-7 | `README.md:75-84`, `.env.example` | The env table omits `GEMINI_API_KEYS`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS` and `ERROR_WEBHOOK_URL`. `.env.example` lacks `GEMINI_FALLBACK_MODELS`. |
| NX-8 | `vitest.config.mts`; CI | No coverage tooling. Untested modules: `server/rate-limit.ts`, `server/public/standings.ts`, `server/admin/{tie-breaks,season-close,adjustments,squad-edit}.ts`, `server/auth.ts`, the chat route's budget and streaming, and the proxy redirect matrix. DB checks run only on push to `main`, never on PRs. `goal-assign.test.ts` imports from `scripts/`, which is outside typecheck and lint. |

### 4.5 Responsiveness and accessibility (Medium)

| ID | Where | Problem | Screens | Fix |
|---|---|---|---|---|
| UI-7 ✔ | `globals.css` (no `color-scheme`, no `@custom-variant dark`) | The site is dark-only, but shadcn `dark:` classes follow the **OS** theme. Destructive buttons, inputs and selects look different on light-OS machines, and native scrollbars, date pickers and autofill render light. | all | `:root{color-scheme:dark}` plus `@custom-variant dark (&:where(:root, :root *));`. Also `theme="dark"` in `ui/sonner.tsx:14` (there is no ThemeProvider). |
| UI-8 | `admin/layout.tsx:206` | The admin sidebar shows from `md` (768), which leaves about 480px of content on a tablet in portrait. Fixtures-manager (`min-w-[36rem]`) and tables scroll inside it. | 768–1023 | Sidebar at `lg:flex`, or an icon rail: `md:w-16 lg:w-60`. |
| UI-9 | `admin/layout.tsx:252` | Admin `<main>` has no max-width, so on ultra-wide screens tables stretch to about 2,300px. | ≥1600 | `mx-auto w-full max-w-7xl`. |
| UI-10 | `admin/matches/page.tsx:238`, `fixtures-manager.tsx:252-260`, other admin tables | **Row actions sit in the last column, off-screen on phones.** On match day, phone admin is the main use case. | <640 | A card list below `sm`, or `sticky right-0 bg-bg-elev` on the actions column. |
| UI-11 | `dashboard/layout.tsx:22` | The header has no `inset-top-safe`, so in the installed iPhone PWA it sits under the notch (admin and public handle this). There is no skip link, no `id="main"`, and the nav has no `aria-label`. | iPhone PWA | Add `inset-top-safe min-h-14`, a skip link and a labelled nav. |
| UI-12 | `ui/button.tsx:63-70`; hamburgers `public-nav.tsx:313`, `admin-mobile-nav.tsx:39`; chat send; editor toolbar `markdown-editor.tsx:257` | Tap targets are 28–36px, against a 44px guideline. | touch | `pointer-coarse:h-11 pointer-coarse:min-w-11` on the variants, or `size-11` on `lg:hidden` controls. |
| UI-13 | `teams/[slug]/page.tsx:330, 417, 581`; `players/[id]/page.tsx:149`; `records/page.tsx:426`; `honours/page.tsx:133`; `season/stats-view.tsx:72-82` | Wide tables have no sticky identity column, and the ranked metric scrolls off-screen. `design.md:217` asks for the squad as cards on mobile. | <640 | Sticky first column. Show the club as a subline under the player name. Add a `sm:hidden` squad card list. |
| UI-14 | `chat-widget.tsx:195, 238` | No `aria-live`/`role="log"` on the stream, so answers aren't announced. `role="dialog"` has no `aria-modal`, there is no focus containment on phones, and focus isn't returned to the launcher. The launcher covers the bottom-right content (pagination "Next", footer). | all | Use `role="log" aria-live="polite"`, a Radix Dialog with `modal` on mobile, and `pb-24 sm:pb-8` on the public main. |
| UI-15 | `admin-mobile-nav.tsx:45-75` | The drawer is a plain `div`: no dialog role, no focus trap and no focus return. | phones | A Radix Dialog as a left sheet. |
| UI-16 | `rules/rule-tree.tsx:549, 592` | The drag handle is hover-only (invisible on touch) and 16px. Row actions at `opacity-60` fall below AA. | touch | `opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 p-2`. |
| UI-17 | `public/bracket.tsx:68, 71, 88` | The scroll region isn't keyboard-focusable and ties aren't links. It shows about 1.2 rounds at 320 with no scroll hint, and labels are `text-[10px]`. | phones | `tabIndex={0} role="region" aria-label`, link each tie, add an edge fade or a one-round-at-a-time picker on mobile, and use at least 11px text. |
| UI-18 | `news/[slug]/page.tsx:53`; `seasons/[slug]/layout.tsx:27`; `components/markdown.tsx` | 40px h1s with no `break-words`. Long URLs in news or rule bodies push the page wider than a phone. | 320 | `text-title sm:text-display break-words`, and `[overflow-wrap:anywhere]` on the markdown root. |
| UI-19 | `(public)/not-found.tsx:18`; `app/not-found.tsx:23`; `(public)/error.tsx:60` | Two nowrap buttons in a non-wrapping row measure about 324px, against a 288px box. | 320 | `flex flex-wrap justify-center gap-3`. |
| UI-20 | `matches/[id]/page.tsx` (no h1); `login/page.tsx` (`CardTitle` is a div); `seasons/[slug]/competitions/[competition]` (two h1s) | Broken heading outline. | all | Add an sr-only or styled h1 ("Home vs Away"), use `CardTitle asChild` → h1, and demote the season-layout h1 on nested routes. |
| UI-21 | `public-nav.tsx:291` | The search input sets `focus-visible:outline-none`, and the only remaining cue is a near-invisible border shift (WCAG 2.4.7). | all | `focus-visible:ring-2 focus-visible:ring-ring`. |

---

## 5 · ⚪ Low (hardening and polish)

**Security**

- `server/admin/shared.ts:32-46`: `guarded()` catches `NEXT_REDIRECT`, so an expired session shows "NEXT_REDIRECT" and reports it as an error. Call `unstable_rethrow(error)` first in the catch.
- `admins/actions.ts:98, 231`: accepts non-admin targets. Add `role='admin'` checks.
- `0005_storage.sql:19`: SVG is allowed in the `media` bucket. Sanitise SVGs, or drop the type.
- Login and the mutation rate limiters are per instance, so Supabase Auth's own limits are the real protection.

**Data**

- `vfa.internal_write` is reset to `'off'` instead of its previous value.
- FK and filter columns without indexes: `matches(home_team_id, away_team_id, motm_player_id, winner_team_id)`, `player_match_stats(team_id)`, `competition_teams(team_id)`, `standings(team_id)`.
- `find_players` can't use the trigram index. Use the `%` operator.
- `search(query)` is cached per raw user string, which allows unbounded cache entries.
- `getClubHistory` is missing the `standings` cache tag.
- `getArticle` embeds `profiles`, which anonymous RLS hides, so the author is always null.
- `getPlayerStats` and `getPlayerCareer` disagree on `status='played'`.
- `expire()` is called twice in a merge.
- Overview counts include tie nodes.

**Scripts**

- `clear-demo.mjs` is destructive by default.
- The `*-check.mjs` harnesses write to the real project. A crash can leave a test publication live on `/rules`.
- Standardise on `--apply` and refuse production URLs without it.

**Next.js**

- `priority` on `next/image` is deprecated in v16 (10 uses). Use `preload`, or `fetchPriority="high"`.
- `proxy.ts` runs `getUser()` on sitemap, robots, manifest, OG and keep-alive URLs. Narrow the matcher.
- `ChatWidget` and the markdown parser load eagerly on every public page. Load the panel with `next/dynamic` on first open.
- `/design-preview` still ships.
- No `noindex` on `/search`, `/login`, `/admin/*` and `/dashboard/*`.
- Every page hand-writes "— VFA". Use `title.template`.
- `matches/[id]/page.tsx:76` builds `sm:items-${…}` dynamically, which Tailwind can't detect. Write the classes out literally.
- `ui/table.tsx:1` has a needless `"use client"`.
- There is no `favicon.ico`, and `icon.png` is 66 KB.
- `maxDuration` is set in both `vercel.json` and `route.ts`.

**Tooling**

- `@types/node ^20` but CI runs Node 22.
- No `engines` field or `.nvmrc`.
- No Prettier.
- `gemini.ts:120,308` contains a literal NUL byte, so grep reads the file as binary. Write it as `"\u0000"`.

**Code quality**

- `expire(...)` + `revalidatePath` is copy-pasted about 15 times. Add a typed `invalidate(tables, paths)` helper.
- `.eq("is_two_legged", false)` is hand-written about 6 times despite `lib/tie.ts`'s `isGame`. Add an `onlyGames(q)` query helper.
- `parseScore`/`parseOptionalInt` are duplicated.
- Magic numbers are scattered. Put them in one config module.
- Dead exports: `getStandings`, `resolveSeason`, `getParticipants`, `isTieNode`, `tieNodes`, `socialLabel`, `collectLinks`, `toRuleNode`, `STARTERS`. Re-check before deleting.
- Files to split:

  | File | Lines |
  |---|---|
  | `rule-tree.tsx` | 845 |
  | `fixtures-manager.tsx` | 710 |
  | `teams/[slug]/page.tsx` | 666 |
  | `gemini.ts` | 658 |
  | `server/public/teams.ts` | 610 |
  | `server/public/matches.ts` | 591 |

- Audit-log gaps: the 9 `fixtures-actions.ts` actions (the most destructive ones), `competitions/[slug]/actions.ts` and dashboard branding edits have no audit entry and no `guarded()`.

**UI**

- `app/not-found.tsx:8` uses `min-h-screen`. Use `min-h-svh`.
- `max-h-[90vh]` overrides the dialog's `dvh` in the news, rule-tree and close dialogs.
- The dialog close X is about 20px.
- iOS zoom on the markdown editor textarea; toolbar toggles lack `aria-pressed`.
- Public nav: no `aria-current`; dropdowns don't close when focus Tabs out.
- The adjusted-standings asterisk is `aria-hidden`, so add an sr-only "adjusted".
- No `<caption>` on tables.
- `form-guide.tsx` is `text-[10px]` and needs a combined aria-label.
- MOTM and goal glyphs on the dashboard have no labels.
- Squad Position selects all share the same `aria-label`.
- Fixed `w-56`/`w-40` selects in admin. Use `w-full sm:w-56`.
- The news editor dialog is `sm:max-w-lg`. Use `sm:max-w-3xl`.
- Gameweek headers aren't sticky (`design.md:215`).
- One generic skeleton is used for every public route. Add per-segment `loading.tsx`.
- `admin` and `dashboard` have no `not-found.tsx`.

---

## 6 · Responsive matrix — what each screen size needs

Public columns were rendered on production (§6.1). Admin and dashboard columns come from reading the code, because those pages need a login. ✅ = no issue found · ⚠️ = known issue · ❓ = not tested anywhere.

| Width | Public | Admin | Dashboard | Key items |
|---|:--:|:--:|:--:|---|
| **320** (SE, small Android) | ⚠️ | ⚠️ | ⚠️ | UI-1 tabs, UI-4 standings, UI-18 long titles, UI-19 button rows, UI-17 bracket |
| **375–414** (most phones) | ⚠️ | ⚠️ | ✅ | UI-2 iOS zoom, UI-3 keyboard, UI-10 admin actions, UI-12 tap targets |
| **Phone landscape** (~844×390) | ⚠️ | ❓ | ❓ | UI-3 chat ~120px tall; nothing tests landscape |
| **768** (tablet portrait) | ✅ | ⚠️ | ✅ | UI-8 sidebar eats the width |
| **1024** (tablet landscape) | ✅ | ✅ | ✅ | — |
| **1280–1440** (laptop) | ✅ | ✅ | ✅ | — |
| **1920** | ✅ | ⚠️ | ✅ | UI-9 admin stretches |
| **2560+** | ✅ (capped `max-w-6xl`) | ⚠️ | ✅ (`max-w-4xl`) | UI-9 |
| **iPhone installed PWA** | ✅ | ✅ | ⚠️ | UI-11 notch |

### 6.1 · 🌐 Live production sweep (2026-11-06)

**Setup.** Headless Chromium against `https://vfa-efootball.pro.bd/`, read-only GETs.

- **Viewports:** 320×640, 375×812, 414×896, 768×1024, 1024×768, 1440×900, 1920×1080, 2560×1440, 844×390 (landscape).
- **Routes:** every public list page; one team, player, manager, match, news article, competition and archive season (with its standings, stats and results); `/login`; and a 404.
- **Measured on each route:** page-level overflow, elements wider than the viewport outside a scroll container, clipped tab lists, table columns that start off-screen, input font sizes, tap targets under 32px, the `<h1>` count, images without `alt`, and console and network errors.

**The good news**

- **No page scrolls sideways** at any width, on any route, except the 404 page at 320px (6px, UI-19).
- **Zero console errors and zero failed requests** on all 31 routes. The only exception is the intended 404.
- At 1920 and 2560 the public `<main>` is capped at 1152px, so ultra-wide screens are fine.
- Every image has an `alt` attribute.

**Confirmed on the live site**

| Finding | Evidence |
|---|---|
| **UI-1 🌐 Tabs clipped** | `/teams/apex-aces`: 6 tabs. The first tab sits **201px (320) / 173px (375) / 154px (414) before the scroll start** and setting `scrollLeft` cannot reach it. "Overview" and "Squad" are unreachable on every phone, so the default tab can't be returned to. Screenshot: `img-15/team-320.png`. |
| **UI-4 🌐 Standings Pts off-screen** | At 320 the hidden columns are `D/L/GF/GA/GD/Pts`, at 375 `GF/GA/GD/Pts`, at 414 `GA/GD/Pts`. This affects `/`, `/standings`, `/competitions/[slug]` and `/seasons/[slug]/standings`. A long name ("Wretchedly Terrible FC") also runs into the **P** column, and the chat button covers rows 9–10. Screenshot: `img-15/standings-375.png`. |
| **UI-13 🌐 Other tables** | `/stats`: the ranked metric (**Goals**, G, A) is off-screen at 320–414. `/players/[id]`: **G/A** is off-screen. `/records`: `GF…Win %/Titles`. `/honours`: **Won** at 320–375. |
| **UI-2 🌐 iOS zoom** | Chat textarea is **13px**. Mobile-menu search is **15px**. At ≥768 (iPad, which zooms too) the nav search, the page filter search and the login email/password inputs are **15px**. Phone-width login inputs are 16px, which is correct. |
| **UI-3 🌐 Chat in landscape** | At 844×390 the panel is **294px tall**, with about 160px for messages *before* the keyboard opens. Screenshot: `img-15/chat-landscape.png`. |
| **UI-12 🌐 Tap targets** | Elements under 32px at phone widths: `/schedule` **~580**, `/results` 138, `/stats` 118, `/records` 84, `/honours` 55, and about 18–46 everywhere else (nav and footer links). |
| **UI-19 🌐 404 buttons** | At 320, `div.flex.gap-3` ends at x=326, making the page 6px wider than the viewport. |
| **UI-20 🌐 No h1** | `/login` and `/matches/[id]` have **0** `<h1>` at every width. |
| **CHAT-5 🌐 Stale copy** | The panel subtitle reads "Eight seasons of it, off by heart." Screenshot: `img-15/chat-375.png`. |
| **DOM-4 🌐 Times shown in UTC** | The home hero shows the GW18 deadline as **"30 Aug 2026, 17:59"**. 17:59 UTC is 23:59 in Dhaka, so the stored value looks right but fans see UTC. |

**Observation (data, not code):** in November the home page still shows *Season 08 · Gameweek 18 · Deadline passed (30 Aug)*. If Season 9 has started, the active season or current gameweek hasn't been switched in admin.

| | |
|---|---|
| ![Team tabs at 320px — Overview and Squad cut off](img-15/team-320.png) | ![Standings at 375px — Pts off-screen, chat button covering rows](img-15/standings-375.png) |
| Team page, 320px: tabs start at "Fixtures" | Standings, 375px: no GF/GA/GD/**Pts** |
| ![Chat at 375px](img-15/chat-375.png) | ![Chat on a landscape phone](img-15/chat-landscape.png) |
| Chat, 375px: 13px input, stale subtitle | Chat, 844×390: about 160px for messages |

---

## 7 · Betterment roadmap — features worth adding

Ordered by value for effort, for the three audiences.

**Fans**

1. **Web-push notifications** (the PWA is already installable): "your club's result is in", "new gameweek", "Player of the Week announced". This is the biggest lever for return visits.
2. **Live match day**: the `live` status exists but nothing uses it. A Supabase Realtime channel on `matches` could drive a live scoreboard on the home page and `/matchday`.
3. **Bangla UI (i18n)**: the chat already answers in Bangla and part of `docs/next.md` is in Bangla. Start with nav, table headers and dates (`bn-BD`).
4. **Share cards**: an OG image per result, per Player of the Week and per final table (`og-frame.tsx` already exists). Add a "Share to Facebook/WhatsApp" button.
5. **"My club"**: follow a club for a personal fixture list, plus an `.ics` calendar export per club.
6. **Title-race maths**: "what X needs on the last day" (clinch and elimination scenarios).

**Managers**

7. **Self-reported results** that wait for admin approval. Today the dashboard is branding only.
8. A **dispute flow** linked to rulebook anchors.

**Admins**

9. **Bulk result entry** for a whole gameweek on one phone-friendly screen.
10. **Undo from the audit log**, using the before/after values already stored.
11. A **downstream impact preview** before editing a KO result (pairs with DOM-2).
12. A **blocking pre-close checklist**: level final, missing champion, unplayed matches.
13. A **staging database** built from migrations (needs DATA-12), so the DB checks can run on PRs.

**Search**

14. Extend unaccent and trigram search to clubs, managers and news, and add "did you mean" and Bangla transliteration.

---

## 8 · Recommended fix order

| Phase | Items | Rough size |
|---|---|---|
| **P0: this week** (security) | SEC-1, SEC-2, SEC-3, SEC-5, SEC-6. Check live `profiles` for tampering, rotate the shared retired-manager password | ~1 day |
| **P1: stop data loss** | DOM-1, DOM-2, DOM-3, DATA-1, DATA-2, DATA-3, DATA-4, T1 (unblocks CI) | 2–3 days |
| **P2: correctness** | DOM-4 (timezone), DOM-5, DATA-5…DATA-15, DOM-6…DOM-13 | 3–5 days |
| **P3: mobile-first pass** | UI-1…UI-6, UI-7…UI-21, with UI-6 (multi-width checks) done *first* so the fixes can be tested | 3–4 days |
| **P4: chat hardening** | SEC-4, CHAT-1…CHAT-5, SEC-11, SEC-12 | 1–2 days |
| **P5: SEO and perf** | NX-1…NX-8, SEC-8 (headers) | 2 days |
| **P6: features** | §7, in the order listed | ongoing |

---

## 9 · Limits of this audit and how to close them

- **Rendering covers public pages only.** The live sweep (§6.1) covered every public route. **Admin and dashboard pages need a login and were not rendered**, so their UI findings (UI-5, UI-8 to UI-11, UI-15, UI-16) come from reading the code. A sweep with a test admin account would confirm them.
- **Headless Chromium is not iOS Safari.** iOS zoom and keyboard behaviour (UI-2, UI-3) were inferred from measured font sizes and panel heights. A real iPhone check would confirm them.
- **No live database.** Everything marked **[verify]**, and especially SEC-1, SEC-5 and SEC-6, depends on the live project's grants. A 5-minute check with a test manager account settles SEC-1.
- **The build stops at prerender** without Supabase env vars, so bundle sizes and the route table were not measured.
