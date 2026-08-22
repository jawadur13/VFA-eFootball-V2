# 9 · Backend Decision Brief (D11 → D13)

> Part of the [audit pack](./README.md). Written for the discussion you asked for
> in [05 Q2/Q11](./05-open-questions.md), then **updated after you gave the reason**
> in [10 Q25](./10-followup-questions.md).

## 0 · Update after round 2 — the reason changes the answer

You said:

> *"Supabase database free tier becomes paused after 7 days of inactivity. I need
> something that doesn't become inactive in the free tier, also I want a good limit
> in the free tier. If nothing found, Supabase is fine."*

That is a **scheduling problem, not a database problem**, and it has a €0 fix:

| | Keep-alive cron | Migrate off Supabase |
|---|---|---|
| Work | ~30 minutes | 4–7 days |
| Cost | €0 | €0 in hosting, days of engineering |
| Risk | none | rebuilding the permission boundary (§1, §6) |
| Solves the pausing? | yes | yes |

**How:** a daily scheduled job hits a tiny route that runs `select 1`.
Vercel Cron (same project, Hobby plan allows daily crons) or a GitHub Actions
schedule both work. Activity resets the 7-day idle timer, so the project never
pauses. Note that a live site with real visitors never idles for 7 days anyway —
pausing only bites during development gaps, which is exactly what the cron covers.

**On "a good limit in the free tier":** Supabase free gives 500 MB database, 1 GB
storage and 50k monthly active users. This project's entire dataset — 12 teams,
~350 players, a season of matches and stats — is in the **single-digit megabytes**.
You are three orders of magnitude below the ceiling.

**Recommendation: create the new Supabase project, add the keep-alive cron, and
close the question** ([12 Q40](./12-followup-questions.md)). The rest of this
document stays as the reference for a *deliberate* migration later — and the
data-access layer (R1-0) keeps that option cheap.

> One caveat to verify at signup time: free-tier terms change. Confirm the current
> pause window and limits on Supabase's pricing page before committing, and if you
> want a second opinion on a non-pausing alternative, **Neon** is the closest
> Postgres — it suspends compute but auto-resumes in under a second with no manual
> restore, so option B below is the fallback, not the default.

---

## 1 · What Supabase is actually doing for this project

It is not one thing, it is four — and they fail differently if removed:

| Component | Used for | If you drop it |
|---|---|---|
| **Postgres** | The whole competition engine: enums, constraints, triggers (`trg_match_resolve`, `trg_match_advance`), `recompute_stage_standings`, the leaderboard views | Only survives a move to **another Postgres**. On MySQL/Mongo/Firestore the engine is a rewrite, not a port. |
| **PostgREST client** | 128 `.from("…")` call sites across **39 files**, using relational embeds (`home:home_team_id(name, slug)`) | Every call site changes. This is the bulk of the mechanical work. |
| **Auth** | Email/password, admin-provisioned users, `auth.users` → `profiles` FK, 9 auth call sites incl. `auth.admin.createUser/deleteUser/updateUserById` | Needs a replacement (Auth.js credentials, Clerk, Better Auth…) plus a new user table and a re-link of `profiles`. |
| **RLS** | **The authoritative permission boundary** (`docs/02` §3): 30+ policies, `is_admin()`, `current_manager_id()`, the manager column-guard trigger, and the pgTAP test that proves it | This is the dangerous one. Without RLS, *nothing* stops a bug in a server action from writing another team's row. The boundary must be rebuilt in application code. |
| **Storage** | Nothing yet — planned but unbuilt | Free to choose (S3/R2, Vercel Blob, UploadThing, Cloudinary…). |

**The headline:** the migration cost is dominated by *authorization*, not by
queries. Queries are tedious; the permission boundary is where correctness lives.

---

## 2 · The question behind the question

Before comparing options, I need to know **why** you want to move — the right
answer differs completely:

- **Cost / free-tier limits** (projects pausing after inactivity, egress caps)?
- **Vendor lock-in** discomfort?
- **Performance** or region/latency?
- **You want to own the auth flow** (custom login, social, no third party)?
- **You dislike RLS / PostgREST** as a way of working?
- **Something else** — a stack you have already decided you prefer?

→ [10 Q25](./10-followup-questions.md). This single answer likely settles the
choice by itself.

---

## 3 · Options

| Option | Engine survives? | Auth work | Authz work | Storage | Effort |
|---|---|---|---|---|---|
| **A · New Supabase project** (what D10/D11 minimally require) | ✅ untouched | none | none | Storage, ready | **~0** |
| **B · Neon / Railway / Vercel Postgres + Drizzle or Prisma + Auth.js** | ✅ SQL ports as-is | rebuild (credentials provider, sessions, admin user CRUD) | **rebuild in app layer** | pick one (R2/Blob) | **4–7 days** |
| **C · Self-hosted Postgres (VPS/Docker) + same app stack as B** | ✅ | same as B | same as B | S3-compatible (MinIO/R2) | B + ops burden |
| **D · Firebase / Convex / Mongo-style** | ❌ triggers, views, SQL standings all rewritten | provided | different model | provided | **weeks — not recommended** |
| **E · Keep Supabase Postgres, stop using PostgREST** (talk to it with Drizzle over the pooler) | ✅ | none (keep Supabase Auth) | RLS still available if you pass the user's JWT; otherwise app-layer | Storage | 2–3 days |

