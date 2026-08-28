-- VFA Platform — 0026 · the child table goes
--
-- 0025 turned every leg into a match. Keeping `match_legs` beside them would
-- be two places to record one game, which is how two records of the same thing
-- drift apart — and the whole reason for 0025 was that they already had.
--
-- Its own file because 0025 ends as `service_role`, and only the owner may
-- drop a table. `cascade` takes the RLS policy and the season-lock trigger
-- that hung off it.
drop table if exists match_legs cascade;
