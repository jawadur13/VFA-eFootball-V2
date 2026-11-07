# Season 09 Live Auction — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the live in-app auction for Season 09. The admin sets it up and runs it, managers bid from their phones, anyone watches, and it ends with an admin-confirmed write of the Season 09 squads.

**Architecture:**
- **Postgres is the authority.** Every rule (budget, goalkeepers, timer, the order players come up in) lives in `security definer` functions that lock the player being sold. They're tested in the PGlite harness.
- **Browsers talk to Supabase directly** for bids, ticks and live updates (Realtime `postgres_changes`), so the auction costs no Vercel server time.
- **Admin controls are server actions**, so they get audit rows. Each one wraps one database function.
- **A pure TypeScript engine** mirrors the SQL rules, so screens can show max bids instantly. It's tested against the same vectors.

**Tech Stack:** Next.js 16.2 (App Router, Cache Components), Supabase (Postgres, RLS, Realtime) via `@supabase/ssr`, Tailwind v4, Vitest, and PGlite (`test/db`).

**Spec:** `docs/14-season-09-auction.md`. Read it first. Section numbers below (§2.3 and so on) refer to it.

## Global Constraints

- Work on branch **`dev`**. Commit there and push. PRs go **`dev` → `main`**. The owner merges, and Claude must not merge.
- **Money is integer tenths of a CR everywhere**, in SQL and in TypeScript. It's shown with one decimal place (`58.6`). Never store or compute CR as a float.
- Constants (§2.1): total `1000`, keep cuts `60` and `120` (cumulative `0 / 60 / 180`), reserve per open slot `10`, `MIN_SQUAD = 24`, `MIN_GK = 2`, opening bid `10`, default step `2`, default timer `20` s, default gap `4` s.
- Timer rule (D7): when a bid is accepted with `ends_at − now ≤ T/2`, `ends_at = now + T/2`. **T is the timer the player came up with**, stored on the lot.
- Goalkeeper rule (§2.2): an outfield (DF/MF/FW) bid is allowed only if `open_slots > gk_needed` **or** `gk_needed = 0`.
- **Production data is untouchable.** One Supabase database serves production. New tables only. No existing rows are edited, **except** the final `auction_confirm`, which sets `players.team_id` and `players.position` for sold and kept players. That is the owner-requested squad write.
- **Don't change `src/features/auction/i18n/en.ts` or `bn.ts`.** They're byte-identical copies of the standalone explainer. The live feature lives in **`src/features/auction-live/`**.
- Stage files **by explicit path only**. Never `git add -A` or `git add .`.
- Gate before every commit: `npm run typecheck && npm run lint && npm test`. Database tasks also run `npm run test:db`.
- Next.js 16 here differs from older versions. Read `node_modules/next/dist/docs/` before writing route code (AGENTS.md).
- **Don't use an `ignoreCommand` keyed on `VERCEL_ENV`.** Builds for `dev` are already off via `vercel.json` `git.deploymentEnabled`.

## File map

| File | Responsibility |
|---|---|
| `supabase/migrations/0049_auction_capability.sql` | Adds the `auction.run` capability. On its own, because a new enum value can't be used in the transaction that adds it. |
| `supabase/migrations/0050_auction_schema.sql` | Types, the 5 tables, RLS, the Realtime publication, `auction_keep_cut`, `auction_club_state` |
| `supabase/migrations/0051_auction_live.sql` | `auction_now`, `auction_place_bid`, `auction_tick`, the internal `auction__advance` |
| `supabase/migrations/0052_auction_admin.sql` | Every admin function in §6.1 |
| `test/db/auction.db.test.ts` | Database tests for all of the above |
| `src/server/auth.ts` | Label and grantable list for `auction.run` |
| `src/lib/database.types.ts` | Regenerated |
| `src/features/auction-live/lib/engine.ts` (+ `.test.ts`) | The pure rules in tenths |
| `src/features/auction-live/lib/snapshot.ts` (+ `.test.ts`) | Snapshot types, and a reducer that applies Realtime changes |
| `src/features/auction-live/lib/i18n.ts` | English and Bangla UI labels for the live screens |
| `src/features/auction-live/client/load.ts` | Loads a snapshot from the browser client |
| `src/features/auction-live/client/use-auction.ts` | Realtime subscription, clock offset, ticking |
| `src/features/auction-live/components/*.tsx` | LotCard, Countdown, ClubTable, BidHistory, BidPanel, LiveView, AdminDesk |
| `src/app/(public)/auction/page.tsx` | The public live page |
| `src/app/dashboard/auction/page.tsx` | The manager's bid page |
| `src/app/admin/auction/page.tsx`, `actions.ts`, `pool-actions.ts`, `setup.tsx`, `review.tsx` | The admin area |
| `src/app/admin/layout.tsx`, `src/app/dashboard/dashboard-nav.tsx`, `src/components/public/public-nav.tsx` | Nav entries |
| `src/lib/supabase-browser.ts` | Comment update: it's now also used for the auction |

**Deviation from the spec, on purpose:** spec §6.1 names `auction_close_lot`. This plan merges "close the player" and "bring up the next one" into **one** idempotent `auction_tick(auction)`. Every screen calls it when a countdown or the pause between players ends. It's the same behaviour with one entry point.

---

## Phase 1 — Database

### Task 1: the `auction.run` capability

**Files:**
- Create: `supabase/migrations/0049_auction_capability.sql`
- Modify: `src/server/auth.ts` (`GRANTABLE_CAPABILITIES`, `CAPABILITY_LABELS`)

**Interfaces:**
- Produces: the enum value `'auction.run'`. `public.has_capability('auction.run')` is true for the owner and super admins, and for anyone granted it.

- [ ] **Step 1: Write the migration**

```sql
-- 0049 · Who may run the Season 09 auction (docs/14-season-09-auction.md §1).
-- Its own migration: a value added to an enum cannot be used in the same
-- transaction, and 0050–0052 use it.
alter type admin_capability add value if not exists 'auction.run';
```

- [ ] **Step 2: Add it to `src/server/auth.ts`.** Append `"auction.run"` to `GRANTABLE_CAPABILITIES`, after `"chat.read"`. Add `"auction.run": "Run the live auction",` to `CAPABILITY_LABELS`. The `Record<AdminCapability, string>` type will force this once the types are regenerated in Task 5.

