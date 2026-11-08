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
  -- House lock order: auction row FOR NO KEY UPDATE; lot row FOR UPDATE.
  -- (A bid holds the lot and takes FOR KEY SHARE on the auction via its FK; FOR UPDATE here would deadlock.)
  select * into a from auctions where id = p_auction for no key update;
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
