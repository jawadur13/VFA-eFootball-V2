# VFA Platform — API Design

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.
> Convention: resource-oriented. Public GETs open (RLS-guarded); writes require
> a session JWT + role. In the Next.js/Supabase stack these map to server
> actions / route handlers and Supabase queries; the contract below is the
> logical API.

## 1. Auth Boundaries
- **Public:** read-only GETs on published data.
- **Manager:** read own team private data; update own team bio/branding.
- **Admin:** full CRUD on all resources.
- Every non-public call carries the session token; **RLS is the final authority**.

## 2. Public Endpoints (read-only)

| Method | Path | Description |
|---|---|---|
| GET | `/api/competitions` | List the four competitions + status. |
| GET | `/api/competitions/:slug` | Competition detail (format, participants). |
| GET | `/api/competitions/:slug/standings` | League/group standings (ranked). |
| GET | `/api/competitions/:slug/fixtures` | Fixtures/schedule for a competition. |
| GET | `/api/competitions/:slug/results` | Played matches. |
| GET | `/api/competitions/:slug/bracket` | Knockout bracket structure. |
| GET | `/api/fixtures?from=&to=` | Global fixture list (date-filtered). |
| GET | `/api/results?from=&to=` | Global results. |
| GET | `/api/teams` | Team directory. |
| GET | `/api/teams/:slug` | Team profile + roster + fixtures/results. |
| GET | `/api/players/:id` | Player profile. |
| GET | `/api/managers/:id` | Manager profile. |
| GET | `/api/news?status=published` | News list. |
| GET | `/api/news/:slug` | News article. |
| GET | `/api/stats/competitions/:slug` | Competition stats including top scorers, top assisters, and goal involvement. |
| GET | `/api/stats/overall` | Combined all-competitions leaderboard with filters (`competition`, `team`, metric, etc.). |
| GET | `/api/rules` | Rules & regulations content. |
| GET | `/api/weeks` | Weekly schedule: all competition weeks + assigned matches & status. |
| GET | `/api/weeks/:number` | A single week's details (dates, deadline, matches). |

## 3. Manager Endpoints (auth: manager, own team only)

| Method | Path | Description |
|---|---|---|
| GET | `/api/me` | Current profile + linked team. |
| GET | `/api/me/team` | Own team private dashboard data. |
| PATCH | `/api/me/team` | Update **bio, socials, logo only**. |
| GET | `/api/me/team/squad` | Own squad (read-only). |

Attempts to access another team → RLS denies (404/403).

## 4. Admin Endpoints (auth: admin)

### Teams / Players / Managers
| Method | Path | Description |
|---|---|---|
| POST/PATCH/DELETE | `/api/admin/teams[/:id]` | Manage teams. |
| POST/PATCH/DELETE | `/api/admin/players[/:id]` | Manage rosters. |
| POST/PATCH/DELETE | `/api/admin/managers[/:id]` | Manage manager records. |
| POST | `/api/admin/managers/:id/account` | Create/reset manager login & link to team. |

### Competitions & structure
| Method | Path | Description |
|---|---|---|
| PATCH | `/api/admin/competitions/:id` | Configure format, status, tie-breakers, config. |
| POST/DELETE | `/api/admin/competitions/:id/teams` | Add/remove participants. |
| POST | `/api/admin/competitions/:id/stages` | Create a stage (league/group/knockout/swiss). |
| POST | `/api/admin/stages/:id/groups` | Create groups; assign teams. |
| POST | `/api/admin/stages/:id/generate-rounds` | **Auto-generate** round-robin (VPL / VCL groups; single or double). Rejected for knockout/swiss. |
| POST | `/api/admin/stages/:id/rounds` | Create a round (number + label) — manual rounds for knockout/swiss. |
| PATCH | `/api/admin/rounds/:id` | Rename/renumber a round (`number`, `label`). |
| DELETE | `/api/admin/rounds/:id` | Delete a round (its matches' `round_id` → null, i.e. unassigned). |
| POST | `/api/admin/stages/:id/matches` | Manually create a match (Swiss/knockout). |
| PATCH | `/api/admin/matches/:id/round` | Move a match to another round (`round_id`; `__none__` → null). |
| PATCH | `/api/admin/matches/:id/bracket` | Wire `next_match_id` / bracket slot. |

### Results
| Method | Path | Description |
|---|---|---|
| PATCH | `/api/admin/matches/:id/result` | Enter/edit score, ET, penalties. Triggers standings recompute. |
| PATCH | `/api/admin/matches/:id/legs/:leg` | Enter a leg result (two-legged ties). |
| PATCH | `/api/admin/matches/:id/player-stats` | Enter/edit player goals and assists for a played match. |

### Weekly Deadline Management
| Method | Path | Description |
|---|---|---|
| POST | `/api/admin/weeks` | Create a competition week (number/name, start date, deadline). |
| PATCH | `/api/admin/weeks/:id` | Update a week's dates/deadline; mark completed. |
| DELETE | `/api/admin/weeks/:id` | Remove a week (unassigns its matches). |
| PATCH | `/api/admin/matches/:id/week` | Assign or reassign a match to a week (`week_id`). |
| PATCH | `/api/admin/rounds/:id/week` | Bulk-assign every match in a round to a week (`week_id`; `__none__` → null). |
| PATCH | `/api/admin/matches/:id/status` | Update match status (e.g. `postponed`). |

### News
| Method | Path | Description |
|---|---|---|
| POST/PATCH/DELETE | `/api/admin/news[/:id]` | Manage news; publish/unpublish. |

### Season
| Method | Path | Description |
|---|---|---|
| GET | `/api/admin/season/export` | Download/export the ending season's data as a backup. |
| POST | `/api/admin/season/reset` | Clear competition-scoped data (see database doc §6). |

## 5. Response & Error Conventions
- JSON responses; lists support pagination (`?page=&limit=`) where large.
- Errors: standard HTTP codes — `401` unauthenticated, `403` unauthorized, `404` not found/hidden by RLS, `422` validation.
- Write responses return the affected resource for optimistic UI updates.

## 6. Notes
- No public/fan write endpoints in MVP.
- Standings and brackets are computed/derived server-side; there is no endpoint to hand-set standing points.
- Player leaderboards are computed from match-level goal/assist data, not hand-edited totals.
