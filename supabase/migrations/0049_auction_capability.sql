-- 0049 · Who may run the Season 09 auction (docs/14-season-09-auction.md §1).
-- Its own migration: a value added to an enum cannot be used in the same
-- transaction, and 0050–0052 use it.
alter type admin_capability add value if not exists 'auction.run';
