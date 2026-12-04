-- 0058 · Priority time: the last minutes before every Gameweek deadline (owner, 2026-12-04).
--
-- A match not played by then is decided by it: both managers must be active and
-- start the match before the deadline (rulebook, "Priority Time"). The length is
-- the season's, so an admin changes it in one place for every Gameweek. 0 = off.
-- It is shown, never enforced, like the deadline itself (D6).
--
-- Reading and writing follow the policies `seasons` already has (0003): anyone
-- reads, season.manage writes.

set local lock_timeout = '5s';

alter table seasons
  add column priority_minutes smallint not null default 25
    constraint seasons_priority_minutes_range check (priority_minutes between 0 and 240);

comment on column seasons.priority_minutes is
  'Length of priority time: the last minutes before each Gameweek deadline. 0 turns it off.';
