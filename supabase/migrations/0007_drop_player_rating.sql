-- VFA Platform — 0007 · drop players.rating
--
-- The in-game rating is not part of what VFA tracks, so the column goes rather
-- than sitting unused and half-filled. Player statistics are goals and assists
-- only (D4) — nothing here touches those.
--
-- Added as its own migration rather than edited into 0001: the baseline is
-- already applied to the live database, and applied migrations are immutable.

alter table players drop constraint if exists players_rating_range;
alter table players drop column if exists rating;
