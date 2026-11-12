-- 0054 · Season 09 live auction: each manager's shortlist, saved to their account.
--
-- A manager stars players in the pool ("My shortlist"); signed in, the list is
-- kept here so it is the same on every device. Visitors keep theirs on the
-- device only (localStorage) and never reach this table.
--
-- Privacy rule (owner decision): a shortlist is the manager's own plan. Nobody
-- else reads it — not another manager, not an admin, not the public page.
-- Admins see a count per player only ("★ N clubs have shortlisted him"),
-- through auction_shortlist_summary below, which never returns who starred him.

-- Fail fast rather than queue: the foreign keys below take locks on auctions,
-- profiles and players, and during a live auction those rows are written every
-- few seconds. Waiting behind them would also hold up every bid queued behind
-- this migration, so give up after 5 s and re-run it between players instead.
set local lock_timeout = '5s';

create table auction_shortlists (
  auction_id uuid not null references auctions (id) on delete cascade,
  -- Filled from the session; RLS still checks it, so it can only ever be the caller.
  profile_id uuid not null default auth.uid() references profiles (id) on delete cascade,
  player_id  uuid not null references players (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (auction_id, profile_id, player_id)
);
-- The admin summary groups one auction by player and counts profiles: covered by this
-- index alone, without reading the table.
create index auction_shortlists_player on auction_shortlists (auction_id, player_id, profile_id);

/*
  RLS: a signed-in manager sees, adds and removes only their own rows
  (profile_id = auth.uid()). There is deliberately
    - no policy for anon,
    - no select policy for admins (they get the summary only),
    - no update policy (a star is added or removed, never edited).
  A star can be added only while the pool can still change (setup, live,
  paused), and only for a player who is in that auction's pool; removing one
  is allowed in any status, so a manager can tidy up after the auction too.
*/
alter table auction_shortlists enable row level security;

create policy auction_shortlists_own_read on auction_shortlists
  for select to authenticated
  using (profile_id = auth.uid() and public.current_manager_id() is not null);

create policy auction_shortlists_own_add on auction_shortlists
  for insert to authenticated
  with check (
    profile_id = auth.uid()
    and public.current_manager_id() is not null
    and exists (
      select 1 from auctions a
       where a.id = auction_shortlists.auction_id and a.status in ('setup', 'live', 'paused')
    )
    and exists (
      select 1 from auction_lots l
       where l.auction_id = auction_shortlists.auction_id
         and l.player_id = auction_shortlists.player_id
    )
  );

create policy auction_shortlists_own_remove on auction_shortlists
  for delete to authenticated
  using (profile_id = auth.uid() and public.current_manager_id() is not null);

-- 0003's default privileges would hand anon select and authenticated update;
-- grant exactly what the policies above can use, and nothing else.
revoke all on auction_shortlists from anon, authenticated;
grant select, insert, delete on auction_shortlists to authenticated;

-- How many managers starred each player in one auction. Counts only: it never
-- returns a profile, manager or club id, so an admin cannot see whose plan is whose.
create or replace function public.auction_shortlist_summary(p_auction uuid)
returns table (player_id uuid, clubs int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform auction__require_admin();
  return query
    select s.player_id, count(distinct s.profile_id)::int
      from auction_shortlists s
     where s.auction_id = p_auction
     group by s.player_id;
end $$;
revoke all on function public.auction_shortlist_summary(uuid) from public, anon;
grant execute on function public.auction_shortlist_summary(uuid) to authenticated;
