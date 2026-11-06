# 17 · Deploy Runbook — November 2026 Fixes

> Part of the [audit pack](./README.md). Covers branch `fix/audit-2026-11`, which implements
> [16-fix-plan-2026-11.md](./16-fix-plan-2026-11.md). **Nothing in this branch has
> touched the production database.** All 17 new migrations were tested only in an
> in-memory Postgres (`npm run test:db`).

**Order matters.** The new app code reads tables, views and functions that only
exist after migrations 0032–0048. If you deploy the code first, the honours pages,
squad moves, match pickers and `next build` itself will fail. Follow the steps in order.

---

## 0 · Before you start (10 min)

- [ ] **Take a backup.** In the Supabase dashboard go to **Database → Backups** and make a fresh backup, or run `pg_dump` with the DB connection string. You have a single database, so this is the only way back.
- [ ] **Pick a quiet time,** in Bangladesh daytime, not between 00:00 and 06:00 Dhaka.
- [ ] Get the **database connection string**: Supabase → Project Settings → Database → Connection string (URI), project `codumhpwmlmweptbessv`. Put it in `.env.local` as `SUPABASE_DB_URL` for this session only, and remove it afterwards.
- [ ] Read-only pre-checks already done against production on 2026-11-06. No existing row is affected by the new rules:
  - `player_match_stats`: 847 rows, with 0 rows whose competition or club disagrees with the match.
  - Every league table already has one row per club.
  - 0 bye rows, and no `next_match_id` links.
  - All club logos are in our own Storage; manager photos are in Storage or empty; player photos are all empty.
  - The longest bio is 15 characters.

## 1 · Check who holds admin rights (5 min, read-only)

This is the audit's Task 0.5, which only you can do.
Run this in the Supabase **SQL editor**:

```sql
select id, display_name, role, is_owner, is_super_admin
from profiles where role = 'admin' or is_owner or is_super_admin;

select profile_id, capability, granted_at from admin_capabilities order by granted_at desc;
```

- [ ] Every row should be someone you expect. Migration 0032 removes privileges from any profile that isn't `role = 'admin'` (the owner is always kept). So a **manager** who somehow holds `is_super_admin` or capability rows will lose them. That is the intended fix.
- [ ] Optional: give each retired-manager login its own password, or disable it (Supabase → Authentication → Users). They currently share one password.

## 2 · Apply the migrations (10 min)

All 17 files are forward-only and add structure. **None of them rewrites, backfills or deletes existing rows.** New CHECK constraints use `NOT VALID`, so existing rows are left alone.

| # | File | What it does |
|---|---|---|
| 0032 | `lock_privileged_columns` | Users can no longer change their own role or admin flags; managers can't rename themselves |
| 0033 | `revoke_internal_rpcs` | Internal engine functions are no longer callable over the API; locks `schema_migrations` |
| 0034 | `regenerate_stage_fixtures` | Regenerating fixtures refuses to touch played matches, and runs as one step |
| 0035 | `played_rounds_are_final` | A result can't be changed under an already-played next round |
| 0036 | `tie_needs_both_legs` | A two-legged tie needs both legs played |
| 0037 | `merge_players` | Player merge runs as one atomic step |
| 0038 | `transfers_keep_history` | Transfers keep match-time clubs (adds `player_awards.club_name`, `club_at_match`) |
| 0039 | `standings_correctness` | Every club gets a table row; table rebuilds are serialised and rebuild less often |
| 0040 | `guards_catch_up` | Guards cover newer match columns; MOTM and award history kept |
| 0041 | `knockout_edges` | Byes advance; a level knockout result is refused; feeder delete retracts |
| 0042 | `close_season_rpc` | Season close and reopen run as one step each, with champion validation |
| 0043 | `small_engine_fixes` | Indexes, `news_authors` view, `create_knockout_tie`, faster player search |
| 0044 | `rate_limits` | Shared chat rate limit |
| 0045 | `chat_partial_outcome` | `partial` chat outcome |
| 0046 | `chat_log_privacy` | `ip_hash` column; new rows store no raw IP (no user-agent constraint) |
| 0047 | `text_limits` | 1000-character bio limit (NOT VALID) |
| 0048 | `media_bucket_no_svg` | Future uploads can't be SVG |

