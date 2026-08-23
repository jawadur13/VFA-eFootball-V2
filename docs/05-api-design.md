# 05 · Data access

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> There is no REST API. This describes the two seams the app actually has.

## 1 · Why there is no API

Every reader and every writer is the app itself. A public HTTP surface would be
a second boundary to secure, a second contract to version, and a second place
for permissions to drift out of step. Reads go through a typed server module;
writes go through server actions. Both are guarded by the same RLS that would
have guarded an API.

The one HTTP endpoint is `/api/keep-alive`, a cron ping that stops the free tier
pausing the database. It authenticates with `CRON_SECRET`.

## 2 · The read layer

`src/server/public/*` — one module per subject, every function cached and
tagged.

| Module | Reads |
|---|---|
| `seasons.ts` | The live season, one by slug, the archive index, the switcher list |
| `competitions.ts` | Competitions, stages, groups, participants |
| `matches.ts` | Fixtures, results, a competition's matches, a club's season, Gameweek matches |
| `standings.ts` | Tables and form guides |
| `stats.ts` | Leaderboards and a player's season |
| `teams.ts` | Clubs, squads, players, managers |
| `gameweeks.ts` | Gameweeks and the current one |
| `content.ts` | News, and the published rulebook |
| `honours.ts` | The honours board, the most-titles table, a club's or player's trophies |

Rules for this layer:

- It uses `publicClient()`, which never touches cookies — that is what makes the
  results cacheable.
- Every exported function is a `use cache` scope with a `cacheLife` and a
  `cacheTag`.
- It returns app-shaped objects (`teamSlug`, `goalDiff`), not database rows, so
  a column rename does not reach the pages.
- Match ordering lives in one comparator: Gameweek → competition → round → home
  club name.

## 3 · Server actions

Grouped beside the screens that use them:

| Module | Actions |
|---|---|
| `app/(auth)/actions.ts` | `login`, `logout` |
| `app/admin/teams/actions.ts` | Create, update, retire a club |
| `app/admin/players/actions.ts` | Sign, edit, transfer, release, clear a roster |
| `app/admin/managers/actions.ts` | Create, edit, assign, retire |
| `app/admin/competitions/[slug]/actions.ts` | Config, stages, groups, participants |
| `app/admin/competitions/[slug]/fixtures-actions.ts` | Generate, edit, delete fixtures; build brackets |
| `app/admin/matches/[id]/actions.ts` | Results, legs, penalties, goals and assists |
| `app/admin/gameweeks/actions.ts` | Create, edit, set current, complete |
| `app/admin/standings/actions.ts` | Record and clear a tie decision |
| `app/admin/news/actions.ts` | Draft, publish, delete |
| `app/admin/rules/actions.ts` | Add, edit, move, indent, outdent, delete, publish |
| `app/admin/seasons/actions.ts` | Create, activate, export |
| `app/admin/seasons/close-actions.ts` | Close, reopen |
| `app/admin/admins/actions.ts` | Create admins, grant capabilities, promote, delete |
| `app/dashboard/actions.ts` | A manager's own branding |

## 4 · The shape of an action

```ts
export async function updateTeam(_prev: ActionResult, formData: FormData) {
  return guarded(async () => {
    const actor = await requireCapability("teams.manage");
    const supabase = await authedClient();
    // …validate, write, audit…
    expire("teams");
    revalidatePath("/admin/teams");
    return ok;
  });
}
```

`guarded()` rate-limits the caller, catches both thrown guards and Postgres
refusals, reports the unexpected ones through `reportError()`, and returns
`{ error }` — so a form shows a sentence rather than a stack trace.

## 5 · Storage

Uploads go **straight from the browser** to Supabase Storage rather than through
an action — routing megabytes through the server would double the transfer for
no benefit. The bucket's own policy (`can_write_media`) is what decides, so a
manager can write to their own club's folder and nowhere else. What reaches the
form is a plain URL.
