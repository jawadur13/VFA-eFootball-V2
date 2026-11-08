-- 0052 · Season 09 live auction: admin functions (docs/14-season-09-auction.md §4, §6.1).
-- House lock order (see auction_tick in 0051): the auction row is locked FOR NO KEY UPDATE and
-- always FIRST; auction_lots rows are locked FOR UPDATE only after it. Functions that start from
-- a lot id read its auction_id without a lock, lock the auction, then lock and re-validate the lot.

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
  select * into a from auctions where id = p_auction for no key update;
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
declare v_start int; v_count int; v_retired text;
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup']::auction_status[]);
  select string_agg(p.name, ', ') into v_retired
    from jsonb_to_recordset(p_rows) as r (player_id uuid)
    join players p on p.id = r.player_id
   where p.status = 'retired';
  if v_retired is not null then raise exception 'A retired player cannot join the pool: %', v_retired; end if;
  select coalesce(max(order_no), 0) into v_start from auction_lots where auction_id = p_auction;
  insert into auction_lots (auction_id, player_id, position, prev_club_name, order_no)
  select p_auction, (e.row ->> 'player_id')::uuid, (e.row ->> 'position')::player_position,
         nullif(trim(e.row ->> 'prev_club_name'), ''), v_start + e.n
  from jsonb_array_elements(p_rows) with ordinality as e(row, n);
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
  select * into l from auction_lots where id = p_lot;
  if l.id is null then raise exception 'Player not found in the pool.'; end if;
  perform auction__lock(l.auction_id, array['setup']::auction_status[]);
  select * into l from auction_lots where id = p_lot for update;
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
  select * into l from auction_lots where id = p_lot;
  if l.id is null then raise exception 'That player is not kept.'; end if;
  perform auction__lock(l.auction_id, array['setup']::auction_status[]);
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null or l.status <> 'kept' then raise exception 'That player is not kept.'; end if;
  update auction_lots set status = 'queued', kept_team_id = null, keep_rank = null where id = p_lot;
  update auction_lots set keep_rank = 1
   where auction_id = l.auction_id and kept_team_id = l.kept_team_id and status = 'kept' and keep_rank = 2;
end $$;

create or replace function public.auction_withdraw(p_lot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l auction_lots%rowtype;
begin
  perform auction__require_admin();
  select * into l from auction_lots where id = p_lot;
  if l.id is null then raise exception 'Only a queued or unsold player can be withdrawn.'; end if;
  perform auction__lock(l.auction_id, array['setup', 'paused', 'live']::auction_status[]);
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null or l.status not in ('queued', 'unsold') then
    raise exception 'Only a queued or unsold player can be withdrawn.';
  end if;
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
    perform 1 from auction_lots where id = a.current_lot_id for update;
  end if;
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
  if (select status from auctions where id = p_auction) = 'live' then
    perform auction__event(p_auction, 'resume', a.current_lot_id);
  end if;
end $$;

create or replace function public.auction_pick(p_lot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l auction_lots%rowtype;
begin
  perform auction__require_admin();
  select * into l from auction_lots where id = p_lot;
  if l.id is null then raise exception 'Only a queued or unsold player can be picked.'; end if;
  perform auction__lock(l.auction_id, array['paused']::auction_status[]);
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null or l.status not in ('queued', 'unsold') then
    raise exception 'Only a queued or unsold player can be picked.';
  end if;
  update auctions set next_lot_id = p_lot where id = l.auction_id;
  perform auction__event(l.auction_id, 'pick', p_lot);
end $$;

create or replace function public.auction_requeue(p_lot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l auction_lots%rowtype; v_end int;
begin
  perform auction__require_admin();
  select * into l from auction_lots where id = p_lot;
  if l.id is null then raise exception 'Only an unsold player can be re-queued.'; end if;
  perform auction__lock(l.auction_id, array['live', 'paused']::auction_status[]);
  select * into l from auction_lots where id = p_lot for update;
  if l.id is null or l.status <> 'unsold' then raise exception 'Only an unsold player can be re-queued.'; end if;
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
  if a.current_lot_id is not null then
    perform 1 from auction_lots where id = a.current_lot_id for update;
  end if;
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
    perform 1 from auction_lots where id = a.current_lot_id for update;
  end if;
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
  v_written int;
  v_released int;
  v_released_ids uuid[];
begin
  perform auction__require_admin();
  a := auction__lock(p_auction, array['finished']::auction_status[]);
  select name into v_name from seasons where id = a.season_id;
  if upper(trim(coalesce(p_phrase, ''))) is distinct from 'CONFIRM ' || upper(v_name) then
    raise exception 'Type CONFIRM % to confirm.', upper(v_name);
  end if;
  if exists (select 1 from seasons where status = 'active' and id <> a.season_id) then
    raise exception 'Close % first — confirming moves players'' current club.',
      (select name from seasons where status = 'active' and id <> a.season_id limit 1);
  end if;

  perform set_config('vfa.internal_write', 'on', true);

  with squad as (
    select l.player_id, l.position, coalesce(l.sold_team_id, l.kept_team_id) as team_id
    from auction_lots l
    where l.auction_id = p_auction and l.status in ('sold', 'kept')
  )
  update players p
     set team_id = s.team_id, position = s.position,
         captain_rank = case when p.team_id is distinct from s.team_id then null else p.captain_rank end
    from squad s where p.id = s.player_id;
  get diagnostics v_written = row_count;

  -- Owner decision: a player at a participating club who was not bought or kept
  -- by that club is released (free agent). Other clubs' players are untouched,
  -- and roster_memberships of earlier seasons stay as history.
  with released as (
    update players p
       set team_id = null, captain_rank = null
     where p.team_id in (select ac.team_id from auction_clubs ac where ac.auction_id = p_auction)
       and not exists (
         select 1 from auction_lots l
          where l.auction_id = p_auction and l.status in ('sold', 'kept')
            and l.player_id = p.id and coalesce(l.sold_team_id, l.kept_team_id) = p.team_id)
    returning p.id
  )
  select coalesce(array_agg(id), '{}'::uuid[]) into v_released_ids from released;
  v_released := coalesce(array_length(v_released_ids, 1), 0);

  -- Their open spells in this season end today (as transfer_player does).
  update roster_memberships r
     set left_on = greatest(v_today, r.joined_on)
   where r.season_id = a.season_id and r.left_on is null and r.player_id = any(v_released_ids);

  -- Close an open spell on a different club, as transfer_player does (0038).
  update roster_memberships r
     set left_on = greatest(v_today, r.joined_on)
    from auction_lots l
   where l.auction_id = p_auction and l.status in ('sold', 'kept')
     and r.season_id = a.season_id and r.player_id = l.player_id and r.left_on is null
     and r.team_id <> coalesce(l.sold_team_id, l.kept_team_id);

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
  perform auction__event(p_auction, 'confirm', null, null, jsonb_build_object('players_written', v_written, 'spells_opened', v_count, 'players_released', v_released));
  return jsonb_build_object('players_written', v_written, 'spells_opened', v_count, 'players_released', v_released);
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
