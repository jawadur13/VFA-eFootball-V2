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
