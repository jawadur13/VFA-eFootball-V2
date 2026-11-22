-- 0056 · Season 09 live auction: undo the last 1 to 5 sales at once (2026-11-22).
--
-- The owner's ask: the admin chooses how many of the latest sales to undo, up to 5.
-- Same rules as auction_undo_last (0052): live or paused, only before the current player
-- has a bid, only sales above undo_floor, and the floor is raised afterwards so the
-- earlier sales are final. Each undone player goes back to the queue with its bids void,
-- and they come up again next, in the order they were first sold.
--
-- How they come up next: the fixed order brings up the lowest queued order_no above
-- serial_cursor (auction__advance, 0055). Every lot above the cursor moves up by n, and
-- the undone players take cursor+1 … cursor+n in sale order; the first of them is also
-- next_lot_id, as a single undo does. order_no is unique DEFERRABLE, so each UPDATE is
-- checked at the end of the statement.
--
-- Additive: auction_undo_last is unchanged and still used for one sale.

-- Fail fast rather than queue behind a live auction's row locks; re-run between players.
set local lock_timeout = '5s';

create or replace function public.auction_undo_sales(p_auction uuid, p_count int)
returns void language plpgsql security definer set search_path = public as $$
declare
  a      auctions%rowtype;
  v_ids  uuid[];
  v_open int;
  l      record;
begin
  perform auction__require_admin();
  if p_count is null or p_count < 1 or p_count > 5 then
    raise exception 'Choose 1 to 5 sales to undo.';
  end if;
  a := auction__lock(p_auction, array['live', 'paused']::auction_status[]);
  if a.current_lot_id is not null then
    perform 1 from auction_lots where id = a.current_lot_id for update;
  end if;
  if a.current_lot_id is not null and exists (
       select 1 from auction_lots where id = a.current_lot_id and status = 'live' and top_bid_tenths is not null) then
    raise exception 'Undo is only possible before the next player gets a bid.';
  end if;

  select count(*)::int into v_open from auction_lots
   where auction_id = p_auction and status = 'sold' and sale_seq > a.undo_floor;
  if v_open = 0 then raise exception 'Nothing to undo.'; end if;
  if v_open < p_count then
    raise exception 'Only % of the latest sales can be undone.', v_open;
  end if;

  -- The latest p_count sales, locked, newest first.
  select array_agg(id order by sale_seq desc) into v_ids from (
    select id, sale_seq from auction_lots
     where auction_id = p_auction and status = 'sold'
     order by sale_seq desc limit p_count for update) s;

  -- One event per sale, newest first, as the same number of single undos would write.
  for l in select id, sold_team_id, sold_price_tenths from auction_lots
            where id = any (v_ids) order by sale_seq desc loop
    perform auction__event(p_auction, 'undo', l.id, l.sold_team_id,
      jsonb_build_object('price_tenths', l.sold_price_tenths));
  end loop;

  -- Room right after the cursor, then the undone players into it in the order they were sold.
  update auction_lots set order_no = order_no + p_count
   where auction_id = p_auction and order_no > a.serial_cursor;
  update auction_lots t
     set order_no = a.serial_cursor + s.rn
    from (select id, row_number() over (order by sale_seq) as rn
            from auction_lots where id = any (v_ids)) s
   where t.id = s.id;

  update auction_bids set void = true where lot_id = any (v_ids);
  update auction_lots
     set status = 'queued', sold_team_id = null, sold_price_tenths = null, sold_at = null, sale_seq = null,
         top_bid_tenths = null, top_team_id = null, ends_at = null
   where id = any (v_ids);

  update auctions
     set next_lot_id = (select id from auction_lots where id = any (v_ids) order by order_no limit 1),
         undo_floor = coalesce((select max(sale_seq) from auction_lots where auction_id = p_auction and status = 'sold'), 0)
   where id = p_auction;
end $$;