Notes that matter:

- **B and C are the same app work.** The difference is who runs the server.
- **E is an underrated middle path**: you keep Auth + RLS + Storage but write
  queries in TypeScript with a real query builder instead of PostgREST strings —
  which is most of what people actually dislike about Supabase. It also removes the
  `any` casts flagged in [03 §B8](./03-defects-and-risks.md).
- **D is a genuine bad fit** for this domain. Standings, tie-breakers, aggregates
  and bracket advancement are relational, transactional, derived data. You would be
  reimplementing Postgres features in application code and losing the "derived,
  never hand-edited" guarantee that `docs/10` §5 makes.

---

## 4 · Recommendation (updated)

1. **Option A + keep-alive cron.** Your stated blocker (§0) is solved in half an
   hour; nothing else about Supabase is failing this project.
2. **Stay on Postgres regardless.** The competition engine — winner resolution,
   aggregates, standings, head-to-head — is SQL. It only survives a move to another
   Postgres.
3. **D31 (per-admin permissions) argues against moving.** That feature *grows* the
   permission boundary. Rebuilding a boundary in application code at the same time
   as making it more granular is how authorization bugs happen. RLS with a
   `has_permission()` helper is the lower-risk path — see
   [11-spec-admin-permissions.md](./11-spec-admin-permissions.md).
4. **Build the data-access layer anyway** (R1-0). It makes a future migration a
   one-folder job, and the caching work in R5 needs the same seam.
5. **If you do leave RLS behind later, replace it deliberately**, not implicitly — §6.

---

## 5 · Do this now, regardless of the outcome (R1-0)

Today: 39 files import a Supabase client directly and build queries inline. That is
what makes a migration expensive and what makes caching impossible.

```
src/server/
  db.ts                 the one place a client/driver is constructed
  public/               cookie-free reads → cacheable (standings, fixtures, teams…)
  admin/                authenticated reads + writes
  auth.ts               session + role resolution
```

Rules:
- **Pages and components never import a database client.** They call named
  functions: `getStandings(stageId)`, `getCompetitionHub(slug)`, `listGameweeks(seasonId)`.
- **Public reads take no cookies** so they can later be wrapped in `use cache`
  (Next 16 forbids reading cookies inside a cached scope — see the caching plan in
  [06 R5-3](./06-decisions-and-revised-plan.md)).
- All types flow from one generated schema type, no `any`.

Payoff: the migration becomes "rewrite the bodies of ~40 functions in one folder"
instead of "rewrite 128 query sites scattered through the app", **and** the caching
work in R5 lands on the same seam. It is worth doing even if you stay on Supabase.

---

## 6 · If RLS goes away, this is what replaces it

Non-negotiable if you pick B/C (or E without JWT passthrough). Losing RLS silently
would be the single most damaging outcome of this migration.

1. **One entry point per mutation.** Every write goes through `src/server/admin/*`
   or `src/server/manager/*` — never a raw query from a component.
2. **Assert the actor at the top of every function**, not at the page level:
   `const actor = await requireAdmin()` / `requireManagerOf(teamId)`.
3. **Ownership checks become explicit**: today `teams_update_own` + the column
   guard trigger stop a manager touching another team *and* stop them changing
   `name`/`slug`/`manager_id`. In app code that becomes an allow-list of updatable
   columns plus a `where manager_id = :actorManagerId` on every update.
4. **Keep the DB-level guard where you can.** Postgres triggers and `CHECK`
   constraints work on any Postgres — the column guard can stay even without RLS.
5. **Test it.** The pgTAP RLS test is replaced by data-access-layer tests covering
   the same matrix from `docs/11` §3 (anon / manager / admin × own / other / derived).

---

## 7 · Decision checklist

- [ ] Why are we moving? (§2 / [10 Q25](./10-followup-questions.md))
- [ ] Where does the app deploy — still Vercel? ([10 Q26](./10-followup-questions.md))
- [ ] Postgres host chosen; region matches the deployment region.
- [ ] Auth provider chosen; admin-provisioned-only flow confirmed (no public signup).
- [ ] File storage chosen, with type/size limits and per-role write scoping.
- [ ] Authorization strategy chosen: **keep RLS** or **app-layer boundary + tests**.
- [ ] Budget confirmed (free tier behaviour, pausing, egress).
- [ ] Migration window agreed — ideally **before** real season data is entered.
