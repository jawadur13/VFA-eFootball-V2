# 02 · Roles and permissions

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> The full design is [`docs/audit/11-spec-admin-permissions.md`](./audit/11-spec-admin-permissions.md).
> The enforcement is `supabase/migrations/0003_rls.sql` and `src/server/auth.ts`.

## 1 · Roles

Two roles on `profiles.role`:

| Role      | Reaches                                 |
| --------- | --------------------------------------- |
| `admin`   | `/admin/*`, subject to capabilities     |
| `manager` | `/dashboard/*`, and only their own club |

Everyone else is anonymous and reads the public site.

## 2 · Tiers

Within `admin`, two flags decide how far a person gets before capabilities are
consulted at all:

| Tier                               | Holds                                           | How many                                         |
| ---------------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| **Owner** (`is_owner`)             | Everything, including reopening a closed season | Exactly one — a partial unique index enforces it |
| **Super admin** (`is_super_admin`) | Everything **except** reopening a closed season | As many as the owner promotes                    |
| **Admin**                          | Only what has been granted                      | The rest                                         |

Promotion to super admin is the owner's alone, and is a deliberate act on
`/admin/admins` rather than a tick on the capability grid (D35).

## 3 · Capabilities

Sixteen values of the `admin_capability` enum. Thirteen can be granted; three
are reserved and can never be handed out.

| Capability            | Lets you                                                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `teams.manage`        | Create and edit clubs, retire them                                                                                                     |
| `players.manage`      | Sign, edit, transfer and retire players                                                                                                |
| `managers.manage`     | Create and edit managers, assign them to clubs                                                                                         |
| `competitions.manage` | Configure competitions, stages, groups, participants                                                                                   |
| `fixtures.manage`     | Create, move and delete fixtures; build brackets                                                                                       |
| `results.enter`       | Enter scores, legs, penalties, goals and assists; choose the man of the match, the player of the week and the player of the tournament |
| `gameweeks.manage`    | Create Gameweeks and assign matches to them                                                                                            |
| `standings.resolve`   | Order clubs that are still exactly level                                                                                               |
| `standings.adjust`    | Dock or award points, with a published reason                                                                                          |
| `news.manage`         | Write and publish news                                                                                                                 |
| `rules.manage`        | Edit and publish the rulebook                                                                                                          |
| `chat.read`           | Read what visitors asked the assistant                                                                                                 |
| `season.manage`       | Create, activate and export seasons                                                                                                    |
| **`season.close`**    | Close a season — _reserved, owner and super admin_                                                                                     |
| **`season.reopen`**   | Reopen a closed season — _reserved, owner only_                                                                                        |
| **`admins.manage`**   | Create admins and grant capabilities — _reserved_                                                                                      |

`chat.read` is deliberately its own capability rather than part of
`admins.manage`. What visitors typed, with their address beside it, is a
different kind of trust from the list of who may edit a scoreline — and the
person who should read one need not be the person who may read the other. It
guards `/admin/chat` and the `chat_messages` read policy, which is the same
capability in both places rather than the page being the only thing in the way.

## 4 · How it is enforced

Three layers, and only one of them is authoritative.

1. **The database.** `public.has_capability(cap)` is the single source of truth:
   the owner holds everything, a super admin holds everything except
   `season.reopen`, and everyone else holds what is in `admin_capabilities`.
   Every RLS policy calls it.
2. **The app.** `can(actor, cap)` in `src/server/auth.ts` mirrors that function
   exactly, so the UI never offers a control that would be refused, and
   `requireCapability()` fails before a request reaches the database.
3. **The screen.** Being refused is rendered as a `NoAccess` panel, not thrown —
   a refusal is a normal outcome of a permission system, and should read like
   one. The sidebar only lists what the signed-in admin can open.

Two guards go further than row-level policies can:

- **Column split on `matches`.** Three capabilities write that table, so a
  trigger checks _which columns_ changed: fixture columns need
  `fixtures.manage`, score columns need `results.enter`, the Gameweek column
  needs `gameweeks.manage`. It runs on insert and delete too — creating or
  removing a fixture is a fixture operation (migration 0010).
- **Column split on `teams`.** A manager may edit their own club's bio, socials
  and crest, and nothing else — not its name, not its manager.
- **Column split on `players`.** A manager may set a shirt number and the
  armband on their own squad, and nothing else — not a name, not a position,
  not which club somebody plays for (migration 0020).

### A word about "retired"

`entity_status` is `active | retired` for clubs, players and managers alike,
and the screens say **retired** for people and **inactive** for clubs. People
retire; a club stops competing and can start again, so "reinstate a retired
club" describes something that is not happening. Only the wording differs —
the stored value is `retired` for all three, which is why this is a lookup in
`StatusToggle` rather than a migration.

## 5 · Managers

A manager reaches only their own club, resolved through
`public.current_manager_id()`. They can edit the club's branding, set shirt
numbers and captaincy on their own squad, and fill in their own profile —
photograph, nickname, bio and links. They cannot sign players, release them,
enter results, change their own name, reset their own password, or touch
another club or manager — including their folders in Storage.

Two of those are deliberate absences rather than oversights. **The name** is
how the league refers to them and stays with an admin, the same line the club
draws. **The password** stays with an admin too, by Jawadur's instruction:
while the addresses are placeholders it is the only recovery that can work.

The squad permission is the first write in this system granted by **who owns
the row** rather than by a capability, which is why it is fenced twice: an RLS
policy that matches the club to `current_manager_id()` on both `using` and
`with check`, and a column guard that refuses everything except `jersey_no` and
`captain_rank`. Ten assertions in the permission matrix hold it there.

## 6 · How this is verified

Not by reading policies. Two scripts run against the real project with real
JWTs:

- `npm run db:rls-check` — anonymous, a manager, a results-only admin and the
  owner, including that admin pages refuse politely and the sidebar hides what
  it should. 26 assertions.
- `npm run db:permission-matrix` — one admin per capability, twelve times over,
  each checked for what they can do _and_ what they cannot, plus that the three
  reserved capabilities cannot be granted. 28 assertions.

The matrix check earned its place immediately: it found that the column guard on
`matches` ran only on update, so a results-only admin could create or delete
fixtures. Migration 0010 closed it.
