-- VFA Platform — 0012 · points adjustments
--
-- An admin sometimes has to dock a club points — an ineligible player, a
-- forfeit, a disciplinary ruling (rulebook §15.2) — and occasionally to award
-- some back.
--
-- The whole design follows from one fact: `recompute_stage_standings()` DELETEs
-- every row for a stage and rebuilds it from played matches. Anything stored on
-- a standings row is therefore destroyed the next time a result is entered. So
-- adjustments live in their own table and are folded in during the rebuild —
-- the same shape `standings_overrides` uses, and for the same reason.
--
-- Only stages that have a table can carry one: league, group and swiss. A
-- knockout stage has no standings at all.

-- ---------------------------------------------------------------------------
-- The adjustments
-- ---------------------------------------------------------------------------
-- One row per incident rather than a running total per club: each has its own
-- reason and date, and a club penalised twice should show as two rulings.
create table standings_adjustments (
  id         uuid primary key default gen_random_uuid(),
  stage_id   uuid not null references stages (id) on delete cascade,
  group_id   uuid references groups (id) on delete cascade,
  team_id    uuid not null references teams (id) on delete cascade,
  -- Signed: negative docks points, positive restores them. Never zero, which
  -- would be a row that claims something happened and changes nothing.
  points     int  not null,
  reason     text not null,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint standings_adjustments_not_zero check (points <> 0),
  constraint standings_adjustments_reason_present check (length(btrim(reason)) > 0)
);

create index standings_adjustments_stage_idx on standings_adjustments (stage_id);

-- ---------------------------------------------------------------------------
-- Standings carry the total, and what it is made of
-- ---------------------------------------------------------------------------
-- `points` keeps its meaning — what the club earned on the pitch — so nothing
-- that reads it starts lying. The adjustment sits beside it and the total is
-- generated, the way goal_diff already is.
alter table standings add column if not exists adjustment int not null default 0;
alter table standings
  add column if not exists total_points int generated always as (points + adjustment) stored;

-- ---------------------------------------------------------------------------
-- The engine, on adjusted points
-- ---------------------------------------------------------------------------
-- Head-to-head and ranking must both use the total. Ranking on the total while
-- comparing "level" on earned points would let the table disagree with itself.
drop function if exists public.stage_level_rows(uuid);

create or replace function public.stage_level_rows(p_stage_id uuid)
returns table (
  standing_id  uuid,
  team_id      uuid,
  group_id     uuid,
  points       int,   -- earned on the pitch
  adjustment   int,
  total_points int,   -- what the table ranks on
  goal_diff    int,
  goals_for    int,
  h2h_pts      int
)
language sql
stable
security invoker
set search_path = public
as $$
  with base as (
    select s.id, s.team_id, s.group_id, s.points, s.adjustment, s.total_points,
           s.goal_diff, s.goals_for
    from standings s
    where s.stage_id = p_stage_id
  ),
  -- Head-to-head points earned only against clubs identical on total points,
  -- GD and GF.
  h2h as (
    select me.id,
           coalesce(sum(case when tr.gf > tr.ga then 3
                             when tr.gf = tr.ga then 1
                             else 0 end), 0) as pts
    from base me
    join base opp
      on me.group_id is not distinct from opp.group_id
     and me.team_id <> opp.team_id
     and me.total_points = opp.total_points
     and me.goal_diff = opp.goal_diff
     and me.goals_for = opp.goals_for
    join lateral (
      select m.home_score as gf, m.away_score as ga
        from matches m
       where m.stage_id = p_stage_id and m.status = 'played'
         and m.home_team_id = me.team_id and m.away_team_id = opp.team_id
         and m.home_score is not null and m.away_score is not null
      union all
      select m.away_score as gf, m.home_score as ga
        from matches m
       where m.stage_id = p_stage_id and m.status = 'played'
         and m.away_team_id = me.team_id and m.home_team_id = opp.team_id
         and m.home_score is not null and m.away_score is not null
    ) tr on true
    group by me.id
  )
  select b.id, b.team_id, b.group_id, b.points, b.adjustment, b.total_points,
         b.goal_diff, b.goals_for, coalesce(h.pts, 0)::int
  from base b
  left join h2h h on h.id = b.id;
$$;

grant execute on function public.stage_level_rows(uuid) to anon, authenticated;