- [ ] **Step 3: Run the migration tests.** Run `npm run test:db -- migrations`. Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0049_auction_capability.sql src/server/auth.ts
git commit -m "feat(auction): auction.run capability"
```

### Task 2: schema, RLS, club state

**Files:**
- Create: `supabase/migrations/0050_auction_schema.sql`
- Create: `test/db/auction.db.test.ts`

**Interfaces:**
- Produces:
  - tables `auctions`, `auction_clubs`, `auction_lots`, `auction_bids`, `auction_events`;
  - enums `auction_status`, `auction_lot_status`, `auction_event_kind`;
  - `public.auction_keep_cut(n int) → int`;
  - `public.auction_club_state(p_auction uuid)` returning a table of `(team_id uuid, kept int, start_tenths int, spent_tenths int, signed int, gk int, open_slots int, gk_needed int, additional_tenths int, max_bid_tenths int)`.

- [ ] **Step 1: Write the failing test** `test/db/auction.db.test.ts`. This file grows in Tasks 3 and 4.

```ts
/**
 * Season 09 live auction (docs/14-season-09-auction.md, migrations 0049–0052).
 * Money is integer tenths of a CR throughout.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb, makeProfile } from "./harness";

let db: PGlite;
beforeEach(async () => { db = await freshDb(); });
afterEach(async () => { await db?.close(); });

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  return (await db.query<T>(sql, params)).rows[0];
}
async function team(name: string): Promise<string> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  await db.query(
    "insert into teams (name, short_name, slug) values ($1, $2, $3) on conflict do nothing",
    [name, name.slice(0, 4).toUpperCase(), slug],
  );
  return (await one<{ id: string }>("select id from teams where name = $1", [name])).id;
}
async function player(name: string, position: "GK" | "DF" | "MF" | "FW" = "MF"): Promise<string> {
  return (await one<{ id: string }>(
    "insert into players (name, position) values ($1, $2) returning id", [name, position],
  )).id;
}

/** Raw rows, written as the superuser: for testing the state function alone. */
async function rawAuction() {
  const season = (await one<{ id: string }>(
    "insert into seasons (number, name, slug, status) values (90, 'Season 90', 'season-90', 'upcoming') returning id",
  )).id;
  const auction = (await one<{ id: string }>(
    "insert into auctions (season_id) values ($1) returning id", [season],
  )).id;
  const club = await team("Alpha FC");
  await db.query("insert into auction_clubs (auction_id, team_id) values ($1, $2)", [auction, club]);
  return { season, auction, club };
}
let order = 0;
async function lot(auction: string, opts: { position?: "GK" | "DF" | "MF" | "FW"; keptBy?: string; rank?: 1 | 2; soldTo?: string; price?: number }) {
  order += 1;
  const id = await player(`P${order} ${Math.random().toString(36).slice(2, 7)}`, opts.position ?? "MF");
  const status = opts.keptBy ? "kept" : opts.soldTo ? "sold" : "queued";
  await db.query(
    `insert into auction_lots (auction_id, player_id, position, order_no, status, kept_team_id, keep_rank,
                               sold_team_id, sold_price_tenths, sale_seq)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [auction, id, opts.position ?? "MF", order, status, opts.keptBy ?? null, opts.rank ?? null,
     opts.soldTo ?? null, opts.price ?? null, opts.soldTo ? order : null],
  );
}
async function state(auction: string) {
  return one<{ open_slots: number; gk_needed: number; additional_tenths: number; max_bid_tenths: number; start_tenths: number; signed: number }>(
    "select * from auction_club_state($1)", [auction],
  );
}

describe("auction_club_state (§2.1, §2.2)", () => {
  it("starts at 77.0 / 72.0 / 61.0 max bid with 0 / 1 / 2 kept", async () => {
    const a = await rawAuction();
    expect((await state(a.auction)).max_bid_tenths).toBe(770);
    await lot(a.auction, { keptBy: a.club, rank: 1 });
    expect((await state(a.auction)).max_bid_tenths).toBe(720);
    await lot(a.auction, { keptBy: a.club, rank: 2 });
    const s = await state(a.auction);
    expect(s.max_bid_tenths).toBe(610);
    expect(s.start_tenths).toBe(820);
  });

  it("20 + 15 + 10 leaves 34.0 additional and a 35.0 max bid (Scenario C)", async () => {
    const a = await rawAuction();
    for (const price of [200, 150, 100]) await lot(a.auction, { soldTo: a.club, price });
    const s = await state(a.auction);
    expect(s.additional_tenths).toBe(340);
    expect(s.max_bid_tenths).toBe(350);
    expect(s.open_slots).toBe(21);
  });

  it("from 24 players nothing is reserved: max bid = all money left", async () => {
    const a = await rawAuction();
    await lot(a.auction, { soldTo: a.club, price: 10, position: "GK" });
    await lot(a.auction, { soldTo: a.club, price: 10, position: "GK" });
    for (let i = 0; i < 22; i += 1) await lot(a.auction, { soldTo: a.club, price: 10 });
    const s = await state(a.auction);
    expect(s.open_slots).toBe(0);
    expect(s.max_bid_tenths).toBe(1000 - 240);
  });

  it("counts goalkeepers still needed", async () => {
    const a = await rawAuction();
    await lot(a.auction, { keptBy: a.club, rank: 1, position: "GK" });
    expect((await state(a.auction)).gk_needed).toBe(1);
  });
});

describe("auction tables are read-only to clients", () => {
  it("anon can read, nobody can write directly", async () => {
    const a = await rawAuction();
    const rows = await as(db, { role: "anon" }, (d) => d.query("select id from auctions"));
    expect(rows.rows).toHaveLength(1);
    await expect(
      as(db, { role: "authenticated" }, (d) => d.query("update auctions set status = 'live' where id = $1", [a.auction])),
    ).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run it and check it fails.** Run `npm run test:db -- auction`. Expected: FAIL, `relation "auctions" does not exist`.

- [ ] **Step 3: Write the migration** `supabase/migrations/0050_auction_schema.sql`

```sql
-- 0050 · Season 09 live auction: schema (docs/14-season-09-auction.md §5).
-- Money is integer tenths of a CR. Bids and events are append-only.

create type auction_status     as enum ('setup', 'live', 'paused', 'finished', 'confirmed');
create type auction_lot_status as enum ('queued', 'live', 'sold', 'unsold', 'kept', 'withdrawn');
create type auction_event_kind as enum (
  'start', 'pause', 'resume', 'pick', 'requeue', 'sold', 'unsold', 'undo',
  'settings', 'finish', 'reopen', 'confirm', 'end_of_queue', 'withdraw'
);

create table auctions (
  id                  uuid primary key default gen_random_uuid(),
  season_id           uuid not null unique references seasons (id) on delete restrict,
  status              auction_status not null default 'setup',
  timer_seconds       int not null default 20 check (timer_seconds between 6 and 300),
  step_tenths         int not null default 2  check (step_tenths between 1 and 100),
  gap_seconds         int not null default 4  check (gap_seconds between 0 and 30),
  current_lot_id      uuid,
  -- The admin's pick (D10): comes up next, without moving the serial cursor.
  next_lot_id         uuid,
  -- The highest order_no brought up in the fixed order.
  serial_cursor       int not null default 0,
  -- When the pause between players ends.
  next_lot_at         timestamptz,
  paused_remaining_ms int,
  -- Sales with sale_seq <= this are final (D12: only the last sale can be undone).
  undo_floor          int not null default 0,
  started_at          timestamptz,
  finished_at         timestamptz,
  confirmed_at        timestamptz,
  created_by          uuid references profiles (id) on delete set null,
  created_at          timestamptz not null default now()
);

create table auction_clubs (
  auction_id uuid not null references auctions (id) on delete cascade,
  team_id    uuid not null references teams (id) on delete restrict,
  primary key (auction_id, team_id)
);

create table auction_lots (
  id                uuid primary key default gen_random_uuid(),
  auction_id        uuid not null references auctions (id) on delete cascade,
  player_id         uuid not null references players (id) on delete restrict,
  position          player_position not null,
  prev_club_name    text,
  order_no          int not null,
  status            auction_lot_status not null default 'queued',
  kept_team_id      uuid references teams (id) on delete restrict,
  keep_rank         smallint check (keep_rank in (1, 2)),
  -- The timer this player came up with; the T/2 rule uses it, not the current setting.
  timer_seconds     int,
  live_started_at   timestamptz,
  ends_at           timestamptz,
  top_bid_tenths    int check (top_bid_tenths >= 10),
  top_team_id       uuid references teams (id),
  sold_team_id      uuid references teams (id),
  sold_price_tenths int check (sold_price_tenths >= 10),
  sold_at           timestamptz,
  sale_seq          int,
  -- D2: one person, once per pool.
  constraint auction_lots_player_once unique (auction_id, player_id),
  constraint auction_lots_order_unique unique (auction_id, order_no) deferrable initially immediate,
  constraint auction_lots_kept_shape check (
    (status = 'kept') = (kept_team_id is not null and keep_rank is not null)),
  constraint auction_lots_sold_shape check (
    (status = 'sold') = (sold_team_id is not null and sold_price_tenths is not null and sale_seq is not null))
);
create unique index auction_lots_keep_rank on auction_lots (auction_id, kept_team_id, keep_rank) where status = 'kept';
create unique index auction_lots_sale_seq  on auction_lots (auction_id, sale_seq) where sale_seq is not null;
create index auction_lots_order on auction_lots (auction_id, order_no);

alter table auctions
  add constraint auctions_current_lot_fk foreign key (current_lot_id) references auction_lots (id) on delete set null,
  add constraint auctions_next_lot_fk    foreign key (next_lot_id)    references auction_lots (id) on delete set null;

create table auction_bids (
  id            uuid primary key default gen_random_uuid(),
  auction_id    uuid not null references auctions (id) on delete cascade,
  lot_id        uuid not null references auction_lots (id) on delete cascade,
  team_id       uuid not null references teams (id),
  amount_tenths int  not null check (amount_tenths >= 10),
  placed_by     uuid references profiles (id) on delete set null,
  on_behalf     boolean not null default false,
  placed_at     timestamptz not null default clock_timestamp(),
  void          boolean not null default false
);
create index auction_bids_lot on auction_bids (lot_id, placed_at desc);
create index auction_bids_auction on auction_bids (auction_id, placed_at desc);

create table auction_events (
  id         uuid primary key default gen_random_uuid(),
  auction_id uuid not null references auctions (id) on delete cascade,
  kind       auction_event_kind not null,
  lot_id     uuid references auction_lots (id) on delete set null,
  team_id    uuid references teams (id),
  payload    jsonb not null default '{}'::jsonb,
  actor      uuid references profiles (id) on delete set null,
  at         timestamptz not null default clock_timestamp()
);
create index auction_events_auction on auction_events (auction_id, at desc);

-- Everyone reads (the public page needs it); nobody writes except through the
-- security definer functions in 0051 / 0052.
alter table auctions       enable row level security;
alter table auction_clubs  enable row level security;
alter table auction_lots   enable row level security;
alter table auction_bids   enable row level security;
alter table auction_events enable row level security;
create policy auctions_read       on auctions       for select using (true);
create policy auction_clubs_read  on auction_clubs  for select using (true);
create policy auction_lots_read   on auction_lots   for select using (true);
create policy auction_bids_read   on auction_bids   for select using (true);
create policy auction_events_read on auction_events for select using (true);
revoke insert, update, delete, truncate
  on auctions, auction_clubs, auction_lots, auction_bids, auction_events
  from anon, authenticated;

-- Realtime (§6.3). The publication exists on Supabase, not in the test harness.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table auctions, auction_lots, auction_bids;
  end if;
end $$;

create or replace function public.auction_keep_cut(n int)
returns int language sql immutable as $$
  select case when n <= 0 then 0 when n = 1 then 60 else 180 end
$$;

/*
  A club's live numbers, derived and never stored (§5):
    remaining = start − spent;  open = max(0, 24 − signed);  reserve = 10 × open
    additional (B) = remaining − reserve;  max bid = B + 10 while open > 0, else B
  This is the explainer's purchase() folded into closed form: every purchase
  while a slot is open spends P − 10 of B, which is the same as remaining − reserve.
*/
create or replace function public.auction_club_state(p_auction uuid)
returns table (
  team_id uuid, kept int, start_tenths int, spent_tenths int, signed int, gk int,
  open_slots int, gk_needed int, additional_tenths int, max_bid_tenths int
)
language sql stable set search_path = public as $$
  select c.team_id,
         x.kept,
         1000 - auction_keep_cut(x.kept),
         x.spent,
         x.kept + x.bought,
         x.gk,
         s.open_slots,
         greatest(0, 2 - x.gk),
         1000 - auction_keep_cut(x.kept) - x.spent - 10 * s.open_slots,
         case when s.open_slots > 0
              then 1000 - auction_keep_cut(x.kept) - x.spent - 10 * s.open_slots + 10
              else 1000 - auction_keep_cut(x.kept) - x.spent end
  from auction_clubs c
  cross join lateral (
    select count(*) filter (where l.status = 'kept' and l.kept_team_id = c.team_id)::int as kept,
           count(*) filter (where l.status = 'sold' and l.sold_team_id = c.team_id)::int as bought,
           coalesce(sum(l.sold_price_tenths) filter (where l.status = 'sold' and l.sold_team_id = c.team_id), 0)::int as spent,
           count(*) filter (where l.position = 'GK' and (
             (l.status = 'kept' and l.kept_team_id = c.team_id) or
             (l.status = 'sold' and l.sold_team_id = c.team_id)))::int as gk
    from auction_lots l
    where l.auction_id = c.auction_id
  ) x
  cross join lateral (select greatest(0, 24 - x.kept - x.bought) as open_slots) s
  where c.auction_id = p_auction
$$;
grant execute on function public.auction_club_state(uuid) to anon, authenticated;
```

- [ ] **Step 4: Run it and check it passes.** Run `npm run test:db -- auction`. Expected: PASS, 5 tests. Also run `npm run test:db -- existing-data-unchanged migrations privileges`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/0050_auction_schema.sql test/db/auction.db.test.ts
git commit -m "feat(auction): schema, RLS and club state in tenths"
```

### Task 3: bidding, the timer and the tick

**Files:**
- Create: `supabase/migrations/0051_auction_live.sql`
- Modify: `test/db/auction.db.test.ts` (append)

**Interfaces:**
- Consumes: Task 2's tables and `auction_club_state`.
- Produces:
  - `auction_now() → timestamptz`, for anon;
  - `auction_place_bid(p_lot uuid, p_amount int, p_team uuid default null) → jsonb {top, ends_at}`, for authenticated;
  - `auction_tick(p_auction uuid) → void`, for anon;
  - internal `auction__advance(p_auction uuid, p_now timestamptz)`, granted to nobody.
- Errors are raised as `P0001` with a plain sentence, which screens show as-is.

- [ ] **Step 1: Append the failing tests.** They need a running auction, so this step also adds the `live()` helper. It writes rows as the superuser, because the admin functions arrive in Task 4. Task 4 replaces `live()` with a version that uses them.

```ts
/** A live auction with two clubs and managers, written as the superuser. */
async function live(lots: { position?: "GK" | "DF" | "MF" | "FW" }[] = [{}, {}, {}]) {
  const season = (await one<{ id: string }>(
    "insert into seasons (number, name, slug, status) values (91, 'Season 91', 'season-91', 'upcoming') returning id",
  )).id;
  const a = (await one<{ id: string }>(
    "insert into auctions (season_id, status, gap_seconds) values ($1, 'live', 0) returning id", [season],
  )).id;
  const clubs = { a: await team("Alpha FC"), b: await team("Beta FC") };
  const mgr = { a: await makeProfile(db, { role: "manager" }), b: await makeProfile(db, { role: "manager" }) };
  for (const k of ["a", "b"] as const) {
    await db.query("update teams set manager_id = (select id from managers where profile_id = $1) where id = $2", [mgr[k], clubs[k]]);
    await db.query("insert into auction_clubs (auction_id, team_id) values ($1, $2)", [a, clubs[k]]);
  }
  const ids: string[] = [];
  for (const [i, l] of lots.entries()) {
    const p = await player(`Live ${i} ${Math.random().toString(36).slice(2, 7)}`, l.position ?? "MF");
    ids.push((await one<{ id: string }>(
      "insert into auction_lots (auction_id, player_id, position, order_no) values ($1, $2, $3, $4) returning id",
      [a, p, l.position ?? "MF", i + 1],
    )).id);
  }
  await db.query("select auction__advance($1, clock_timestamp())", [a]);
  return { auction: a, clubs, mgr, lots: ids };
}
const bid = (sub: string, lotId: string, amount: number, teamId: string | null = null) =>
  as(db, { role: "authenticated", sub }, (d) =>
    d.query<{ r: { top: number } }>("select auction_place_bid($1, $2, $3) as r", [lotId, amount, teamId]));
const lotRow = (id: string) => one<{ status: string; top_bid_tenths: number | null; top_team_id: string | null; ends_at: Date; sold_team_id: string | null; sold_price_tenths: number | null }>(
  "select * from auction_lots where id = $1", [id]);
const expire = (id: string) => db.query("update auction_lots set ends_at = clock_timestamp() - interval '1 second' where id = $1", [id]);
const tick = (auction: string) => as(db, { role: "anon" }, (d) => d.query("select auction_tick($1)", [auction]));

describe("auction_place_bid (§2.3)", () => {
  it("brings the first player up live with the auction's timer", async () => {
    const x = await live();
    const l = await lotRow(x.lots[0]);
    expect(l.status).toBe("live");
  });

  it("accepts an opening bid of 1.0 and a step above it", async () => {
    const x = await live();
    await bid(x.mgr.a, x.lots[0], 10);
    await bid(x.mgr.b, x.lots[0], 12);
    const l = await lotRow(x.lots[0]);
    expect(l.top_bid_tenths).toBe(12);
    expect(l.top_team_id).toBe(x.clubs.b);
  });

  it("refuses below 1.0, below top + step, against yourself, and above your max", async () => {
    const x = await live();
    await expect(bid(x.mgr.a, x.lots[0], 9)).rejects.toThrow(/opening bid is 1\.0/);
    await bid(x.mgr.a, x.lots[0], 10);
    await expect(bid(x.mgr.b, x.lots[0], 11)).rejects.toThrow(/at least 1\.2/);
    await expect(bid(x.mgr.a, x.lots[0], 20)).rejects.toThrow(/already the highest bidder/);
    await expect(bid(x.mgr.b, x.lots[0], 771)).rejects.toThrow(/max bid \(77\.0/);
  });

  it("refuses a club that is not in the auction, and an admin-only on-behalf bid from a manager", async () => {
    const x = await live();
    const outsider = await makeProfile(db, { role: "manager" });
    await expect(bid(outsider, x.lots[0], 10)).rejects.toThrow(/not in this auction/);
    await expect(bid(x.mgr.a, x.lots[0], 10, x.clubs.b)).rejects.toThrow(/Only an admin/);
  });

  it("resets the clock to T/2 for a bid with T/2 or less left, and leaves it otherwise", async () => {
    const x = await live();
    await db.query("update auction_lots set ends_at = clock_timestamp() + interval '15 seconds' where id = $1", [x.lots[0]]);
    await bid(x.mgr.a, x.lots[0], 10);
    let left = (+(await lotRow(x.lots[0])).ends_at - Date.now()) / 1000;
    expect(left).toBeGreaterThan(13); // unchanged
    await db.query("update auction_lots set ends_at = clock_timestamp() + interval '4 seconds' where id = $1", [x.lots[0]]);
    await bid(x.mgr.b, x.lots[0], 12);
    left = (+(await lotRow(x.lots[0])).ends_at - Date.now()) / 1000;
    expect(left).toBeGreaterThan(9);
    expect(left).toBeLessThan(10.5);
  });

  it("refuses a bid once time is up, or while paused", async () => {
    const x = await live();
    await expire(x.lots[0]);
    await expect(bid(x.mgr.a, x.lots[0], 10)).rejects.toThrow(/Time is up/);
    await db.query("update auctions set status = 'paused' where id = $1", [x.auction]);
    await expect(bid(x.mgr.a, x.lots[0], 10)).rejects.toThrow(/paused/);
  });

  it("blocks outfield bids when the last slots are for goalkeepers (§2.2)", async () => {
    const x = await live([{ position: "MF" }, { position: "GK" }]);
    // Alpha already has 22 outfield players and no goalkeeper: S = 2, G = 2.
    for (let i = 0; i < 22; i += 1) {
      const p = await player(`Filler ${i} ${Math.random().toString(36).slice(2, 7)}`);
      await db.query(
        `insert into auction_lots (auction_id, player_id, position, order_no, status, sold_team_id, sold_price_tenths, sale_seq)
         values ($1, $2, 'MF', $3, 'sold', $4, 10, $5)`, [x.auction, p, 100 + i, x.clubs.a, i + 1]);
    }
    await expect(bid(x.mgr.a, x.lots[0], 10)).rejects.toThrow(/last slots are for goalkeepers/);
    await bid(x.mgr.b, x.lots[0], 10); // Beta is not restricted
  });
});

describe("auction_tick (§2.4, §6.2)", () => {
  it("does nothing before time is up", async () => {
    const x = await live();
    await tick(x.auction);
    expect((await lotRow(x.lots[0])).status).toBe("live");
  });

  it("sells to the top bid when time is up, then brings up the next player in order", async () => {
    const x = await live();
    await bid(x.mgr.a, x.lots[0], 34);
    await expire(x.lots[0]);
    await tick(x.auction); // closes
    const sold = await lotRow(x.lots[0]);
    expect(sold.status).toBe("sold");
    expect(sold.sold_team_id).toBe(x.clubs.a);
    expect(sold.sold_price_tenths).toBe(34);
    await tick(x.auction); // gap is 0: brings up the next
    expect((await lotRow(x.lots[1])).status).toBe("live");
  });

  it("marks a player with no bids unsold", async () => {
    const x = await live();
    await expire(x.lots[0]);
    await tick(x.auction);
    expect((await lotRow(x.lots[0])).status).toBe("unsold");
  });

  it("is idempotent: a second tick on a closed sale changes nothing", async () => {
    const x = await live();
    await bid(x.mgr.a, x.lots[0], 10);
    await expire(x.lots[0]);
    await tick(x.auction);
    await tick(x.auction);
    await tick(x.auction);
    expect((await one<{ n: number }>("select count(*)::int n from auction_lots where status = 'sold'")).n).toBe(1);
  });

  it("pauses with end_of_queue when nothing is left", async () => {
    const x = await live([{}]);
    await expire(x.lots[0]);
    await tick(x.auction);
    await tick(x.auction);
    const a = await one<{ status: string }>("select status from auctions where id = $1", [x.auction]);
    expect(a.status).toBe("paused");
  });
});
```

- [ ] **Step 2: Run them and check they fail.** Run `npm run test:db -- auction`. Expected: FAIL, `function auction__advance(...) does not exist`.

- [ ] **Step 3: Write** `supabase/migrations/0051_auction_live.sql`

```sql
-- 0051 · Season 09 live auction: bidding, timer, tick (docs/14-season-09-auction.md §2.3, §2.4, §6.2).
-- Every time is clock_timestamp() taken AFTER the row locks, so a bid that waited
-- for a lock is judged at the moment it actually runs.

create or replace function public.auction_now()
returns timestamptz language sql volatile as $$ select clock_timestamp() $$;
grant execute on function public.auction_now() to anon, authenticated;

/* Brings up the admin's pick, else the next queued player in order. Caller holds the auction lock. */
create or replace function public.auction__advance(p_auction uuid, p_now timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare
  a        auctions%rowtype;
  v_lot    uuid;
  v_order  int;
  v_picked boolean := false;
begin
  select * into a from auctions where id = p_auction;

  if a.next_lot_id is not null
     and exists (select 1 from auction_lots where id = a.next_lot_id and status in ('queued', 'unsold')) then
    v_lot := a.next_lot_id;
    v_picked := true;
  else
    select id, order_no into v_lot, v_order from auction_lots
     where auction_id = a.id and status = 'queued' and order_no > a.serial_cursor
     order by order_no limit 1;
    if v_lot is null then
      select id, order_no into v_lot, v_order from auction_lots
       where auction_id = a.id and status = 'queued' order by order_no limit 1;
    end if;
  end if;

  if v_lot is null then
    update auctions set status = 'paused', next_lot_id = null, next_lot_at = null, paused_remaining_ms = null
     where id = a.id;
    insert into auction_events (auction_id, kind) values (a.id, 'end_of_queue');
    return;
  end if;

  update auction_lots
     set status = 'live', timer_seconds = a.timer_seconds, live_started_at = p_now,
         ends_at = p_now + make_interval(secs => a.timer_seconds),
         top_bid_tenths = null, top_team_id = null
   where id = v_lot;

  update auctions
     set current_lot_id = v_lot, next_lot_id = null, next_lot_at = null,
         serial_cursor = case when v_picked then serial_cursor else greatest(serial_cursor, v_order) end
   where id = a.id;
end;
$$;
revoke all on function public.auction__advance(uuid, timestamptz) from public, anon, authenticated;

create or replace function public.auction_place_bid(p_lot uuid, p_amount int, p_team uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  l       auction_lots%rowtype;
  a       auctions%rowtype;
  v_team  uuid;
  v_admin boolean := false;
  st      record;
  v_now   timestamptz;
  v_half  interval;
  v_ends  timestamptz;
begin
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null then raise exception 'That player is not up for sale.'; end if;
  select * into a from auctions where id = l.auction_id;
  v_now := clock_timestamp();

  if a.status = 'paused' then raise exception 'The auction is paused.'; end if;
  if a.status <> 'live' or a.current_lot_id is distinct from l.id or l.status <> 'live' then
    raise exception 'That player is not up for sale.';
  end if;
  if v_now >= l.ends_at then raise exception 'Time is up for this player.'; end if;

  if p_team is not null then
    if not public.has_capability('auction.run') then
      raise exception 'Only an admin can bid for another club.';
    end if;
    v_team := p_team;
    v_admin := true;
  else
    select t.id into v_team
      from teams t
      join auction_clubs c on c.team_id = t.id and c.auction_id = a.id
     where t.manager_id = public.current_manager_id()
     limit 1;
  end if;
  if v_team is null or not exists (select 1 from auction_clubs where auction_id = a.id and team_id = v_team) then
    raise exception 'Your club is not in this auction.';
  end if;

  if p_amount is null or p_amount < 10 then
    raise exception 'The opening bid is 1.0 CR.';
  end if;
  if l.top_bid_tenths is not null and p_amount < l.top_bid_tenths + a.step_tenths then
    raise exception 'Bid at least % CR.', to_char((l.top_bid_tenths + a.step_tenths) / 10.0, 'FM9990.0');
  end if;
  if l.top_team_id = v_team then
    raise exception 'You are already the highest bidder.';
  end if;

  select * into st from public.auction_club_state(a.id) s where s.team_id = v_team;
  if l.position <> 'GK' and not (st.open_slots > st.gk_needed or st.gk_needed = 0) then
    raise exception 'Your last slots are for goalkeepers.';
  end if;
  if p_amount > st.max_bid_tenths then
    raise exception 'Above your max bid (% CR).', to_char(st.max_bid_tenths / 10.0, 'FM9990.0');
  end if;

  insert into auction_bids (auction_id, lot_id, team_id, amount_tenths, placed_by, on_behalf)
  values (a.id, l.id, v_team, p_amount, auth.uid(), v_admin);

  v_half := make_interval(secs => coalesce(l.timer_seconds, a.timer_seconds) / 2.0);
  update auction_lots
     set top_bid_tenths = p_amount, top_team_id = v_team,
         ends_at = case when ends_at - v_now <= v_half then v_now + v_half else ends_at end
   where id = l.id
  returning ends_at into v_ends;

  return jsonb_build_object('top', p_amount, 'ends_at', v_ends);
end;
$$;
revoke all on function public.auction_place_bid(uuid, int, uuid) from public, anon;
grant execute on function public.auction_place_bid(uuid, int, uuid) to authenticated;

create or replace function public.auction_tick(p_auction uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  a     auctions%rowtype;
  l     auction_lots%rowtype;
  v_now timestamptz;
  v_seq int;
begin
  select * into a from auctions where id = p_auction for update;
  if a.id is null or a.status <> 'live' then return; end if;

  if a.current_lot_id is not null then
    select * into l from auction_lots where id = a.current_lot_id for update;
    v_now := clock_timestamp();
    if l.status = 'live' and v_now < l.ends_at then return; end if;

    if l.status = 'live' and l.top_team_id is not null then
      select coalesce(max(sale_seq), 0) + 1 into v_seq from auction_lots where auction_id = a.id;
      update auction_lots
         set status = 'sold', sold_team_id = l.top_team_id, sold_price_tenths = l.top_bid_tenths,
             sold_at = v_now, sale_seq = v_seq
       where id = l.id;
      insert into auction_events (auction_id, kind, lot_id, team_id, payload)
      values (a.id, 'sold', l.id, l.top_team_id, jsonb_build_object('price_tenths', l.top_bid_tenths));
    elsif l.status = 'live' then
      update auction_lots set status = 'unsold', ends_at = null where id = l.id;
      insert into auction_events (auction_id, kind, lot_id) values (a.id, 'unsold', l.id);
    end if;

    update auctions
       set current_lot_id = null, next_lot_at = v_now + make_interval(secs => a.gap_seconds)
     where id = a.id;
    return;
  end if;

  v_now := clock_timestamp();
  if a.next_lot_at is not null and v_now < a.next_lot_at then return; end if;
  perform public.auction__advance(a.id, v_now);
end;
$$;
revoke all on function public.auction_tick(uuid) from public;
grant execute on function public.auction_tick(uuid) to anon, authenticated;
```

- [ ] **Step 4: Run them and check they pass.** Run `npm run test:db -- auction`. Expected: PASS. Then run `npm run test:db`. Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/0051_auction_live.sql test/db/auction.db.test.ts
git commit -m "feat(auction): bid, T/2 timer rule and idempotent tick in SQL"
```

### Task 4: admin functions

**Files:**
- Create: `supabase/migrations/0052_auction_admin.sql`
- Modify: `test/db/auction.db.test.ts` (append, and replace `live()`)

**Interfaces:**
- Produces these functions, all granted to `authenticated` and all gated by `auction.run`:
  - `auction_create(p_season uuid) → uuid`
  - `auction_set_clubs(p_auction uuid, p_teams uuid[]) → void`
  - `auction_add_lots(p_auction uuid, p_rows jsonb) → int`, where `p_rows` is `[{player_id, position, prev_club_name}]`
  - `auction_set_order(p_auction uuid, p_lots uuid[]) → void`
  - `auction_keep(p_lot uuid, p_team uuid) → void`
  - `auction_unkeep(p_lot uuid) → void`
  - `auction_withdraw(p_lot uuid) → void`
  - `auction_settings(p_auction uuid, p_timer int, p_step int, p_gap int) → void`
  - `auction_start(p_auction uuid) → void`
  - `auction_pause(p_auction uuid) → void`
  - `auction_resume(p_auction uuid) → void`
  - `auction_pick(p_lot uuid) → void`
  - `auction_requeue(p_lot uuid) → void`
  - `auction_undo_last(p_auction uuid) → void`
  - `auction_finish(p_auction uuid) → void`
  - `auction_reopen(p_auction uuid) → void`
  - `auction_confirm(p_auction uuid, p_phrase text) → jsonb {players}`

- [ ] **Step 1: Append the failing tests**

```ts
async function admin() {
  return makeProfile(db, { role: "admin", isSuperAdmin: true });
}
const run = <T = unknown>(sub: string, sql: string, params: unknown[] = []) =>
  as(db, { role: "authenticated", sub }, (d) => d.query<T>(sql, params));

/** The real path: create → clubs → pool → start, through the admin functions. */
async function viaAdmin(positions: ("GK" | "DF" | "MF" | "FW")[] = ["MF", "MF", "MF"]) {
  const adm = await admin();
  const season = (await one<{ id: string }>(
    "insert into seasons (number, name, slug, status) values (92, 'Season 92', 'season-92', 'upcoming') returning id",
  )).id;
  const clubs = { a: await team("Gamma FC"), b: await team("Delta FC") };
  const mgr = { a: await makeProfile(db, { role: "manager" }), b: await makeProfile(db, { role: "manager" }) };
  for (const k of ["a", "b"] as const)
    await db.query("update teams set manager_id = (select id from managers where profile_id = $1) where id = $2", [mgr[k], clubs[k]]);
  const auction = (await run<{ id: string }>(adm, "select auction_create($1) as id", [season])).rows[0].id;
  await run(adm, "select auction_set_clubs($1, $2)", [auction, [clubs.a, clubs.b]]);
  const rows = [];
  for (const [i, pos] of positions.entries())
    rows.push({ player_id: await player(`Pool ${i} ${Math.random().toString(36).slice(2, 7)}`, pos), position: pos, prev_club_name: null });
  await run(adm, "select auction_add_lots($1, $2::jsonb)", [auction, JSON.stringify(rows)]);
  await run(adm, "select auction_settings($1, 20, 2, 0)", [auction]);
  const lots = (await db.query<{ id: string }>("select id from auction_lots where auction_id = $1 order by order_no", [auction])).rows.map((r) => r.id);
  return { adm, season, auction, clubs, mgr, lots };
}

describe("admin functions (§4)", () => {
  it("refuses a non-admin", async () => {
    const m = await makeProfile(db, { role: "manager" });
    const season = (await one<{ id: string }>("insert into seasons (number, name, slug, status) values (93, 'S93', 's-93', 'upcoming') returning id")).id;
    await expect(run(m, "select auction_create($1)", [season])).rejects.toThrow(/auction\.run/);
  });

  it("refuses the same player twice in the pool (D2)", async () => {
    const x = await viaAdmin();
    const dupe = (await one<{ player_id: string }>("select player_id from auction_lots where id = $1", [x.lots[0]])).player_id;
    await expect(
      run(x.adm, "select auction_add_lots($1, $2::jsonb)", [x.auction, JSON.stringify([{ player_id: dupe, position: "MF", prev_club_name: null }])]),
    ).rejects.toThrow();
  });

  it("keeps at most two players per club, ranked 1 and 2, and only in setup", async () => {
    const x = await viaAdmin(["MF", "MF", "MF", "MF"]);
    await run(x.adm, "select auction_keep($1, $2)", [x.lots[0], x.clubs.a]);
    await run(x.adm, "select auction_keep($1, $2)", [x.lots[1], x.clubs.a]);
    await expect(run(x.adm, "select auction_keep($1, $2)", [x.lots[2], x.clubs.a])).rejects.toThrow(/at most 2/);
    const s = await one<{ start_tenths: number }>("select * from auction_club_state($1) where team_id = $2", [x.auction, x.clubs.a]);
    expect(s.start_tenths).toBe(820);
    await run(x.adm, "select auction_unkeep($1)", [x.lots[0]]);
    expect((await one<{ keep_rank: number }>("select keep_rank from auction_lots where id = $1", [x.lots[1]])).keep_rank).toBe(1);
  });

  it("start refuses a club with no manager login", async () => {
    const x = await viaAdmin();
    await db.query("update teams set manager_id = null where id = $1", [x.clubs.b]);
    await expect(run(x.adm, "select auction_start($1)", [x.auction])).rejects.toThrow(/no manager login/);
  });

  it("pause freezes the clock; resume restores the time left", async () => {
    const x = await viaAdmin();
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await db.query("update auction_lots set ends_at = clock_timestamp() + interval '8 seconds' where id = $1", [x.lots[0]]);
    await run(x.adm, "select auction_pause($1)", [x.auction]);
    const paused = await one<{ paused_remaining_ms: number }>("select paused_remaining_ms from auctions where id = $1", [x.auction]);
    expect(paused.paused_remaining_ms).toBeGreaterThan(7000);
    await run(x.adm, "select auction_resume($1)", [x.auction]);
    const left = (+(await lotRow(x.lots[0])).ends_at - Date.now()) / 1000;
    expect(left).toBeGreaterThan(7);
  });

  it("pick brings any player up next, then the fixed order continues (D10)", async () => {
    const x = await viaAdmin(["MF", "MF", "MF", "MF"]);
    await run(x.adm, "select auction_start($1)", [x.auction]); // lot 0 live
    await expire(x.lots[0]);
    await tick(x.auction); // lot 0 unsold, gap 0
    await run(x.adm, "select auction_pause($1)", [x.auction]);
    await run(x.adm, "select auction_pick($1)", [x.lots[3]]);
    await run(x.adm, "select auction_resume($1)", [x.auction]);
    expect((await lotRow(x.lots[3])).status).toBe("live");
    await expire(x.lots[3]);
    await tick(x.auction);
    await tick(x.auction);
    expect((await lotRow(x.lots[1])).status).toBe("live"); // order resumes after lot 0
  });

  it("requeue sends an unsold player to the end of the order (D9)", async () => {
    const x = await viaAdmin(["MF", "MF"]);
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await expire(x.lots[0]);
    await tick(x.auction);
    await run(x.adm, "select auction_requeue($1)", [x.lots[0]]);
    const r = await one<{ status: string; order_no: number }>("select status, order_no from auction_lots where id = $1", [x.lots[0]]);
    expect(r.status).toBe("queued");
    expect(r.order_no).toBe(3);
  });

  it("undo reverses only the last sale, once, and restores the club exactly (D12)", async () => {
    const x = await viaAdmin(["MF", "MF", "MF"]);
    await run(x.adm, "select auction_start($1)", [x.auction]);
    await bid(x.mgr.a, x.lots[0], 50); await expire(x.lots[0]); await tick(x.auction); await tick(x.auction);
    const before = await one("select * from auction_club_state($1) where team_id = $2", [x.auction, x.clubs.a]);
    await bid(x.mgr.a, x.lots[1], 80); await expire(x.lots[1]); await tick(x.auction);
    await run(x.adm, "select auction_pause($1)", [x.auction]);
    await run(x.adm, "select auction_undo_last($1)", [x.auction]);
    expect((await lotRow(x.lots[1])).status).toBe("queued");
    expect(await one("select * from auction_club_state($1) where team_id = $2", [x.auction, x.clubs.a])).toEqual(before);
    expect((await one<{ n: number }>("select count(*)::int n from auction_bids where lot_id = $1 and void", [x.lots[1]])).n).toBe(1);
    await expect(run(x.adm, "select auction_undo_last($1)", [x.auction])).rejects.toThrow(/Nothing to undo/);
  });

  it("finish → confirm writes Season squads for sold and kept players only", async () => {
    const x = await viaAdmin(["GK", "MF", "MF"]);
    await run(x.adm, "select auction_keep($1, $2)", [x.lots[0], x.clubs.b]);
    await run(x.adm, "select auction_start($1)", [x.auction]); // lot 1 live (lot 0 kept)
    await bid(x.mgr.a, x.lots[1], 30); await expire(x.lots[1]); await tick(x.auction); await tick(x.auction);
    await expire(x.lots[2]); await tick(x.auction); // unsold
    await run(x.adm, "select auction_finish($1)", [x.auction]);
    await expect(run(x.adm, "select auction_confirm($1, 'yes')", [x.auction])).rejects.toThrow(/Type CONFIRM SEASON 92/);
    await run(x.adm, "select auction_confirm($1, 'CONFIRM SEASON 92')", [x.auction]);
    const rows = (await db.query<{ team_id: string }>("select team_id from roster_memberships where season_id = $1 and left_on is null", [x.season])).rows;
    expect(rows.map((r) => r.team_id).sort()).toEqual([x.clubs.a, x.clubs.b].sort());
    const p = await one<{ team_id: string }>("select team_id from players where id = (select player_id from auction_lots where id = $1)", [x.lots[1]]);
    expect(p.team_id).toBe(x.clubs.a);
    expect((await one<{ status: string }>("select status from auctions where id = $1", [x.auction])).status).toBe("confirmed");
  });
});
```

- [ ] **Step 2: Run them and check they fail.** Run `npm run test:db -- auction`. Expected: FAIL, `function auction_create(uuid) does not exist`.

- [ ] **Step 3: Write** `supabase/migrations/0052_auction_admin.sql`

```sql
-- 0052 · Season 09 live auction: admin functions (docs/14-season-09-auction.md §4, §6.1).

create or replace function public.auction__require_admin()
returns void language plpgsql stable as $$
begin
  if not public.has_capability('auction.run') then
    raise exception 'Permission denied: running the auction needs the auction.run capability';
  end if;
end $$;

create or replace function public.auction__lock(p_auction uuid, p_allowed auction_status[])
returns auctions language plpgsql as $$
declare a auctions%rowtype;
begin
  select * into a from auctions where id = p_auction for update;
  if a.id is null then raise exception 'Auction not found.'; end if;
  if not (a.status = any (p_allowed)) then
    raise exception 'Not possible while the auction is %.', a.status;
  end if;
  return a;
end $$;

create or replace function public.auction__event(
  p_auction uuid, p_kind auction_event_kind, p_lot uuid default null,
  p_team uuid default null, p_payload jsonb default '{}'::jsonb)
returns void language sql as $$
  insert into auction_events (auction_id, kind, lot_id, team_id, payload, actor)
  values (p_auction, p_kind, p_lot, p_team, p_payload, auth.uid())
$$;

revoke all on function public.auction__require_admin() from public, anon, authenticated;
revoke all on function public.auction__lock(uuid, auction_status[]) from public, anon, authenticated;
revoke all on function public.auction__event(uuid, auction_event_kind, uuid, uuid, jsonb) from public, anon, authenticated;

create or replace function public.auction_create(p_season uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_status season_status;
begin
  perform auction__require_admin();
  select status into v_status from seasons where id = p_season;
  if v_status is null then raise exception 'Season not found.'; end if;
  if v_status = 'completed' then raise exception 'That season is closed.'; end if;
  insert into auctions (season_id, created_by) values (p_season, auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.auction_set_clubs(p_auction uuid, p_teams uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup']::auction_status[]);
  if exists (select 1 from auction_lots where auction_id = p_auction and status = 'kept'
             and not (kept_team_id = any (p_teams))) then
    raise exception 'A club you removed has kept players. Remove those first.';
  end if;
  delete from auction_clubs where auction_id = p_auction and not (team_id = any (p_teams));
  insert into auction_clubs (auction_id, team_id)
  select p_auction, t from unnest(p_teams) t on conflict do nothing;
end $$;

create or replace function public.auction_add_lots(p_auction uuid, p_rows jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare v_start int; v_count int;
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup']::auction_status[]);
  select coalesce(max(order_no), 0) into v_start from auction_lots where auction_id = p_auction;
  insert into auction_lots (auction_id, player_id, position, prev_club_name, order_no)
  select p_auction, r.player_id, r.position, nullif(trim(r.prev_club_name), ''),
         v_start + row_number() over ()
  from jsonb_to_recordset(p_rows) as r (player_id uuid, position player_position, prev_club_name text);
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create or replace function public.auction_set_order(p_auction uuid, p_lots uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup']::auction_status[]);
  if (select count(*) from auction_lots where auction_id = p_auction) <> cardinality(p_lots)
     or exists (select 1 from auction_lots where auction_id = p_auction and not (id = any (p_lots))) then
    raise exception 'The new order must list every player in the pool exactly once.';
  end if;
  set constraints auction_lots_order_unique deferred;
  update auction_lots set order_no = array_position(p_lots, id) where auction_id = p_auction;
end $$;

create or replace function public.auction_keep(p_lot uuid, p_team uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l auction_lots%rowtype; v_n int;
begin
  perform auction__require_admin();
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null then raise exception 'Player not found in the pool.'; end if;
  perform auction__lock(l.auction_id, array['setup']::auction_status[]);
  if l.status <> 'queued' then raise exception 'Only a player still in the pool can be kept.'; end if;
  if not exists (select 1 from auction_clubs where auction_id = l.auction_id and team_id = p_team) then
    raise exception 'That club is not in this auction.';
  end if;
  select count(*) into v_n from auction_lots where auction_id = l.auction_id and kept_team_id = p_team and status = 'kept';
  if v_n >= 2 then raise exception 'A club can keep at most 2 players.'; end if;
  update auction_lots set status = 'kept', kept_team_id = p_team, keep_rank = v_n + 1 where id = p_lot;
end $$;

create or replace function public.auction_unkeep(p_lot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l auction_lots%rowtype;
begin
  perform auction__require_admin();
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null or l.status <> 'kept' then raise exception 'That player is not kept.'; end if;
  perform auction__lock(l.auction_id, array['setup']::auction_status[]);
  update auction_lots set status = 'queued', kept_team_id = null, keep_rank = null where id = p_lot;
  update auction_lots set keep_rank = 1
   where auction_id = l.auction_id and kept_team_id = l.kept_team_id and status = 'kept' and keep_rank = 2;
end $$;

create or replace function public.auction_withdraw(p_lot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l auction_lots%rowtype;
begin
  perform auction__require_admin();
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null or l.status not in ('queued', 'unsold') then
    raise exception 'Only a queued or unsold player can be withdrawn.';
  end if;
  perform auction__lock(l.auction_id, array['setup', 'paused', 'live']::auction_status[]);
  update auction_lots set status = 'withdrawn' where id = p_lot;
  perform auction__event(l.auction_id, 'withdraw', p_lot);
end $$;

create or replace function public.auction_settings(p_auction uuid, p_timer int, p_step int, p_gap int)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup', 'live', 'paused', 'finished']::auction_status[]);
  update auctions set timer_seconds = p_timer, step_tenths = p_step, gap_seconds = p_gap where id = p_auction;
  perform auction__event(p_auction, 'settings', null, null,
    jsonb_build_object('timer_seconds', p_timer, 'step_tenths', p_step, 'gap_seconds', p_gap));
end $$;

create or replace function public.auction_start(p_auction uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_missing text;
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup']::auction_status[]);
  if (select count(*) from auction_clubs where auction_id = p_auction) < 2 then
    raise exception 'Choose at least two clubs.';
  end if;
  select string_agg(t.name, ', ') into v_missing
    from auction_clubs c join teams t on t.id = c.team_id
   where c.auction_id = p_auction and t.manager_id is null;
  if v_missing is not null then raise exception '% has no manager login.', v_missing; end if;
  if not exists (select 1 from auction_lots where auction_id = p_auction and status = 'queued') then
    raise exception 'The pool is empty.';
  end if;
  update auctions set status = 'live', started_at = clock_timestamp() where id = p_auction;
  perform auction__event(p_auction, 'start');
  perform auction__advance(p_auction, clock_timestamp());
end $$;

create or replace function public.auction_pause(p_auction uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a auctions%rowtype; v_left int;
begin
  perform auction__require_admin();
  a := auction__lock(p_auction, array['live']::auction_status[]);
  if a.current_lot_id is not null then
    select greatest(0, floor(extract(epoch from (ends_at - clock_timestamp())) * 1000))::int into v_left
      from auction_lots where id = a.current_lot_id and status = 'live';
  end if;
  update auctions set status = 'paused', paused_remaining_ms = v_left where id = p_auction;
  perform auction__event(p_auction, 'pause', a.current_lot_id);
end $$;

create or replace function public.auction_resume(p_auction uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a auctions%rowtype; v_now timestamptz := clock_timestamp();
begin
  perform auction__require_admin();
  a := auction__lock(p_auction, array['paused']::auction_status[]);
  update auctions set status = 'live', paused_remaining_ms = null where id = p_auction;
  if a.current_lot_id is not null then
    update auction_lots
       set ends_at = v_now + make_interval(secs => coalesce(a.paused_remaining_ms, 0) / 1000.0)
     where id = a.current_lot_id and status = 'live';
  else
    perform auction__advance(p_auction, v_now);
  end if;
  perform auction__event(p_auction, 'resume', a.current_lot_id);
end $$;

create or replace function public.auction_pick(p_lot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l auction_lots%rowtype;
begin
  perform auction__require_admin();
  select * into l from auction_lots where id = p_lot;
  if l.id is null or l.status not in ('queued', 'unsold') then
    raise exception 'Only a queued or unsold player can be picked.';
  end if;
  perform auction__lock(l.auction_id, array['paused']::auction_status[]);
  update auctions set next_lot_id = p_lot where id = l.auction_id;
  perform auction__event(l.auction_id, 'pick', p_lot);
end $$;

create or replace function public.auction_requeue(p_lot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l auction_lots%rowtype; v_end int;
begin
  perform auction__require_admin();
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null or l.status <> 'unsold' then raise exception 'Only an unsold player can be re-queued.'; end if;
  perform auction__lock(l.auction_id, array['live', 'paused']::auction_status[]);
  select coalesce(max(order_no), 0) + 1 into v_end from auction_lots where auction_id = l.auction_id;
  update auction_lots set status = 'queued', order_no = v_end where id = p_lot;
  perform auction__event(l.auction_id, 'requeue', p_lot);
end $$;

create or replace function public.auction_undo_last(p_auction uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a auctions%rowtype; l auction_lots%rowtype;
begin
  perform auction__require_admin();
  a := auction__lock(p_auction, array['live', 'paused']::auction_status[]);
  if a.current_lot_id is not null and exists (
       select 1 from auction_lots where id = a.current_lot_id and status = 'live' and top_bid_tenths is not null) then
    raise exception 'Undo is only possible before the next player gets a bid.';
  end if;
  select * into l from auction_lots
   where auction_id = p_auction and status = 'sold' order by sale_seq desc limit 1 for update;
  if l.id is null or l.sale_seq <= a.undo_floor then raise exception 'Nothing to undo.'; end if;

  update auction_bids set void = true where lot_id = l.id;
  update auction_lots
     set status = 'queued', sold_team_id = null, sold_price_tenths = null, sold_at = null, sale_seq = null,
         top_bid_tenths = null, top_team_id = null, ends_at = null
   where id = l.id;
  update auctions
     set next_lot_id = l.id,
         undo_floor = coalesce((select max(sale_seq) from auction_lots where auction_id = p_auction and status = 'sold'), 0)
   where id = p_auction;
  perform auction__event(p_auction, 'undo', l.id, l.sold_team_id,
    jsonb_build_object('price_tenths', l.sold_price_tenths));
end $$;

create or replace function public.auction_finish(p_auction uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a auctions%rowtype;
begin
  perform auction__require_admin();
  a := auction__lock(p_auction, array['live', 'paused']::auction_status[]);
  if a.current_lot_id is not null then
    if exists (select 1 from auction_lots where id = a.current_lot_id and status = 'live' and top_bid_tenths is not null) then
      raise exception 'Let the current player close first.';
    end if;
    update auction_lots set status = 'queued', ends_at = null where id = a.current_lot_id and status = 'live';
  end if;
  update auctions set status = 'finished', finished_at = clock_timestamp(), current_lot_id = null,
                      next_lot_id = null, next_lot_at = null, paused_remaining_ms = null
   where id = p_auction;
  perform auction__event(p_auction, 'finish');
end $$;

create or replace function public.auction_reopen(p_auction uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['finished']::auction_status[]);
  update auctions set status = 'paused', finished_at = null where id = p_auction;
  perform auction__event(p_auction, 'reopen');
end $$;

/*
  The one write to existing rows (D14): sold and kept players join their club for
  the auction's season. Uses the internal-write flag so the players column guards
  treat it as the system acting, scoped to this transaction.
*/
create or replace function public.auction_confirm(p_auction uuid, p_phrase text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a       auctions%rowtype;
  v_name  text;
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_count int;
begin
  perform auction__require_admin();
  a := auction__lock(p_auction, array['finished']::auction_status[]);
  select name into v_name from seasons where id = a.season_id;
  if upper(trim(coalesce(p_phrase, ''))) <> 'CONFIRM ' || upper(v_name) then
    raise exception 'Type CONFIRM % to confirm.', upper(v_name);
  end if;

  perform set_config('vfa.internal_write', 'on', true);

  with squad as (
    select l.player_id, l.position, coalesce(l.sold_team_id, l.kept_team_id) as team_id
    from auction_lots l
    where l.auction_id = p_auction and l.status in ('sold', 'kept')
  )
  update players p
     set team_id = s.team_id, position = s.position, captain_rank = null
    from squad s where p.id = s.player_id;

  insert into roster_memberships (season_id, team_id, player_id, name, position, jersey_no, joined_on)
  select a.season_id, coalesce(l.sold_team_id, l.kept_team_id), p.id, p.name, l.position, p.jersey_no, v_today
  from auction_lots l join players p on p.id = l.player_id
  where l.auction_id = p_auction and l.status in ('sold', 'kept')
    and not exists (
      select 1 from roster_memberships r
       where r.season_id = a.season_id and r.player_id = p.id
         and r.team_id = coalesce(l.sold_team_id, l.kept_team_id) and r.left_on is null);
  get diagnostics v_count = row_count;

  perform set_config('vfa.internal_write', 'off', true);

  update auctions set status = 'confirmed', confirmed_at = clock_timestamp() where id = p_auction;
  perform auction__event(p_auction, 'confirm', null, null, jsonb_build_object('players', v_count));
  return jsonb_build_object('players', v_count);
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'auction_create(uuid)', 'auction_set_clubs(uuid, uuid[])', 'auction_add_lots(uuid, jsonb)',
    'auction_set_order(uuid, uuid[])', 'auction_keep(uuid, uuid)', 'auction_unkeep(uuid)',
    'auction_withdraw(uuid)', 'auction_settings(uuid, int, int, int)', 'auction_start(uuid)',
    'auction_pause(uuid)', 'auction_resume(uuid)', 'auction_pick(uuid)', 'auction_requeue(uuid)',
    'auction_undo_last(uuid)', 'auction_finish(uuid)', 'auction_reopen(uuid)', 'auction_confirm(uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
```

- [ ] **Step 4: Run them and check they pass.** Run `npm run test:db -- auction`. Expected: PASS. If `auction_confirm` fails on a `players` column guard, read that trigger in `supabase/migrations` (grep `enforce_player`) and confirm it honours `is_internal_write()`. If it doesn't, stop and report; don't weaken the guard. Then run `npm run test:db`. Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/0052_auction_admin.sql test/db/auction.db.test.ts
git commit -m "feat(auction): admin functions — setup, pause/resume, pick, requeue, undo, finish, confirm"
```

### Task 5: regenerate types

**Files:** Modify: `src/lib/database.types.ts`

- [ ] **Step 1:** Run `npm run db:types:local`. Expected: `database.types.ts` gains the `auctions`, `auction_*` tables, the three enums, `"auction.run"` in `admin_capability`, and the new functions.
- [ ] **Step 2:** Run `npm run typecheck`. Expected: PASS. `CAPABILITY_LABELS` already has `"auction.run"` from Task 1.
- [ ] **Step 3: Commit**

```bash
git add src/lib/database.types.ts
git commit -m "chore(db): types for the auction tables and functions"
```

---

## Phase 2 — TypeScript engine and live state

### Task 6: the pure engine

**Files:**
- Create: `src/features/auction-live/lib/engine.ts`
- Test: `src/features/auction-live/lib/engine.test.ts`

**Interfaces:**
- Produces:
  - `clubState(i: ClubInput): ClubState`
  - `outfieldAllowed(s: ClubState): boolean`
  - `bidRefusal(s: ClubState, b: BidContext): Refusal | null`
  - `bidOptions(top: number | null, step: number): BidOptions`
  - `extendedEndsAt(endsAtMs: number, nowMs: number, timerSeconds: number): number`
  - `formatCR(tenths: number): string`
- Its names and numbers must match `auction_club_state` exactly. The test vectors are the same as Task 2's.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { bidOptions, bidRefusal, clubState, extendedEndsAt, formatCR, outfieldAllowed } from "./engine";

const none = { kept: 0, keptGk: 0, purchases: [] as { price: number; gk: boolean }[] };

describe("clubState — same vectors as test/db/auction.db.test.ts", () => {
  it("77.0 / 72.0 / 61.0 max bid with 0 / 1 / 2 kept", () => {
    expect(clubState(none).maxBid).toBe(770);
    expect(clubState({ ...none, kept: 1 }).maxBid).toBe(720);
    const two = clubState({ ...none, kept: 2 });
    expect(two.maxBid).toBe(610);
    expect(two.start).toBe(820);
  });
  it("20 + 15 + 10 → 34.0 additional, 35.0 max (Scenario C)", () => {
    const s = clubState({ ...none, purchases: [200, 150, 100].map((price) => ({ price, gk: false })) });
    expect(s.additional).toBe(340);
    expect(s.maxBid).toBe(350);
    expect(s.openSlots).toBe(21);
  });
  it("from 24 players max bid = all money left", () => {
    const purchases = Array.from({ length: 24 }, (_, i) => ({ price: 10, gk: i < 2 }));
    const s = clubState({ ...none, purchases });
    expect(s.openSlots).toBe(0);
    expect(s.maxBid).toBe(760);
  });
});

describe("goalkeeper rule (§2.2)", () => {
  const outfield = (n: number, gk = 0) =>
    clubState({ ...none, purchases: [...Array(n).fill({ price: 10, gk: false }), ...Array(gk).fill({ price: 10, gk: true })] });
  it("22 outfield, 0 GK: outfield blocked", () => expect(outfieldAllowed(outfield(22))).toBe(false));
  it("21 outfield, 1 GK: allowed (2 slots > 1 needed)", () => expect(outfieldAllowed(outfield(21, 1))).toBe(true));
  it("22 outfield, 1 GK: blocked (1 slot, 1 needed)", () => expect(outfieldAllowed(outfield(22, 1))).toBe(false));
  it("2 GK already: never blocked", () => expect(outfieldAllowed(outfield(22, 2))).toBe(true));
});

describe("bidRefusal (§2.3)", () => {
  const s = clubState(none);
  const ctx = { position: "MF" as const, amount: 10, top: null, step: 2, leading: false, live: true };
  it("accepts an opening 1.0", () => expect(bidRefusal(s, ctx)).toBeNull());
  it("refuses while not live", () => expect(bidRefusal(s, { ...ctx, live: false })?.code).toBe("paused"));
  it("refuses the leader", () => expect(bidRefusal(s, { ...ctx, top: 10, amount: 12, leading: true })?.code).toBe("leading"));
  it("refuses below top + step", () => expect(bidRefusal(s, { ...ctx, top: 10, amount: 11 })).toEqual({ code: "tooLow", min: 12 }));
  it("refuses above max", () => expect(bidRefusal(s, { ...ctx, amount: 771 })).toEqual({ code: "aboveMax", max: 770 }));
});

describe("bidOptions (D8)", () => {
  it("opening: main 1.0, quick buttons from 0", () => expect(bidOptions(null, 2)).toEqual({ main: 10, plus1: 10, plus2: 20, plus5: 50 }));
  it("after 12.4 with step 0.2", () => expect(bidOptions(124, 2)).toEqual({ main: 126, plus1: 134, plus2: 144, plus5: 174 }));
});

describe("timer (D7)", () => {
  it("leaves the clock when more than T/2 is left", () => expect(extendedEndsAt(15_000, 0, 20)).toBe(15_000));
  it("resets to T/2 at or under T/2", () => {
    expect(extendedEndsAt(7_000, 0, 20)).toBe(10_000);
    expect(extendedEndsAt(10_000, 0, 20)).toBe(10_000);
  });
});

it("formats tenths with one decimal", () => {
  expect(formatCR(586)).toBe("58.6");
  expect(formatCR(10)).toBe("1.0");
});
```

- [ ] **Step 2: Run it and check it fails.** Run `npx vitest run src/features/auction-live/lib/engine.test.ts`. Expected: FAIL, module not found.

- [ ] **Step 3: Write** `src/features/auction-live/lib/engine.ts`

```ts
/**
 * The Season 09 live auction rules, in integer tenths of a CR.
 * Mirrors public.auction_club_state / auction_place_bid (migrations 0050–0051);
 * the database is the authority, this is for showing numbers instantly.
 */
export const TOTAL = 1000;
export const RESERVE = 10;
export const MIN_SQUAD = 24;
export const MIN_GK = 2;
export const OPENING_BID = 10;

export type Position = "GK" | "DF" | "MF" | "FW";
export const keepCut = (n: number) => (n <= 0 ? 0 : n === 1 ? 60 : 180);

export type ClubInput = { kept: number; keptGk: number; purchases: { price: number; gk: boolean }[] };
export type ClubState = {
  start: number; spent: number; signed: number; gk: number;
  openSlots: number; gkNeeded: number; additional: number; maxBid: number;
};

export function clubState(i: ClubInput): ClubState {
  const start = TOTAL - keepCut(i.kept);
  const spent = i.purchases.reduce((sum, p) => sum + p.price, 0);
  const signed = i.kept + i.purchases.length;
  const gk = i.keptGk + i.purchases.filter((p) => p.gk).length;
  const openSlots = Math.max(0, MIN_SQUAD - signed);
  const additional = start - spent - RESERVE * openSlots;
  return {
    start, spent, signed, gk, openSlots,
    gkNeeded: Math.max(0, MIN_GK - gk),
    additional,
    maxBid: openSlots > 0 ? additional + RESERVE : additional,
  };
}

/** §2.2: outfield bids need a slot to spare beyond the goalkeepers still needed. */
export const outfieldAllowed = (s: ClubState) => s.openSlots > s.gkNeeded || s.gkNeeded === 0;

export type BidContext = {
  position: Position; amount: number; top: number | null; step: number; leading: boolean; live: boolean;
};
export type Refusal =
  | { code: "paused" } | { code: "leading" } | { code: "gkOnly" }
  | { code: "tooLow"; min: number } | { code: "aboveMax"; max: number };

export function bidRefusal(s: ClubState, b: BidContext): Refusal | null {
  if (!b.live) return { code: "paused" };
  if (b.leading) return { code: "leading" };
  if (b.position !== "GK" && !outfieldAllowed(s)) return { code: "gkOnly" };
  const min = b.top === null ? OPENING_BID : b.top + b.step;
  if (b.amount < min) return { code: "tooLow", min };
  if (b.amount > s.maxBid) return { code: "aboveMax", max: s.maxBid };
  return null;
}

export type BidOptions = { main: number; plus1: number; plus2: number; plus5: number };
/** D8: the main button adds the step; +1/+2/+5 add to the current bid (0 before any bid), never below 1.0. */
export function bidOptions(top: number | null, step: number): BidOptions {
  const base = top ?? 0;
  const at = (n: number) => Math.max(OPENING_BID, base + n);
  return { main: top === null ? OPENING_BID : top + step, plus1: at(10), plus2: at(20), plus5: at(50) };
}

/** D7: a bid with T/2 or less left resets the clock to T/2. */
export function extendedEndsAt(endsAtMs: number, nowMs: number, timerSeconds: number): number {
  const half = (timerSeconds * 1000) / 2;
  return endsAtMs - nowMs <= half ? nowMs + half : endsAtMs;
}

export const formatCR = (tenths: number) => (tenths / 10).toFixed(1);
```

- [ ] **Step 4: Run it and check it passes.** Run `npx vitest run src/features/auction-live/lib/engine.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/auction-live/lib/engine.ts src/features/auction-live/lib/engine.test.ts
git commit -m "feat(auction-live): pure rules engine in tenths, same vectors as SQL"
```

### Task 7: snapshot types and the change reducer

**Files:**
- Create: `src/features/auction-live/lib/snapshot.ts`
- Test: `src/features/auction-live/lib/snapshot.test.ts`

**Interfaces:**
- Produces the types `Snapshot`, `AuctionRow`, `LotRow`, `ClubRow`, `BidRow`, `Change`, plus:
  - `applyChange(s: Snapshot, c: Change): { next: Snapshot; refreshClubs: boolean }`
  - `currentLot(s: Snapshot): LotRow | null`
  - `remainingMs(s: Snapshot, serverNowMs: number): number | null`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { applyChange, currentLot, remainingMs, type Snapshot } from "./snapshot";

const base: Snapshot = {
  auction: { id: "a", status: "live", timer_seconds: 20, step_tenths: 2, gap_seconds: 4, current_lot_id: "l1",
    next_lot_id: null, next_lot_at: null, paused_remaining_ms: null, season_id: "s" },
  lots: [{ id: "l1", auction_id: "a", player_id: "p1", position: "MF", prev_club_name: null, order_no: 1, status: "live",
    kept_team_id: null, keep_rank: null, timer_seconds: 20, ends_at: "2026-11-09T10:00:20.000Z", top_bid_tenths: null,
    top_team_id: null, sold_team_id: null, sold_price_tenths: null, sale_seq: null, player_name: "A", photo_url: null }],
  clubs: [], bids: [],
};

describe("applyChange", () => {
  it("merges a lot update and keeps the joined player name", () => {
    const { next, refreshClubs } = applyChange(base, { table: "auction_lots", eventType: "UPDATE",
      new: { ...base.lots[0], top_bid_tenths: 12, player_name: undefined } });
    expect(next.lots[0].top_bid_tenths).toBe(12);
    expect(next.lots[0].player_name).toBe("A");
    expect(refreshClubs).toBe(false);
  });
  it("asks for a club refresh when a lot's status changes", () => {
    const { refreshClubs } = applyChange(base, { table: "auction_lots", eventType: "UPDATE", new: { ...base.lots[0], status: "sold" } });
    expect(refreshClubs).toBe(true);
  });
  it("prepends a bid, and drops it when voided", () => {
    const bid = { id: "b1", lot_id: "l1", team_id: "t", amount_tenths: 10, placed_at: "x", on_behalf: false, void: false };
    const one = applyChange(base, { table: "auction_bids", eventType: "INSERT", new: bid }).next;
    expect(one.bids).toHaveLength(1);
    const gone = applyChange(one, { table: "auction_bids", eventType: "UPDATE", new: { ...bid, void: true } }).next;
    expect(gone.bids).toHaveLength(0);
  });
});

describe("remainingMs", () => {
  it("counts down from ends_at by server time", () => {
    expect(remainingMs(base, Date.parse("2026-11-09T10:00:10.000Z"))).toBe(10_000);
  });
  it("is frozen while paused", () => {
    const paused = { ...base, auction: { ...base.auction, status: "paused" as const, paused_remaining_ms: 7000 } };
    expect(remainingMs(paused, 0)).toBe(7000);
  });
  it("finds the current lot", () => expect(currentLot(base)?.id).toBe("l1"));
});
```

- [ ] **Step 2: Run it and check it fails.** Run `npx vitest run src/features/auction-live/lib/snapshot.test.ts`. Expected: FAIL.

- [ ] **Step 3: Write** `src/features/auction-live/lib/snapshot.ts`

```ts
import type { Position } from "./engine";

export type AuctionStatus = "setup" | "live" | "paused" | "finished" | "confirmed";
export type LotStatus = "queued" | "live" | "sold" | "unsold" | "kept" | "withdrawn";

export type AuctionRow = {
  id: string; season_id: string; status: AuctionStatus; timer_seconds: number; step_tenths: number;
  gap_seconds: number; current_lot_id: string | null; next_lot_id: string | null;
  next_lot_at: string | null; paused_remaining_ms: number | null;
};
export type LotRow = {
  id: string; auction_id: string; player_id: string; position: Position; prev_club_name: string | null;
  order_no: number; status: LotStatus; kept_team_id: string | null; keep_rank: number | null;
  timer_seconds: number | null; ends_at: string | null; top_bid_tenths: number | null; top_team_id: string | null;
  sold_team_id: string | null; sold_price_tenths: number | null; sale_seq: number | null;
  /** Joined from players on load; Realtime payloads do not carry it. */
  player_name?: string; photo_url?: string | null;
};
export type ClubRow = {
  team_id: string; name: string; short_name: string | null; logo_url: string | null;
  kept: number; start_tenths: number; spent_tenths: number; signed: number; gk: number;
  open_slots: number; gk_needed: number; additional_tenths: number; max_bid_tenths: number;
};
export type BidRow = {
  id: string; lot_id: string; team_id: string; amount_tenths: number; placed_at: string; on_behalf: boolean; void: boolean;
};
export type Snapshot = { auction: AuctionRow; lots: LotRow[]; clubs: ClubRow[]; bids: BidRow[] };

export type Change =
  | { table: "auctions"; eventType: "UPDATE" | "INSERT"; new: Partial<AuctionRow> }
  | { table: "auction_lots"; eventType: "UPDATE" | "INSERT"; new: Partial<LotRow> & { id: string } }
  | { table: "auction_bids"; eventType: "UPDATE" | "INSERT"; new: BidRow };

export function applyChange(s: Snapshot, c: Change): { next: Snapshot; refreshClubs: boolean } {
  switch (c.table) {
    case "auctions":
      return { next: { ...s, auction: { ...s.auction, ...c.new } }, refreshClubs: false };
    case "auction_lots": {
      const old = s.lots.find((l) => l.id === c.new.id);
      const incoming = Object.fromEntries(Object.entries(c.new).filter(([, v]) => v !== undefined)) as Partial<LotRow>;
      const merged = { ...(old ?? {}), ...incoming } as LotRow;
      const lots = old ? s.lots.map((l) => (l.id === merged.id ? merged : l)) : [...s.lots, merged];
      return { next: { ...s, lots }, refreshClubs: !old || old.status !== merged.status };
    }
    case "auction_bids": {
      const rest = s.bids.filter((b) => b.id !== c.new.id);
      const bids = c.new.void ? rest : [c.new, ...rest].slice(0, 50);
      return { next: { ...s, bids }, refreshClubs: false };
    }
  }
}

export const currentLot = (s: Snapshot) => s.lots.find((l) => l.id === s.auction.current_lot_id) ?? null;

/** Milliseconds left on the current player, by server time; frozen while paused. */
export function remainingMs(s: Snapshot, serverNowMs: number): number | null {
  const lot = currentLot(s);
  if (!lot || lot.status !== "live") return null;
  if (s.auction.status === "paused") return s.auction.paused_remaining_ms ?? 0;
  if (!lot.ends_at) return null;
  return Math.max(0, Date.parse(lot.ends_at) - serverNowMs);
}
```

- [ ] **Step 4: Run it and check it passes.** Run `npx vitest run src/features/auction-live/lib/snapshot.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/auction-live/lib/snapshot.ts src/features/auction-live/lib/snapshot.test.ts
git commit -m "feat(auction-live): snapshot types and Realtime change reducer"
```

### Task 8: load, subscribe, sync the clock, tick

**Files:**
- Create: `src/features/auction-live/client/load.ts`
- Create: `src/features/auction-live/client/use-auction.ts`
- Modify: `src/lib/supabase-browser.ts` (the doc comment only)

**Interfaces:**
- Consumes: `browserClient()` and Task 7's types.
- Produces:
  - `findOpenAuction(): Promise<string | null>`
  - `loadSnapshot(id: string): Promise<Snapshot>`
  - `loadClubs(id: string): Promise<ClubRow[]>`
  - `useAuction(id: string | null, opts?: { tickJitterMs?: number }): { snap: Snapshot | null; serverNow: () => number; error: string | null; reload: () => void }`

- [ ] **Step 1: Write** `load.ts`

```ts
"use client";
import { browserClient } from "@/lib/supabase-browser";
import type { BidRow, ClubRow, LotRow, Snapshot } from "../lib/snapshot";

/** The auction worth showing: the newest one not yet confirmed. */
export async function findOpenAuction(): Promise<string | null> {
  const { data } = await browserClient()
    .from("auctions").select("id").neq("status", "confirmed")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data?.id ?? null;
}

export async function loadClubs(id: string): Promise<ClubRow[]> {
  const sb = browserClient();
  const [{ data: clubs, error: e1 }, { data: state, error: e2 }] = await Promise.all([
    sb.from("auction_clubs").select("team_id, teams(name, short_name, logo_url)").eq("auction_id", id),
    sb.rpc("auction_club_state", { p_auction: id }),
  ]);
  if (e1 || e2) throw new Error("Could not load the clubs.");
  return (clubs ?? []).map((c) => {
    const s = (state ?? []).find((r) => r.team_id === c.team_id)!;
    const t = c.teams as unknown as { name: string; short_name: string | null; logo_url: string | null };
    return { team_id: c.team_id, name: t.name, short_name: t.short_name, logo_url: t.logo_url, ...s } as ClubRow;
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadSnapshot(id: string): Promise<Snapshot> {
  const sb = browserClient();
  const [{ data: auction }, { data: lots }, clubs, { data: bids }] = await Promise.all([
    sb.from("auctions").select("*").eq("id", id).single(),
    sb.from("auction_lots").select("*, players(name, photo_url)").eq("auction_id", id).order("order_no"),
    loadClubs(id),
    sb.from("auction_bids").select("*").eq("auction_id", id).eq("void", false)
      .order("placed_at", { ascending: false }).limit(50),
  ]);
  if (!auction) throw new Error("Auction not found.");
  return {
    auction: auction as Snapshot["auction"],
    lots: (lots ?? []).map(({ players, ...l }) => ({
      ...(l as LotRow),
      player_name: (players as { name: string } | null)?.name ?? "",
      photo_url: (players as { photo_url: string | null } | null)?.photo_url ?? null,
    })),
    clubs,
    bids: (bids ?? []) as BidRow[],
  };
}
```

- [ ] **Step 2: Write** `use-auction.ts`

```ts
"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { applyChange, currentLot, remainingMs, type Change, type Snapshot } from "../lib/snapshot";
import { loadClubs, loadSnapshot } from "./load";

/**
 * One auction, live. Loads a snapshot, applies Realtime changes on top, reloads
 * everything after a reconnect, measures the server clock, and pokes
 * auction_tick when a countdown or the gap between players runs out (§6.2).
 */
export function useAuction(id: string | null, opts: { tickJitterMs?: number } = {}) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const offset = useRef(0);
  const snapRef = useRef<Snapshot | null>(null);
  snapRef.current = snap;
  const serverNow = useCallback(() => Date.now() + offset.current, []);

  const reload = useCallback(() => {
    if (!id) return;
    loadSnapshot(id).then((s) => { setSnap(s); setError(null); }, (e: Error) => setError(e.message));
  }, [id]);

  // Server clock offset, now and every minute.
  useEffect(() => {
    const sb = browserClient();
    const sync = async () => {
      const t0 = Date.now();
      const { data } = await sb.rpc("auction_now");
      const t1 = Date.now();
      if (data) offset.current = Date.parse(data as string) - (t0 + t1) / 2;
    };
    void sync();
    const t = setInterval(sync, 60_000);
    return () => clearInterval(t);
  }, []);

  // Snapshot + Realtime. A (re)subscribe reloads, so a dropped phone never shows stale numbers.
  useEffect(() => {
    if (!id) return;
    const sb = browserClient();
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const onChange = (table: Change["table"]) => (p: { eventType: string; new: unknown }) => {
      setSnap((s) => {
        if (!s) return s;
        const { next, refreshClubs } = applyChange(s, { table, eventType: p.eventType, new: p.new } as Change);
        if (refreshClubs) {
          if (refreshTimer) clearTimeout(refreshTimer);
          refreshTimer = setTimeout(() => loadClubs(id).then((clubs) => setSnap((x) => (x ? { ...x, clubs } : x))), 150);
        }
        return next;
      });
    };
    const channel = sb.channel(`auction:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "auctions", filter: `id=eq.${id}` }, onChange("auctions"))
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_lots", filter: `auction_id=eq.${id}` }, onChange("auction_lots"))
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_bids", filter: `auction_id=eq.${id}` }, onChange("auction_bids"))
      .subscribe((status) => { if (status === "SUBSCRIBED") reload(); });
    return () => { if (refreshTimer) clearTimeout(refreshTimer); void sb.removeChannel(channel); };
  }, [id, reload]);

  // Tick when a countdown or the gap ends; idempotent server-side, throttled here.
  useEffect(() => {
    if (!id) return;
    const sb = browserClient();
    let last = 0;
    const jitter = opts.tickJitterMs ?? 0;
    const t = setInterval(() => {
      const s = snapRef.current;
      if (!s || s.auction.status !== "live") return;
      const now = serverNow();
      const left = remainingMs(s, now);
      const gapOver = !currentLot(s) && (!s.auction.next_lot_at || Date.parse(s.auction.next_lot_at) <= now);
      if ((left === 0 || gapOver) && Date.now() - last > 1000) {
        last = Date.now();
        setTimeout(() => void sb.rpc("auction_tick", { p_auction: id }), Math.random() * jitter);
      }
    }, 250);
    return () => clearInterval(t);
  }, [id, serverNow, opts.tickJitterMs]);

  return { snap, serverNow, error, reload };
}
```

- [ ] **Step 3: Update the doc comment** in `src/lib/supabase-browser.ts`. It currently says "used only for Storage uploads". Change it to: "used for Storage uploads and for the live auction (`src/features/auction-live`), whose bids, ticks and Realtime go straight to Supabase so the auction costs no Vercel server time."

- [ ] **Step 4: Run the gate.** Run `npm run typecheck && npm run lint`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/auction-live/client/load.ts src/features/auction-live/client/use-auction.ts src/lib/supabase-browser.ts
git commit -m "feat(auction-live): snapshot load, Realtime, server clock and tick"
```

---

## Phase 3 — Screens

### Task 9: shared components and the public live page

**Files:**
- Create: `src/features/auction-live/lib/i18n.ts`
- Create: `src/features/auction-live/components/Countdown.tsx`, `LotCard.tsx`, `ClubTable.tsx`, `BidHistory.tsx`, `LiveView.tsx`
- Create: `src/app/(public)/auction/page.tsx`

**Interfaces:**
- Consumes: `useAuction`, `findOpenAuction`, `formatCR`, `currentLot`, `remainingMs`.
- Produces:
  - `<LiveView />`, the public page body;
  - `<LotCard snap lot serverNow lang />`, `<ClubTable clubs highlight? lang />` and `<BidHistory snap lang />`, reused by Tasks 10 and 12;
  - `useLiveLang(): [Lang, () => void]`.

- [ ] **Step 1: Write** `lib/i18n.ts`

```ts
"use client";
import { useEffect, useState } from "react";

export type Lang = "en" | "bn";
const KEY = "vfa-s9-lang"; // the explainer's key, so the choice carries across
const BN = "০১২৩৪৫৬৭৮৯";
export const digits = (s: string, lang: Lang) => (lang === "bn" ? s.replace(/\d/g, (d) => BN[+d]) : s);

export const L = {
  en: { live: "Live", paused: "Paused", sold: "Sold", unsold: "Unsold", noAuction: "There is no auction right now.",
    current: "Current bid", leading: "Leading", noBids: "No bids yet", prev: "Last season", didntPlay: "Didn't play last season",
    clubs: "Clubs", money: "Money left", maxBid: "Max bid", squad: "Squad", gk: "GK", bids: "Latest bids",
    next: "Next player in a moment", ended: "The auction has finished.", switchTo: "বাংলা", byAdmin: "by admin" },
  bn: { live: "লাইভ", paused: "বিরতি", sold: "বিক্রি", unsold: "আনসোল্ড", noAuction: "এখন কোনো অকশন চলছে না।",
    current: "বর্তমান বিড", leading: "এগিয়ে", noBids: "এখনো কোনো বিড নেই", prev: "গত সিজন", didntPlay: "গত সিজনে খেলেননি",
    clubs: "ক্লাব", money: "বাকি টাকা", maxBid: "সর্বোচ্চ বিড", squad: "স্কোয়াড", gk: "GK", bids: "সাম্প্রতিক বিড",
    next: "পরের প্লেয়ার একটু পরেই", ended: "অকশন শেষ হয়েছে।", switchTo: "English", byAdmin: "অ্যাডমিনের মাধ্যমে" },
} as const;

export function useLiveLang(): [Lang, () => void] {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    try { if (localStorage.getItem(KEY) === "bn") setLang("bn"); } catch { /* storage off */ }
  }, []);
  const toggle = () => setLang((l) => {
    const next = l === "en" ? "bn" : "en";
    try { localStorage.setItem(KEY, next); } catch { /* storage off */ }
    return next;
  });
  return [lang, toggle];
}
```

- [ ] **Step 2: Write the components**

`Countdown.tsx`:

```tsx
"use client";
import { useEffect, useState } from "react";
import { remainingMs, type Snapshot } from "../lib/snapshot";
import { digits, type Lang } from "../lib/i18n";

export function Countdown({ snap, serverNow, lang }: { snap: Snapshot; serverNow: () => number; lang: Lang }) {
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((n) => n + 1), 200); return () => clearInterval(t); }, []);
  const ms = remainingMs(snap, serverNow());
  if (ms === null) return null;
  const secs = Math.ceil(ms / 1000);
  const total = (snap.lots.find((l) => l.id === snap.auction.current_lot_id)?.timer_seconds ?? 20) * 1000;
  return (
    <div className="flex flex-col items-center gap-2" role="timer" aria-live="off">
      <span className={`font-display text-6xl tabular-nums ${secs <= 5 ? "text-danger" : "text-fg"}`}>{digits(String(secs), lang)}</span>
      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-bg-hover">
        <div className="h-full bg-accent-blue transition-[width] duration-200" style={{ width: `${Math.min(100, (ms / total) * 100)}%` }} />
      </div>
    </div>
  );
}
```

`LotCard.tsx`:

```tsx
"use client";
import Image from "next/image";
import { currentLot, type Snapshot } from "../lib/snapshot";
import { formatCR } from "../lib/engine";
import { digits, L, type Lang } from "../lib/i18n";
import { Countdown } from "./Countdown";

export function LotCard({ snap, serverNow, lang }: { snap: Snapshot; serverNow: () => number; lang: Lang }) {
  const t = L[lang];
  const lot = currentLot(snap);
  if (!lot) {
    const last = [...snap.lots].filter((l) => l.status === "sold" || l.status === "unsold")
      .sort((a, b) => (b.sale_seq ?? 0) - (a.sale_seq ?? 0))[0];
    return (
      <section className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-2xl bg-bg-elev p-6 text-center shadow-e2">
        {last ? <p className="text-title font-display text-fg">{last.player_name} — {last.status === "sold" ? t.sold : t.unsold}</p> : null}
        <p className="text-body text-fg-muted">{snap.auction.status === "finished" ? t.ended : t.next}</p>
      </section>
    );
  }
  const leader = snap.clubs.find((c) => c.team_id === lot.top_team_id);
  return (
    <section aria-live="polite" className="grid gap-6 rounded-2xl bg-bg-elev p-6 shadow-e2 sm:grid-cols-[auto_1fr_auto] sm:items-center">
      <div className="mx-auto size-28 overflow-hidden rounded-2xl bg-bg-hover sm:mx-0">
        {lot.photo_url ? <Image src={lot.photo_url} alt="" width={112} height={112} className="size-full object-cover" /> : null}
      </div>
      <div className="flex flex-col gap-1 text-center sm:text-left">
        <span className="text-small text-fg-subtle">{lot.position} · {t.prev}: {lot.prev_club_name ?? t.didntPlay}</span>
        <h2 className="text-display font-display text-fg">{lot.player_name}</h2>
        <p className="text-body text-fg-muted">
          {lot.top_bid_tenths === null ? t.noBids
            : <>{t.current} <span className="font-display text-title text-gold">{digits(formatCR(lot.top_bid_tenths), lang)} CR</span> · {t.leading}: <span className="text-fg">{leader?.name}</span></>}
        </p>
        {snap.auction.status === "paused" ? <span className="text-small font-medium text-warning">{t.paused}</span> : null}
      </div>
      <Countdown snap={snap} serverNow={serverNow} lang={lang} />
    </section>
  );
}
```

`ClubTable.tsx`:

```tsx
import { formatCR } from "../lib/engine";
import type { ClubRow } from "../lib/snapshot";
import { digits, L, type Lang } from "../lib/i18n";

export function ClubTable({ clubs, highlight, lang }: { clubs: ClubRow[]; highlight?: string; lang: Lang }) {
  const t = L[lang];
  const n = (v: string) => digits(v, lang);
  return (
    <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
      <table className="w-full text-small">
        <caption className="px-4 pt-3 text-left text-subtitle font-display text-fg">{t.clubs}</caption>
        <thead className="text-fg-subtle"><tr>
          <th className="px-4 py-2 text-left">{t.clubs}</th><th className="px-2 text-right">{t.money}</th>
          <th className="px-2 text-right">{t.maxBid}</th><th className="px-2 text-right">{t.squad}</th><th className="px-4 text-right">{t.gk}</th>
        </tr></thead>
        <tbody>{clubs.map((c) => (
          <tr key={c.team_id} className={`border-t border-border tabular-nums ${c.team_id === highlight ? "bg-bg-hover" : ""}`}>
            <td className="px-4 py-2 font-medium text-fg">{c.name}</td>
            <td className="px-2 text-right">{n(formatCR(c.start_tenths - c.spent_tenths))}</td>
            <td className="px-2 text-right text-gold">{n(formatCR(c.max_bid_tenths))}</td>
            <td className="px-2 text-right">{n(`${c.signed}/24`)}</td>
            <td className={`px-4 text-right ${c.gk_needed > 0 ? "text-warning" : ""}`}>{n(String(c.gk))}</td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}
```

`BidHistory.tsx`:

```tsx
import { formatCR } from "../lib/engine";
import type { Snapshot } from "../lib/snapshot";
import { digits, L, type Lang } from "../lib/i18n";

export function BidHistory({ snap, lang }: { snap: Snapshot; lang: Lang }) {
  const t = L[lang];
  const bids = snap.bids.filter((b) => b.lot_id === snap.auction.current_lot_id).slice(0, 12);
  return (
    <section className="rounded-xl bg-bg-elev p-4 shadow-e1">
      <h3 className="text-subtitle font-display text-fg">{t.bids}</h3>
      <ol className="mt-2 flex flex-col gap-1 text-small tabular-nums">
        {bids.length === 0 ? <li className="text-fg-muted">{t.noBids}</li> : bids.map((b) => (
          <li key={b.id} className="flex justify-between">
            <span>{snap.clubs.find((c) => c.team_id === b.team_id)?.name}{b.on_behalf ? ` (${t.byAdmin})` : ""}</span>
            <span className="text-fg">{digits(formatCR(b.amount_tenths), lang)}</span>
          </li>))}
      </ol>
    </section>
  );
}
```

`LiveView.tsx`:

```tsx
"use client";
import { useEffect, useState } from "react";
import { findOpenAuction } from "../client/load";
import { useAuction } from "../client/use-auction";
import { L, useLiveLang } from "../lib/i18n";
import { LotCard } from "./LotCard";
import { ClubTable } from "./ClubTable";
import { BidHistory } from "./BidHistory";

export function LiveView() {
  const [lang, toggle] = useLiveLang();
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => { findOpenAuction().then(setId, () => setId(null)); }, []);
  // Viewers spread their ticks over 1.5 s so a crowd doesn't arrive at once.
  const { snap, serverNow } = useAuction(id ?? null, { tickJitterMs: 1500 });
  const t = L[lang];
  return (
    <div lang={lang} className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-title font-display text-fg">Season 09 Auction</h1>
        <button type="button" onClick={toggle} className="rounded-md border border-border px-3 py-1 text-small">{t.switchTo}</button>
      </div>
      {id === null ? <p className="text-body text-fg-muted">{t.noAuction}</p> : !snap ? <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" /> : (
        <>
          <LotCard snap={snap} serverNow={serverNow} lang={lang} />
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <ClubTable clubs={snap.clubs} lang={lang} />
            <BidHistory snap={snap} lang={lang} />
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Write** `src/app/(public)/auction/page.tsx`. It's a static shell, and all data loads in the browser.

```tsx
import type { Metadata } from "next";
import { LiveView } from "@/features/auction-live/components/LiveView";

export const metadata: Metadata = {
  title: "Season 09 auction — live",
  description: "Watch the VFA Season 09 player auction live: every bid, every club's budget.",
};

export default function AuctionLivePage() {
  return <LiveView />;
}
```

- [ ] **Step 4: Run the gate and build.** Run `npm run typecheck && npm run lint && npm test`. Then run `npx next build` and confirm `/auction` is `○` (static). Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/auction-live/lib/i18n.ts src/features/auction-live/components/Countdown.tsx src/features/auction-live/components/LotCard.tsx src/features/auction-live/components/ClubTable.tsx src/features/auction-live/components/BidHistory.tsx src/features/auction-live/components/LiveView.tsx "src/app/(public)/auction/page.tsx"
git commit -m "feat(auction-live): public live page, EN + বাংলা"
```

### Task 10: the manager's bid panel

**Files:**
- Create: `src/features/auction-live/components/BidPanel.tsx`
- Create: `src/app/dashboard/auction/page.tsx`
- Modify: `src/app/dashboard/dashboard-nav.tsx` (add an "Auction" item, shown while `AUCTION_PROMO` from `@/features/auction/promo` is true)

**Interfaces:**
- Consumes: `useAuction`, `bidOptions`, `bidRefusal`, `clubState`-shaped data from `ClubRow`, and `getManagerContext()` from `src/server/manager.ts`.
- Produces: `<BidPanel teamId />`, which `AdminDesk` reuses in Task 12 for bidding on a club's behalf, via `onBid`.

- [ ] **Step 1: Write** `BidPanel.tsx`

```tsx
"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { bidOptions, bidRefusal, formatCR, type ClubState } from "../lib/engine";
import { currentLot, type ClubRow, type Snapshot } from "../lib/snapshot";
import { digits, type Lang } from "../lib/i18n";

const toState = (c: ClubRow): ClubState => ({
  start: c.start_tenths, spent: c.spent_tenths, signed: c.signed, gk: c.gk, openSlots: c.open_slots,
  gkNeeded: c.gk_needed, additional: c.additional_tenths, maxBid: c.max_bid_tenths,
});
const WHY = {
  paused: "Paused", leading: "You are the highest bidder", gkOnly: "Your last slots are for goalkeepers",
  tooLow: "Below the next valid bid", aboveMax: "Above your max",
} as const;

/** One club's bid buttons. `onBid` lets the admin desk bid on a club's behalf. */
export function BidPanel({ snap, teamId, lang, onBid }: {
  snap: Snapshot; teamId: string; lang: Lang;
  onBid?: (lotId: string, amount: number) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const club = snap.clubs.find((c) => c.team_id === teamId);
  const lot = currentLot(snap);
  if (!club) return <p className="text-body text-fg-muted">Your club is not in this auction.</p>;
  const s = toState(club);
  const n = (v: number) => digits(formatCR(v), lang);
  const live = snap.auction.status === "live" && lot?.status === "live";
  const opts = bidOptions(lot?.top_bid_tenths ?? null, snap.auction.step_tenths);

  const place = async (amount: number) => {
    if (!lot) return;
    setBusy(true); setMessage(null);
    const error = onBid
      ? await onBid(lot.id, amount)
      : (await browserClient().rpc("auction_place_bid", { p_lot: lot.id, p_amount: amount })).error?.message ?? null;
    setBusy(false);
    if (error) setMessage(error);
  };
  const button = (amount: number, label: string, primary = false) => {
    const refusal = lot ? bidRefusal(s, { position: lot.position, amount, top: lot.top_bid_tenths, step: snap.auction.step_tenths,
      leading: lot.top_team_id === teamId, live }) : { code: "paused" as const };
    return (
      <button type="button" disabled={busy || refusal !== null} onClick={() => place(amount)}
        title={refusal ? WHY[refusal.code] : undefined}
        className={`min-h-11 rounded-xl px-4 font-display tabular-nums disabled:opacity-40 ${primary ? "bg-accent-blue text-2xl text-bg" : "bg-bg-hover text-lg text-fg"}`}>
        {label} · {n(amount)}
      </button>
    );
  };
  const blocked = lot ? bidRefusal(s, { position: lot.position, amount: opts.main, top: lot.top_bid_tenths,
    step: snap.auction.step_tenths, leading: lot.top_team_id === teamId, live }) : null;

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-bg-elev p-4 shadow-e2">
      <dl className="grid grid-cols-4 gap-2 text-center tabular-nums">
        <div><dt className="text-small text-fg-subtle">Money</dt><dd className="text-subtitle">{n(club.start_tenths - club.spent_tenths)}</dd></div>
        <div><dt className="text-small text-fg-subtle">Max bid</dt><dd className="text-subtitle text-gold">{n(club.max_bid_tenths)}</dd></div>
        <div><dt className="text-small text-fg-subtle">Squad</dt><dd className="text-subtitle">{digits(`${club.signed}/24`, lang)}</dd></div>
        <div><dt className="text-small text-fg-subtle">GK</dt><dd className={`text-subtitle ${club.gk_needed ? "text-warning" : ""}`}>{digits(String(club.gk), lang)}</dd></div>
      </dl>
      {s.gkNeeded > 0 && s.openSlots <= s.gkNeeded ? (
        <p className="rounded-lg bg-warning/10 p-2 text-small text-warning">Your last slots are for goalkeepers.</p>) : null}
      {button(opts.main, "Bid", true)}
      <div className="grid grid-cols-3 gap-2">{button(opts.plus1, "+1")}{button(opts.plus2, "+2")}{button(opts.plus5, "+5")}</div>
      {blocked && blocked.code !== "tooLow" ? <p className="text-small text-fg-muted">{WHY[blocked.code]}{blocked.code === "aboveMax" ? ` (${n(blocked.max)})` : ""}</p> : null}
      {message ? <p role="alert" className="text-small text-danger">{message}</p> : null}
    </section>
  );
}
```

- [ ] **Step 2: Write** `src/app/dashboard/auction/page.tsx`. Read `src/app/dashboard/page.tsx` first and copy how it gets the manager's club from `getManagerContext()`. Pass `teamId` to a small client component:

```tsx
// src/app/dashboard/auction/page.tsx
import { getManagerContext } from "@/server/manager";
import { ManagerAuction } from "./manager-auction";

export default async function DashboardAuctionPage() {
  const context = await getManagerContext();
  const teamId = context.team?.id ?? null; // match the field name ManagerContext actually exposes
  if (!teamId) return <p className="text-body text-fg-muted">You are not assigned to a club.</p>;
  return <ManagerAuction teamId={teamId} />;
}
```

```tsx
// src/app/dashboard/auction/manager-auction.tsx
"use client";
import { useEffect, useState } from "react";
import { findOpenAuction } from "@/features/auction-live/client/load";
import { useAuction } from "@/features/auction-live/client/use-auction";
import { useLiveLang } from "@/features/auction-live/lib/i18n";
import { LotCard } from "@/features/auction-live/components/LotCard";
import { BidPanel } from "@/features/auction-live/components/BidPanel";
import { ClubTable } from "@/features/auction-live/components/ClubTable";

export function ManagerAuction({ teamId }: { teamId: string }) {
  const [lang] = useLiveLang();
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => { findOpenAuction().then(setId, () => setId(null)); }, []);
  const { snap, serverNow } = useAuction(id ?? null);
  if (id === null) return <p className="text-body text-fg-muted">There is no auction right now.</p>;
  if (!snap) return <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" />;
  return (
    <div className="flex flex-col gap-4">
      <LotCard snap={snap} serverNow={serverNow} lang={lang} />
      <BidPanel snap={snap} teamId={teamId} lang={lang} />
      <ClubTable clubs={snap.clubs} highlight={teamId} lang={lang} />
    </div>
  );
}
```

- [ ] **Step 3: Add the nav item** in `dashboard-nav.tsx`, following its existing item shape: `{ href: "/dashboard/auction", label: "Auction" }`, rendered only when `AUCTION_PROMO`.

- [ ] **Step 4: Run the gate.** Run `npm run typecheck && npm run lint && npm test`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/auction-live/components/BidPanel.tsx src/app/dashboard/auction/page.tsx src/app/dashboard/auction/manager-auction.tsx src/app/dashboard/dashboard-nav.tsx
git commit -m "feat(auction-live): manager bid panel"
```

### Task 11: admin setup (clubs, pool import, order, kept players, settings)

**Files:**
- Create: `src/app/admin/auction/actions.ts`, `src/app/admin/auction/pool-actions.ts`, `src/app/admin/auction/page.tsx`, `src/app/admin/auction/setup.tsx`
- Modify: `src/app/admin/layout.tsx` NAV: `{ href: "/admin/auction", label: "Auction", icon: "seasons", needs: ["auction.run"] }`, in the group holding Seasons. Reuse an existing icon key.

**Interfaces:**
- Consumes: `previewSquadList(text)` from `src/app/admin/teams/[id]/squad/import-actions.ts`, unchanged; `requireCapability`, `authedClient`, `writeAudit`, `guarded`, `ok`, `fail` from `@/server/...`.
- Produces:
  - `auctionAction(name: AuctionRpc, args: Record<string, unknown>): Promise<ActionResult>`, where `AuctionRpc` is the union of the Task 4 function names;
  - `applyPool(auctionId: string, decisions: PoolDecision[]): Promise<ActionResult & { added?: number }>`.

- [ ] **Step 1: Write** `actions.ts`, one gate for every admin RPC:

```ts
"use server";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";

export type AuctionRpc =
  | "auction_create" | "auction_set_clubs" | "auction_set_order" | "auction_keep" | "auction_unkeep"
  | "auction_withdraw" | "auction_settings" | "auction_start" | "auction_pause" | "auction_resume"
  | "auction_pick" | "auction_requeue" | "auction_undo_last" | "auction_finish" | "auction_reopen"
  | "auction_confirm" | "auction_place_bid";

/** P0001 is a sentence the function wrote on purpose; anything else is Postgres talking. */
const message = (e: { code?: string; message: string }) =>
  e.code === "P0001" ? e.message : "That did not work. Nothing was changed.";

export async function auctionAction(name: AuctionRpc, args: Record<string, unknown>): Promise<ActionResult> {
  return guarded(async () => {
    const actor = await requireCapability("auction.run");
    const supabase = await authedClient();
    const { error } = await supabase.rpc(name as never, args as never);
    if (error) return fail(message(error));
    await writeAudit(actor, { action: name.replace("auction_", "auction."), entity: "auctions",
      entityId: String(args.p_auction ?? args.p_lot ?? ""), after: args });
    return ok;
  });
}
```

Check `writeAudit`'s exact signature in `src/server/audit.ts` and match it. `close-actions.ts` is the reference.

- [ ] **Step 2: Write** `pool-actions.ts`. It uses the same preview as squad import, plus a Season 08 club lookup:

```ts
"use server";
import { requireCapability } from "@/server/auth";
import { authedClient } from "@/server/db";
import { writeAudit } from "@/server/audit";
import { guarded, ok, fail, type ActionResult } from "@/server/admin/shared";
import type { Position } from "@/lib/squad-list";

export type PoolDecision =
  | { action: "assign"; playerId: string; position: Position }
  | { action: "create"; name: string; position: Position }
  | { action: "skip" };

export async function applyPool(auctionId: string, decisions: PoolDecision[]): Promise<ActionResult & { added?: number }> {
  return guarded(async () => {
    const actor = await requireCapability("auction.run");
    await requireCapability("players.manage");
    const supabase = await authedClient();

    const rows: { player_id: string; position: Position }[] = [];
    for (const d of decisions) {
      if (d.action === "skip") continue;
      if (d.action === "create") {
        const { data, error } = await supabase.from("players").insert({ name: d.name, position: d.position }).select("id").single();
        if (error || !data) return fail(`Could not create ${d.name}.`);
        rows.push({ player_id: data.id, position: d.position });
      } else rows.push({ player_id: d.playerId, position: d.position });
    }
    if (rows.length === 0) return fail("Nothing to add.");

    // Season 08 club: the previous season's most recent spell, if any (D16).
    const { data: auction } = await supabase.from("auctions").select("season_id, seasons(number)").eq("id", auctionId).single();
    const prevNumber = ((auction?.seasons as { number: number } | null)?.number ?? 0) - 1;
    const { data: prev } = await supabase.from("seasons").select("id").eq("number", prevNumber).maybeSingle();
    const prevClub = new Map<string, string>();
    if (prev) {
      const { data: spells } = await supabase.from("roster_memberships")
        .select("player_id, joined_on, teams(name)").eq("season_id", prev.id)
        .in("player_id", rows.map((r) => r.player_id)).order("joined_on", { ascending: true });
      for (const s of spells ?? []) prevClub.set(s.player_id, (s.teams as { name: string } | null)?.name ?? "");
    }

    const payload = rows.map((r) => ({ ...r, prev_club_name: prevClub.get(r.player_id) ?? null }));
    const { data: added, error } = await supabase.rpc("auction_add_lots", { p_auction: auctionId, p_rows: payload });
    if (error) return fail(error.code === "P0001" ? error.message : "Some players are already in the pool. Nothing was added.");
    await writeAudit(actor, { action: "auction.pool", entity: "auctions", entityId: auctionId, after: { added } });
    return { ...ok, added: added as number };
  });
}
```

- [ ] **Step 3: Write** `page.tsx` (server). Use `requireCapability("auction.run")`. Load the newest auction, and the latest season where `status <> 'completed'`. Render one of:
  - no auction: a **Create auction for {season}** form calling `auctionAction("auction_create", { p_season })`;
  - status `setup`: `<AuctionSetup />`;
  - status `live` or `paused`: `<AdminDesk />` (Task 12);
  - status `finished` or `confirmed`: `<AuctionReview />` (Task 13).

- [ ] **Step 4: Write** `setup.tsx` (client), with five tabs:
  1. **Clubs:** a checkbox list of active teams → `auction_set_clubs`.
  2. **Pool:** a textarea → `previewSquadList(text)` → a preview table showing matched, ambiguous (dropdown) and new, each needing a position (GK/DF/MF/FW). A missing position blocks Apply. Apply calls `applyPool`.
  3. **Order:** the pool list with up and down buttons → `auction_set_order`, and a
     **Remove** button per player → `auction_withdraw`. A withdrawn player stays in the list,
     greyed out, so nobody is silently lost.
  4. **Kept:** for each club, up to two pickers over queued lots → `auction_keep` / `auction_unkeep`. Show 100 / 94 / 82.
  5. **Settings:** timer, step and gap inputs → `auction_settings`, then a **pre-flight** list (≥ 2 clubs, a manager for each, a non-empty pool, a position on every player) and **Start**, which is disabled until it passes → `auction_start`.

  Every button calls `auctionAction` or `applyPool`, shows `result.error` inline, and calls `router.refresh()` on success.

- [ ] **Step 5: Run the gate.** Run `npm run typecheck && npm run lint && npm test`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/admin/auction/actions.ts src/app/admin/auction/pool-actions.ts src/app/admin/auction/page.tsx src/app/admin/auction/setup.tsx src/app/admin/layout.tsx
git commit -m "feat(auction-live): admin setup — clubs, pool import, order, kept, settings"
```

### Task 12: the admin live desk

**Files:**
- Create: `src/features/auction-live/components/AdminDesk.tsx`
- Modify: `src/app/admin/auction/page.tsx`, which renders it for `live` and `paused`

**Interfaces:**
- Consumes: `useAuction`, `LotCard`, `ClubTable`, `BidHistory`, `BidPanel` (with `onBid`), and `auctionAction`.

- [ ] **Step 1: Write** `AdminDesk.tsx`

```tsx
"use client";
import { useState } from "react";
import { auctionAction } from "@/app/admin/auction/actions";
import { useAuction } from "../client/use-auction";
import { LotCard } from "./LotCard";
import { ClubTable } from "./ClubTable";
import { BidHistory } from "./BidHistory";
import { BidPanel } from "./BidPanel";

export function AdminDesk({ auctionId }: { auctionId: string }) {
  const { snap, serverNow } = useAuction(auctionId);
  const [error, setError] = useState<string | null>(null);
  const [onBehalf, setOnBehalf] = useState<string>("");
  if (!snap) return <div className="h-64 animate-pulse rounded-2xl bg-bg-elev" />;
  const a = snap.auction;
  const run = async (name: Parameters<typeof auctionAction>[0], args: Record<string, unknown>) => {
    setError(null);
    const r = await auctionAction(name, args);
    if (r.error) setError(r.error);
  };
  const queued = snap.lots.filter((l) => l.status === "queued").sort((x, y) => x.order_no - y.order_no);
  const unsold = snap.lots.filter((l) => l.status === "unsold");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {a.status === "live"
          ? <button type="button" onClick={() => run("auction_pause", { p_auction: a.id })} className="min-h-11 rounded-xl bg-warning px-6 font-display text-bg">Pause</button>
          : <button type="button" onClick={() => run("auction_resume", { p_auction: a.id })} className="min-h-11 rounded-xl bg-accent-blue px-6 font-display text-bg">Resume</button>}
        <button type="button" onClick={() => run("auction_undo_last", { p_auction: a.id })} className="min-h-11 rounded-xl bg-bg-hover px-4">Undo last sale</button>
        <button type="button" onClick={() => confirm("Finish the auction?") && run("auction_finish", { p_auction: a.id })} className="min-h-11 rounded-xl bg-bg-hover px-4">Finish auction</button>
      </div>
      {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
      <LotCard snap={snap} serverNow={serverNow} lang="en" />
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl bg-bg-elev p-4 shadow-e1 lg:col-span-2">
          <h3 className="text-subtitle font-display">Queue ({queued.length}) · Unsold ({unsold.length})</h3>
          <p className="text-small text-fg-muted">Pause first, then pick any player to come up next.</p>
          <ul className="mt-2 max-h-96 overflow-y-auto text-small">
            {[...queued, ...unsold].map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 border-t border-border py-1.5">
                <span>{l.status === "unsold" ? "↺ " : `${l.order_no}. `}{l.player_name} <span className="text-fg-subtle">{l.position}</span>
                  {a.next_lot_id === l.id ? <span className="ml-2 text-accent-blue">next</span> : null}</span>
                <span className="flex gap-1">
                  <button type="button" disabled={a.status !== "paused"} onClick={() => run("auction_pick", { p_lot: l.id })} className="rounded bg-bg-hover px-2 disabled:opacity-40">Pick</button>
                  {l.status === "unsold" ? <button type="button" onClick={() => run("auction_requeue", { p_lot: l.id })} className="rounded bg-bg-hover px-2">Re-queue</button> : null}
                </span>
              </li>))}
          </ul>
        </section>
        <div className="flex flex-col gap-4">
          <BidHistory snap={snap} lang="en" />
          <section className="rounded-xl bg-bg-elev p-4 shadow-e1">
            <h3 className="text-subtitle font-display">Bid on behalf</h3>
            <select value={onBehalf} onChange={(e) => setOnBehalf(e.target.value)} className="mt-2 w-full rounded-md bg-bg-hover p-2">
              <option value="">Choose a club…</option>
              {snap.clubs.map((c) => <option key={c.team_id} value={c.team_id}>{c.name}</option>)}
            </select>
            {onBehalf ? <div className="mt-3"><BidPanel snap={snap} teamId={onBehalf} lang="en"
              onBid={async (lotId, amount) => (await auctionAction("auction_place_bid", { p_lot: lotId, p_amount: amount, p_team: onBehalf })).error} /></div> : null}
          </section>
        </div>
      </div>
      <ClubTable clubs={snap.clubs} lang="en" />
    </div>
  );
}
```

- [ ] **Step 2: Run the gate.** Run `npm run typecheck && npm run lint && npm test`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/features/auction-live/components/AdminDesk.tsx src/app/admin/auction/page.tsx
git commit -m "feat(auction-live): admin live desk — pause, pick, requeue, undo, bid on behalf"
```

### Task 13: review and confirm

**Files:**
- Create: `src/app/admin/auction/review.tsx`
- Modify: `src/app/admin/auction/page.tsx`

**Interfaces:** Consumes `auctionAction("auction_reopen" | "auction_confirm", …)` and the server-side reads of `auction_club_state` and `auction_lots`.

- [ ] **Step 1: Write** `review.tsx`. The server parent passes `clubs` (from `auction_club_state` joined to team names), `lots` (sold and kept, with player names), `unsoldCount` and `seasonName`. Render:
  - for each club: its squad list (kept players marked "kept"), `signed/24`, GK count and money left;
  - warnings, each with a checkbox: a club **below 24**, a club with **fewer than 2 GK**, **unsold players** left;
  - **Back to auction** → `auction_reopen`;
  - **Confirm**: a text input that must equal `CONFIRM ${seasonName.toUpperCase()}`, enabled only once every warning is ticked → `auction_confirm` with `{ p_auction, p_phrase }`.

  When `status === "confirmed"`, show the same tables read-only, with "Confirmed — these are the {season} squads."

- [ ] **Step 2: Run the gate.** Run `npm run typecheck && npm run lint && npm test`. Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/app/admin/auction/review.tsx src/app/admin/auction/page.tsx
git commit -m "feat(auction-live): finish → review → confirm into season squads"
```

---

## Phase 4 — Entry points, verification, production

### Task 14: nav entries and removal notes

**Files:**
- Modify: `src/components/public/public-nav.tsx`. In the More menu and the phone menu, beside the existing `<AuctionNavLink />`, add a "Live auction" link to `/auction`. Gate it with `AUCTION_PROMO`, the same way the existing link is gated.
- Modify: `src/features/auction/README.md`. In the removal list, add `src/features/auction-live`, `src/app/(public)/auction`, `src/app/dashboard/auction` and `src/app/admin/auction`, plus the new nav lines with `file:line`. Note that migrations 0049–0052 stay in place: the tables hold the auction's record.

- [ ] **Step 1:** Make both edits.
- [ ] **Step 2:** Run `npm run typecheck && npm run lint && npm test`. Expected: PASS.
- [ ] **Step 3: Commit**

```bash
git add src/components/public/public-nav.tsx src/features/auction/README.md
git commit -m "feat(auction-live): nav entries; removal list updated"
```

### Task 15: whole-branch verification

- [ ] **Step 1:** Run `npm run typecheck && npm run lint && npm test && npm run test:db`. Expected: all PASS. Record the counts.
- [ ] **Step 2:** Run `npx next build`. Expected: `/auction` and `/auction-rule` are `○`.
- [ ] **Step 3: A local run against PGlite isn't possible for Realtime,** so verify the screens with the browser skill on `next start`, against a **local Supabase or a throwaway test season only**:
  - `/auction` renders the "no auction" state with no console errors, at 390 and 1280 px;
  - `/admin/auction` renders for an admin;
  - `/dashboard/auction` renders for a manager.
- [ ] **Step 4:** Push `dev` and open a PR `dev → main` with the test counts. **Don't merge.**

### Task 16: production migration and the test auction (needs the owner)

- [ ] **Step 1: Ask the owner before touching production.** When they say go:
  1. Run the data fingerprint, `docs/audit/18-data-fingerprint.sql`.
  2. Run `npm run db:migrate`, applying 0049 → 0052.
  3. Run the fingerprint again.
  4. Show the two fingerprints side by side. They must be identical, because these migrations only add things.
- [ ] **Step 2: In the Supabase dashboard,** confirm that Realtime shows `auctions`, `auction_lots` and `auction_bids` in the `supabase_realtime` publication.
- [ ] **Step 3: The test auction** (spec §8), on a **throwaway test season** created for it:
  1. Two or three clubs, about 10 players, the managers on real phones.
  2. Check bids, the T/2 reset, pause/pick/resume, unsold → re-queue, undo, and the goalkeeper notice.
  3. Afterwards, delete only the test season's auction rows and the test season. Never Season 08 or real squads.
- [ ] **Step 4: Import the real pool** when the owner sends it (D2). Report matched, near-match and new players **before** applying.
