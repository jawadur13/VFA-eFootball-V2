# VFA Platform — User Roles & Permissions

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.

## 1. Roles

| Role | Account? | Created by | Scope |
|---|---|---|---|
| **Visitor** | No | — | Read-only access to all public content. |
| **Manager** | Yes | **Admin** (no self-signup) | Owns exactly one team; private dashboard for that team only. |
| **Admin** | Yes | Admin / initial seed | Full control over all data. |

There is no "player" role — players are data records, not users.

## 2. Permission Matrix

| Capability | Visitor | Manager | Admin |
|---|:--:|:--:|:--:|
| Browse public content (news, fixtures, results, standings, profiles, stats, rules) | ✅ | ✅ | ✅ |
| Log in / log out | ❌ | ✅ | ✅ |
| View **own** team private dashboard | ❌ | ✅ *(own only)* | ✅ *(all)* |
| Edit own team **bio / socials / logo** | ❌ | ✅ *(own only)* | ✅ |
| View own squad (read-only) | ❌ | ✅ *(own only)* | ✅ |
| Edit rosters / add-remove players | ❌ | ❌ | ✅ |
| Create / configure competitions | ❌ | ❌ | ✅ |
| Assign participants to competitions | ❌ | ❌ | ✅ |
| Generate VPL rounds / VCL group fixtures | ❌ | ❌ | ✅ |
| Build / edit knockout brackets | ❌ | ❌ | ✅ |
| Enter / edit match results | ❌ | ❌ | ✅ |
| Enter player goals / assists for matches | ❌ | ❌ | ✅ |
| Recompute / configure standings & tie-breakers | ❌ | ❌ | ✅ |
| Export ending season data before reset | ❌ | ❌ | ✅ |
| Publish / edit news | ❌ | ❌ | ✅ |
| Create manager accounts & link to teams | ❌ | ❌ | ✅ |
| Reset the season | ❌ | ❌ | ✅ |

## 3. Two-Layer Enforcement

Permissions are enforced **twice** for defense in depth:

1. **Application layer** — route guards / middleware in the web app redirect
   unauthenticated or unauthorized users away from protected routes and hide
   admin/manager UI.
2. **Database layer (Row-Level Security)** — Postgres RLS policies ensure that
   even a crafted API request cannot read or write data outside the caller's
   role and ownership. This is the authoritative boundary.

### RLS policy intent (per table, summarized)

| Table | Public read | Manager write | Admin |
|---|---|---|---|
| `news` (published) | ✅ | ❌ | full |
| `teams` | ✅ | update own team's bio/socials/logo only | full |
| `players` | ✅ | ❌ | full |
| `managers` | ✅ | update own profile fields only | full |
| `competitions`, `stages`, `groups` | ✅ | ❌ | full |
| `matches` | ✅ | ❌ | full |
| `player_match_stats` | ✅ | ❌ | full |
| `standings` (view/table) | ✅ | ❌ | full (system-computed) |
| `profiles` | own row | own row | full |

**Ownership rule for managers:** a manager may modify a `teams` row only where
`teams.manager_id` maps to the authenticated user's manager profile. Column-level
restriction limits them to bio/branding fields.

## 4. Auth Model
- Credentials-based login (email + password) issued by admins.
- Session via signed JWT; role stored on the user's `profiles` record and read
  into RLS policies.
- No password self-registration flow in MVP; admins set/reset credentials.