create or replace function public.rank_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  drop table if exists _vfa_rank;

  create temp table _vfa_rank as
  select standing_id as id, team_id, group_id, total_points, goal_diff, goals_for, h2h_pts
  from public.stage_level_rows(p_stage_id);

  -- D20: an override only means something while its clubs are still exactly
  -- level. Once a result — or an adjustment — separates them, discard it.
  perform set_config('vfa.pruning_overrides', 'on', true);
  perform set_config('vfa.internal_write', 'on', true);

  delete from standings_overrides o
  where o.stage_id = p_stage_id
    and not exists (
      select 1
      from _vfa_rank mine
      join _vfa_rank peer
        on peer.group_id is not distinct from mine.group_id
       and peer.team_id <> mine.team_id
       and peer.total_points = mine.total_points
       and peer.goal_diff = mine.goal_diff
       and peer.goals_for = mine.goals_for
       and peer.h2h_pts   = mine.h2h_pts
      where mine.team_id = o.team_id
        and mine.group_id is not distinct from o.group_id
    );

  perform set_config('vfa.pruning_overrides', 'off', true);
  perform set_config('vfa.internal_write', 'off', true);

  -- total points → GD → GF → head-to-head → admin decision → club name.
  with ranked as (
    select r.id,
           row_number() over (
             partition by r.group_id
             order by r.total_points desc,
                      r.goal_diff desc,
                      r.goals_for desc,
                      r.h2h_pts desc,
                      coalesce(o.position, 2147483647),
                      t.name
           ) as rnk
    from _vfa_rank r
    join teams t on t.id = r.team_id
    left join standings_overrides o
      on o.stage_id = p_stage_id
     and o.team_id = r.team_id
     and o.group_id is not distinct from r.group_id
  )
  update standings s
     set rank = ranked.rnk
    from ranked
   where s.id = ranked.id;

  drop table if exists _vfa_rank;
end;
$$;

-- Sum every adjustment for a club into its standings row. Called by the
-- rebuild and by the adjustments trigger, so there is one definition of what
-- "the adjustment" means.
create or replace function public.apply_stage_adjustments(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  update standings s
     set adjustment = coalesce((
           select sum(a.points)
           from standings_adjustments a
           where a.stage_id = s.stage_id
             and a.team_id = s.team_id
             and a.group_id is not distinct from s.group_id
         ), 0)
   where s.stage_id = p_stage_id;
end;
$fn$;

-- ---------------------------------------------------------------------------
-- Recompute hooks
-- ---------------------------------------------------------------------------
-- The rebuild is 0002's function unchanged, with one line added: the insert
-- creates rows with adjustment 0, so the adjustments have to be reapplied
-- before the ranking pass reads them.
create or replace function public.recompute_stage_standings(p_stage_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_stage_type stage_type;
begin
  select type into v_stage_type from stages where id = p_stage_id;

  -- Knockout stages have no table; progression is winner_team_id + next_match_id.
  if v_stage_type is null or v_stage_type = 'knockout' then
    delete from standings where stage_id = p_stage_id;
    return;
  end if;

  delete from standings where stage_id = p_stage_id;

  insert into standings (
    stage_id, group_id, team_id,
    played, won, drawn, lost, goals_for, goals_against, points
  )
  with played_matches as (
    select m.group_id, m.home_team_id, m.away_team_id, m.home_score, m.away_score
    from matches m
    where m.stage_id = p_stage_id
      and m.status = 'played'
      and m.home_team_id is not null
      and m.away_team_id is not null
      and m.home_score is not null
      and m.away_score is not null
  ),
  team_rows as (
    select group_id, home_team_id as team_id, home_score as gf, away_score as ga
      from played_matches
    union all
    select group_id, away_team_id as team_id, away_score as gf, home_score as ga
      from played_matches
  )
  select
    p_stage_id,
    group_id,
    team_id,
    count(*),
    count(*) filter (where gf > ga),
    count(*) filter (where gf = ga),
    count(*) filter (where gf < ga),
    coalesce(sum(gf), 0),
    coalesce(sum(ga), 0),
    coalesce(sum(case when gf > ga then 3 when gf = ga then 1 else 0 end), 0)
  from team_rows
  group by group_id, team_id;

  perform public.apply_stage_adjustments(p_stage_id);
  perform public.rank_stage_standings(p_stage_id);
end;
$$;

-- Adding, changing or lifting an adjustment reapplies and re-ranks at once.
create or replace function public.trg_adjustment_recompute()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_stage_id uuid;
begin
  v_stage_id := case when tg_op = 'DELETE' then old.stage_id else new.stage_id end;
  perform public.apply_stage_adjustments(v_stage_id);
  perform public.rank_stage_standings(v_stage_id);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger standings_adjustments_recompute
  after insert or update or delete on standings_adjustments
  for each row execute function public.trg_adjustment_recompute();

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
alter table standings_adjustments enable row level security;

-- A table that silently disagrees with its own W/D/L is a bug report waiting to
-- happen, so the deduction and its reason are public.
create policy standings_adjustments_public_read on standings_adjustments
  for select using (true);

create policy standings_adjustments_write on standings_adjustments
  for all using (public.has_capability('standings.adjust'))
  with check (public.has_capability('standings.adjust'));

grant select on standings_adjustments to anon, authenticated;
grant insert, update, delete on standings_adjustments to authenticated;

-- A closed season is read-only, adjustments included.
create trigger standings_adjustments_season_lock
  before insert or update or delete on standings_adjustments
  for each row execute function public.enforce_season_lock('stage_id', 'stage');

-- Refresh every existing table so the new columns are populated.
do $$
declare s record;
begin
  for s in select id from stages where type <> 'knockout' loop
    perform public.recompute_stage_standings(s.id);
  end loop;
end $$;
