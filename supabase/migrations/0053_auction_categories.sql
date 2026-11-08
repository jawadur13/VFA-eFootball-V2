-- VFA Platform — 0053 · auction pool categories
--
-- Groups for the pool ("Marquee", "Category A", …). A label only: every player
-- still opens at 1 CR and there is no per-category limit. The admin names,
-- orders, adds and removes categories and moves players between them; the
-- selling order can be re-sorted by category while the auction is in setup.

create table auction_categories (
  id         uuid primary key default gen_random_uuid(),
  auction_id uuid not null references auctions (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  sort_no    int  not null,
  constraint auction_categories_name_unique unique (auction_id, name),
  constraint auction_categories_sort_unique unique (auction_id, sort_no) deferrable initially immediate
);

alter table auction_lots
  add column category_id uuid references auction_categories (id) on delete set null;
create index auction_lots_category on auction_lots (category_id) where category_id is not null;

alter table auction_categories enable row level security;
create policy auction_categories_read on auction_categories for select using (true);
revoke insert, update, delete, truncate on auction_categories from anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table auction_categories;
  end if;
end $$;

-- Categories can change at any point before Confirm.
create or replace function public.auction__category_auction(p_category uuid)
returns uuid language plpgsql as $$
declare v uuid;
begin
  select auction_id into v from auction_categories where id = p_category;
  if v is null then raise exception 'Category not found.'; end if;
  perform auction__lock(v, array['setup', 'live', 'paused', 'finished']::auction_status[]);
  return v;
end $$;
revoke all on function public.auction__category_auction(uuid) from public, anon, authenticated;

create or replace function public.auction_category_add(p_auction uuid, p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup', 'live', 'paused', 'finished']::auction_status[]);
  if exists (select 1 from auction_categories where auction_id = p_auction and lower(name) = lower(btrim(p_name))) then
    raise exception 'A category with that name already exists.';
  end if;
  insert into auction_categories (auction_id, name, sort_no)
  select p_auction, btrim(p_name), coalesce(max(sort_no), 0) + 1
    from auction_categories where auction_id = p_auction
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.auction_category_rename(p_category uuid, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare v_auction uuid;
begin
  perform auction__require_admin();
  v_auction := auction__category_auction(p_category);
  if exists (select 1 from auction_categories where auction_id = v_auction and id <> p_category
             and lower(name) = lower(btrim(p_name))) then
    raise exception 'A category with that name already exists.';
  end if;
  update auction_categories set name = btrim(p_name) where id = p_category;
end $$;

-- Its players stay in the pool, uncategorised.
create or replace function public.auction_category_delete(p_category uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auction__require_admin();
  perform auction__category_auction(p_category);
  delete from auction_categories where id = p_category;
end $$;

-- p_ids lists every category of the auction exactly once, in the new order.
create or replace function public.auction_category_reorder(p_auction uuid, p_ids uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup', 'live', 'paused', 'finished']::auction_status[]);
  if (select count(*) from auction_categories where auction_id = p_auction) <> cardinality(p_ids)
     or exists (select 1 from auction_categories where auction_id = p_auction and not (id = any (p_ids))) then
    raise exception 'The new order must list every category exactly once.';
  end if;
  set constraints auction_categories_sort_unique deferred;
  update auction_categories set sort_no = array_position(p_ids, id) where auction_id = p_auction;
end $$;

-- Move players into a category (p_category null = uncategorised).
create or replace function public.auction_set_category(p_auction uuid, p_lots uuid[], p_category uuid)
returns int language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup', 'live', 'paused', 'finished']::auction_status[]);
  if p_category is not null and not exists (
       select 1 from auction_categories where id = p_category and auction_id = p_auction) then
    raise exception 'That category is not in this auction.';
  end if;
  if exists (select 1 from unnest(p_lots) x
             where not exists (select 1 from auction_lots where id = x and auction_id = p_auction)) then
    raise exception 'A player is not in this auction.';
  end if;
  update auction_lots set category_id = p_category
   where auction_id = p_auction and id = any (p_lots) and category_id is distinct from p_category;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Re-sort the selling order by category (in category order, uncategorised
-- last), keeping the existing order inside each category. Setup only.
create or replace function public.auction_order_by_category(p_auction uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform auction__require_admin();
  perform auction__lock(p_auction, array['setup']::auction_status[]);
  set constraints auction_lots_order_unique deferred;
  update auction_lots l set order_no = r.n
    from (select l2.id, row_number() over (order by c.sort_no nulls last, l2.order_no) n
            from auction_lots l2 left join auction_categories c on c.id = l2.category_id
           where l2.auction_id = p_auction) r
   where l.id = r.id;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'auction_category_add(uuid, text)', 'auction_category_rename(uuid, text)',
    'auction_category_delete(uuid)', 'auction_category_reorder(uuid, uuid[])',
    'auction_set_category(uuid, uuid[], uuid)', 'auction_order_by_category(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
