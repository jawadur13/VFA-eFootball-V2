# 11 · Spec — Permission-Based Admin Roles (D31)

> Part of the [audit pack](./README.md). Implements
> [10 Q39](./10-followup-questions.md) (*"I need permission-based roles, so admin
> can decide which admin can do what"*) and [12 Q42](./12-followup-questions.md)
> (*"closing a season can only be done by super admin and owner"*).
>
> This rewrites `docs/02-roles-permissions.md`, whose whole model is a two-value
> enum (`admin` | `manager`).

---

## 1 · Model

Three tiers plus a capability list (D35). The coarse role (`admin` / `manager`)
still decides *which app* you land in; tiers and capabilities decide what an admin
can touch.

| Tier | How many | Holds | Managed by |
|---|---|---|---|
| **Owner** | exactly 1 | everything, including `season.close`, `season.reopen`, `admins.manage`, and transferring ownership | fixed (seeded account, D10) |
| **Super admin** | a few | every capability implicitly, including `season.close` and managing other admins — but **not** `season.reopen` | owner |
| **Admin** | many | only the capabilities ticked for them; never `season.close`, `season.reopen` or `admins.manage` | owner or super admin |

```sql
create type admin_capability as enum (
  'teams.manage',        -- create/edit/retire clubs
  'players.manage',      -- rosters
  'managers.manage',     -- manager accounts, password resets, team handover
  'competitions.manage', -- format, status, participants, stages, groups, generation
  'fixtures.manage',     -- matches, rounds, bracket wiring
  'results.enter',       -- scores, legs, player goals/assists
  'gameweeks.manage',    -- Gameweeks + match assignment
  'standings.resolve',   -- the manual tie override (D19)
  'news.manage',
  'rules.manage',        -- the rulebook CMS
  'season.manage',       -- create / activate / export a season
  'season.close',        -- close a season (irreversible)   ← owner + super admin only
  'season.reopen',       -- reopen a closed season            ← OWNER ONLY (D37)
  'admins.manage'        -- grant and revoke capabilities     ← owner + super admin only
);

create table admin_capabilities (
  profile_id uuid not null references profiles (id) on delete cascade,
  capability admin_capability not null,
  granted_by uuid references profiles (id),
  granted_at timestamptz not null default now(),
  primary key (profile_id, capability)
);

-- Exactly one owner: implicitly holds every capability, cannot be demoted.
alter table profiles add column is_owner boolean not null default false;
create unique index profiles_single_owner on profiles ((is_owner)) where is_owner;

-- Super admins: every capability implicitly, except season.reopen (owner-only).
alter table profiles add column is_super_admin boolean not null default false;
```

Why a flat capability list rather than named roles + role assignments:

- It is what you asked for — *"admin can decide which admin can do what"* — with no
  indirection.
- Named roles ("Results Editor") are still available as **UI presets** that just
  tick a set of boxes. Presets in the interface, not in the schema, means one
  admin's tweak never silently changes another's rights.

**The owner** is the seeded `admin@vfa.com` (D10): implicit full access, cannot be
demoted or deleted, the only account that can promote a super admin, and the only
account that can **reopen** a closed season (D37).

**Per-competition scoping is deliberately not built.** You left the granularity to
me: scoping every capability to a competition roughly doubles the feature (a
capability set becomes a matrix) for a four-competition league where the same two
or three people run everything. If a "Crown Cup only" admin is ever needed, it is
an additive change — a nullable `competition_id` on `admin_capabilities`.

---

## 2 · Enforcement — both layers, same as today

### 2.1 Database (authoritative)

```sql
create or replace function public.has_capability(cap admin_capability)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p
    where p.id = auth.uid()
      and (p.is_owner
           or (p.is_super_admin and cap <> 'season.reopen')
           or exists (select 1 from admin_capabilities ac
                      where ac.profile_id = p.id and ac.capability = cap))
  );
$$;
```

Every `*_admin_all` policy from `0002_rls.sql` is re-pointed at the capability that
governs its table:

| Table(s) | Capability |
|---|---|
| `teams` | `teams.manage` |
| `players` | `players.manage` |
| `managers`, `profiles` | `managers.manage` |
| `competitions`, `competition_teams`, `stages`, `groups`, `group_teams` | `competitions.manage` |
| `rounds` | `fixtures.manage` |
| `matches` | `fixtures.manage` **or** `results.enter` — split by column, see §2.2 |
| `match_legs`, `player_match_stats` | `results.enter` |
| `competition_weeks` | `gameweeks.manage` |
| `standings_overrides` | `standings.resolve` |
| `news` | `news.manage` |
| `rule_nodes`, `rule_publications` | `rules.manage` |
| `seasons` | `season.manage`; closing requires `season.close` (owner / super admin); reopening is owner-only |
| `season_awards`, `season_team_snapshots`, `roster_memberships` | written by the close flow, never edited by hand |
| `audit_log` | insert-only from server actions; readable by `admins.manage` |
| `admin_capabilities` | `admins.manage` (owner-only for granting `admins.manage`) |

`is_admin()` survives as "holds **any** capability or is the owner", for read paths
like seeing news drafts.

### 2.2 The `matches` column split

RLS is row-level, so "may edit fixtures" and "may enter results" both land on the
same table. Use the pattern already proven for managers
(`enforce_team_manager_columns` in `0002_rls.sql`): a `before update` trigger that
rejects changes to columns the caller's capability does not cover.

- `results.enter` may change: `status`, `home_score`, `away_score`, `extra_time`,
  `penalties`, `home_pens`, `away_pens`.
- `fixtures.manage` may change: `home_team_id`, `away_team_id`, `stage_id`,
  `round_id`, `group_id`, `bracket_slot`, `next_match_id`, `next_slot`,
  `is_two_legged`.
- `gameweeks.manage` may change: `week_id`.
- Derived columns (`winner_team_id`) are set by triggers and never by a caller.

### 2.3 Application layer

`src/server/auth.ts` grows one function used at the top of **every** admin server
action:

```ts
export async function requireCapability(cap: AdminCapability): Promise<Actor>
```

The admin sidebar and every action button read the same capability set, so an admin
never sees a control they cannot use (`docs/06` §4 "clear role affordances").

---

## 3 · Admin UI (`/admin/admins`)

- List of admin accounts: name, email, owner badge, capability chips, last active.
- Row editor: a checkbox grid of the grantable capabilities (the eleven below
  `season.close`), with presets —
  **Full access** · **Competition operator** (competitions, fixtures, results,
  gameweeks, standings) · **Results only** (results) · **Editor** (news, rules).
- Create admin: name, email, temporary password, capability set (reuses the manager
  provisioning flow, `role = 'admin'`).
- Guard rails: the owner row is read-only; an admin cannot grant a capability they
  do not themselves hold; an admin cannot revoke their own `admins.manage`.

---

## 4 · Interactions

| With | Behaviour |
|---|---|
| **Season lock (D18)** | The lock trigger fires **before** capabilities — no capability, not even the owner's, permits writing to a closed season. The owner must reopen it first (D37). |
| **Season close (D18/D35)** | Requires `season.close` — owner and super admins only. Ordinary admins never see the control. |
| **Season reopen (D37)** | Owner only, typed confirmation, audit-logged. Invisible to super admins and admins. |
| **Team/manager deletion (D30)** | Nobody can delete them; `teams.manage` covers retiring instead. |
| **Managers** | Unaffected — a manager is not an admin and holds no capabilities. |
| **Audit trail (D42)** | Confirmed in scope. `audit_log(actor, action, entity, entity_id, before, after, at)` written by every mutating action, surfaced at `/admin/audit` behind `admins.manage`. Built in R3-7. |

---

## 5 · Build order & estimate

| Step | Work | Size |
|---|---|---|
| 1 | Migration: enum, table, `is_owner`, `has_capability()`, re-pointed policies, `matches` column trigger | 0.5 d |
| 2 | `requireCapability` + apply it to all ~40 admin server actions | 0.5 d |
| 3 | Capability-aware admin nav and action visibility | 0.25 d |
| 4 | `/admin/admins` page: list, editor, presets, create-admin flow | 0.5 d |
| 5 | Tests: capability matrix in pgTAP (each capability grants exactly its table set and nothing else) | 0.5 d |

**≈ 2–2.25 days.**

## 6 · Definition of done

- [ ] The owner holds everything implicitly, cannot be demoted or deleted, and is
      the only account that can reopen a closed season.
- [ ] A super admin can close a season but cannot reopen one.
- [ ] An admin with only `results.enter` can save a score but **cannot** create a
      match, move it to a Gameweek, publish news, or close a season — proven by
      test, not by hidden buttons.
- [ ] An admin never sees a control they cannot use.
- [ ] Revoking a capability takes effect on the next request, at the database.
- [ ] `docs/02-roles-permissions.md` describes this model instead of the old enum.