- [ ] Dry run: `npm run db:status`. It should list **0032–0048 as pending** and 0001–0031 as applied.
  - If `db:status` shows anything other than exactly 0032–0048 pending (e.g. 0001 pending — the ledger wasn't found), **STOP and do not run `--apply`.**
- [ ] **Fingerprint BEFORE.**
  1. Open [18-data-fingerprint.sql](./18-data-fingerprint.sql). Set the cutoff on line 17 to the current time, for example `'2026-11-07 14:30:00+06'`.
  2. Run it in the Supabase SQL editor. It is read-only: it only runs SELECTs.
  3. Export the result (27 rows: table, row count, fingerprint) and save it as `before.csv`.
  4. From now until the "after" run, don't edit league data such as results, squads or news.
- [ ] Apply: `npm run db:migrate -- --apply --production`. The script now refuses production without both flags.
- [ ] Run `npm run db:status` again. It should show everything applied.
- [ ] **Fingerprint AFTER.**
  1. Run the same file with the **same cutoff** and save the result as `after.csv`.
  2. Every row must match `before.csv` exactly.
  3. If any table differs, **stop, don't deploy the code, and restore the backup from step 0.**
  - A test on this branch (`test/db/existing-data-unchanged.db.test.ts`) already runs this exact query around all 17 migrations: every table matches. A separate check showed that changing a single letter in one row flips that table's fingerprint.
- [ ] Regenerate the types from the live schema: `npm run db:types`. Commit the result if it differs.

> After 0032, if you ever change `role`, `is_owner` or `is_super_admin` by hand in the SQL editor, start with `set local role service_role;` inside a transaction. The new guard blocks everyone else.

## 3 · Set environment variables in Vercel (5 min)

Vercel → Project → Settings → Environment Variables (Production):

| Variable | Needed? | Value |
|---|---|---|
| `CRON_SECRET` | **Yes** | Any long random string. Keep-alive now returns 503 without it. |
| `CHAT_HISTORY_SECRET` | Recommended | A long random string. It signs chat history so earlier answers can't be forged. If it's missing, it is derived from `SUPABASE_SECRET_KEY`. |
| `CHAT_IP_SALT` | Recommended | A long random string, used to hash visitor IPs in the chat log. |
| `CHAT_DAILY_CAP` | Optional | Defaults to 2000 chat answers per day. |
| `CHAT_DIGEST_TOKEN_BUDGET` | Optional | Defaults to 200000. |

`NEXT_PUBLIC_SITE_URL` must be `https://vfa-efootball.pro.bd`. The chat now refuses requests from other origins. The allowlist is `NEXT_PUBLIC_SITE_URL` plus Vercel deployment URLs, so a `www.` host must redirect to the apex.

Production also needs a valid `SUPABASE_SECRET_KEY`: admin writes, rate limiting and the history/IP secret fallbacks all use it.

## 4 · Deploy the code

- [ ] Push `fix/audit-2026-11`. Open the PR only after the migrations are applied — CI's build job prerenders against production. Open a PR into `main`. Let CI run: typecheck, lint, unit tests and the new `npm run test:db`.
- [ ] Merge, and let Vercel deploy.

## 5 · After deploy (20 min)

- [ ] **Screen-size sweep.** It was blocked during the fix session and has never run. Run it against production, read-only:
  `SMOKE_BASE_URL=https://vfa-efootball.pro.bd npm run ui:sweep`
  Then fix anything it flags. The UI changes were verified by reading the code, not by rendering.
- [ ] **Phone check by hand,** at 320–414 px:
  - the club page tabs start at "Overview";
  - standings show Pts;
  - the chat input doesn't zoom on iPhone;
  - the chat stays usable with the keyboard open.
- [ ] **CSP.** It ships as `Content-Security-Policy-Report-Only`.
  1. Open a few pages with DevTools → Console and look for CSP reports.
  2. If there are none, switch `CSP_HEADER` to enforcing in `src/lib/security-headers.ts`.
  3. Redeploy.
- [ ] **Admin smoke.** Sign in and test:
  - enter a result;
  - move a player between clubs;
  - open "Generate fixtures" (you should see the REGENERATE confirmation);
  - open the season-close dialog. It should show **Blaze Dominion FC (VPL)** and **NR Elite (VCL)** as champions.

## 6 · Close Season 8 (when you're ready)

- [ ] Optional first:
  - mark GW18 and GW19 completed;
  - pick a Player of the Week for GW18. The sheet has a tie: Andy Cole and Eric Cantona, 13.5 each.
- [ ] Close it through **Admin → Seasons** in Dhaka daytime. Squad memberships get today's (Dhaka) date as their end date.
- [ ] Reopen is owner-only and restores only what the close itself changed.

## Rollback

- **Code:** redeploy the previous Vercel deployment. The migrations only add things, so the old code keeps working against the new schema, with one exception: the old "Generate fixtures" path will now be refused for stages with played matches; and the old `deletePlayer` on a player with awards now fails (restrict FK) with a raw error.
- **Database:** there are no down-migrations. To undo, restore the backup from step 0.
