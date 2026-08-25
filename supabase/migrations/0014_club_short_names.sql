-- VFA Platform — 0014 · the short names, chosen rather than generated
--
-- The legacy import took the first three letters of each club's name, which is
-- how "Chaos FC" and "Chatgaiya FC" nearly collided (CHA/CHA, forced apart to
-- CHS/CHA at import time) and how "Wretchedly Terrible FC" ended up as WRE.
-- None of them were chosen; these are, from docs/short-names.md.
--
-- Thirteen change and eleven were already right. Matched on `slug` rather than
-- on the old short name, because the slug is the stable identifier and a rerun
-- of this file must not depend on what the column happened to hold.
--
-- Written as a migration rather than through the admin panel: twenty-four
-- edits by hand is twenty-four chances to fat-finger one, and this way the
-- agreed list is in the repository next to the reasoning. The trade is that it
-- does not appear in the admin activity log, which records what admins do
-- through the app — this was done to the database directly.
--
-- The `is distinct from` guard means a club whose name is already correct is
-- not written at all, so re-running touches nothing.

-- `teams_manager_column_guard` refuses any change to name, short_name, slug,
-- manager, founded or status unless the writer is the service role or holds
-- `teams.manage`. That guard is aimed at a club's own manager editing their
-- identity, and it is right. A migration connects straight to Postgres with no
-- JWT, so it is neither — hence this, which is what the guard already exempts.
-- Scoped to the transaction: the runner wraps each file in one.
set local role service_role;

update teams as t
set short_name = v.short_name
from (
  values
    ('apex-aces', 'APX'),
    ('astral-warriors', 'ASW'),
    ('athletico-madrid', 'ATM'),
    ('beast-era', 'BEA'),
    ('blaze-dominion-fc', 'BLA'),
    ('chaos-fc', 'CFC'),
    ('chatgaiya-fc', 'CTG'),
    ('dragonstone-fc', 'DSFC'),
    ('dynasty-3176', 'DYN'),
    ('fc-narsingdi-blasters', 'NAR'),
    ('ginger-fc', 'GFC'),
    ('lieutenant-fc', 'LIE'),
    ('lords-fc', 'LOR'),
    ('matriskx-fc', 'MTRX'),
    ('playmaker-fc', 'PLA'),
    ('reybon-xi', 'RXI'),
    ('spartan-shield-fc', 'SSFC'),
    ('star-vipers-cf', 'SVCF'),
    ('tatakae-fc', 'TTK'),
    ('the-destroyers-fc', 'DES'),
    ('urban-warriors', 'URB'),
    ('vampire-fc', 'VAM'),
    ('var-team', 'VAR'),
    ('wretchedly-terrible-fc', 'WTF')
) as v (slug, short_name)
where t.slug = v.slug
  and t.short_name is distinct from v.short_name;

-- Season 09's eight demo clubs are deliberately absent: they are placeholders
-- to be cleared before the real Season 09 begins.
