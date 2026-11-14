-- 0055 · Season 09 live auction: the owner's timer rule (2026-11-15).
--
-- Before: a bid with T/2 or less left reset the clock to T/2; any other bid left it alone.
-- Now (T = the player's timer, 20 s by default):
--   * a bid with more than T/2 left resets the clock to T;
--   * a bid with T/2 or less left resets it to T/2;
--   * the 5th such late bid in a row resets it to T instead, and the count starts again.
-- The run of late bids is kept on the player (late_bids) and cleared whenever the
-- player comes up (auction__advance), so undo, re-queue and finish need no change.
-- Only auction__advance and auction_place_bid are replaced; every check in the bid
-- (who, how much, slots, goalkeepers, max bid) is unchanged from 0051.

-- Fail fast rather than queue behind a live auction's row locks; re-run between players.
set local lock_timeout = '5s';

alter table auction_lots
  add column late_bids smallint not null default 0 check (late_bids between 0 and 4);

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
     and exists (select 1 from auction_lots where id = a.next_lot_id and auction_id = a.id and status in ('queued', 'unsold')) then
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
         top_bid_tenths = null, top_team_id = null, late_bids = 0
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
  v_full  interval;
  v_late  smallint;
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
  if l.ends_at is null or v_now >= l.ends_at then raise exception 'Time is up for this player.'; end if;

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

  if l.top_team_id = v_team then
    raise exception 'You are already the highest bidder.';
  end if;

  if p_amount is null or p_amount < 10 then
    raise exception 'The opening bid is 1.0 CR.';
  end if;
  if l.top_bid_tenths is not null and p_amount < l.top_bid_tenths + a.step_tenths then
    raise exception 'Bid at least % CR.', to_char((l.top_bid_tenths + a.step_tenths) / 10.0, 'FM9990.0');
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

  -- The timer rule (owner decision, 2026-11-15; T = this player's timer):
  --   more than T/2 left  -> back to T, and the run of late bids starts again;
  --   T/2 or less left    -> back to T/2, and the bid joins the run of late bids;
  --   the 5th late bid in a row -> back to T instead, and the run starts again.
  v_full := make_interval(secs => coalesce(l.timer_seconds, a.timer_seconds));
  v_half := make_interval(secs => coalesce(l.timer_seconds, a.timer_seconds) / 2.0);
  if l.ends_at - v_now > v_half then
    v_late := 0;
    v_ends := v_now + v_full;
  elsif l.late_bids + 1 >= 5 then
    v_late := 0;
    v_ends := v_now + v_full;
  else
    v_late := l.late_bids + 1;
    v_ends := v_now + v_half;
  end if;
  update auction_lots
     set top_bid_tenths = p_amount, top_team_id = v_team, ends_at = v_ends, late_bids = v_late
   where id = l.id;

  return jsonb_build_object('top', p_amount, 'ends_at', v_ends);
end;
$$;
revoke all on function public.auction_place_bid(uuid, int, uuid) from public, anon;
grant execute on function public.auction_place_bid(uuid, int, uuid) to authenticated;
