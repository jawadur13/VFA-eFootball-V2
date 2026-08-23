-- VFA Platform — 0011 · a capability for adjusting points
--
-- Deliberately alone in its own migration. Postgres allows
-- `alter type ... add value` inside a transaction, but the new value cannot be
-- **used** in the same transaction — and the migration runner wraps every file
-- in one. So the value is added here and used in 0012.
--
-- Separate from `standings.resolve` on purpose: ordering two clubs that are
-- exactly level is bookkeeping, docking a club points is a disciplinary act
-- (rulebook §15), and the same person need not be trusted with both.

alter type admin_capability add value if not exists 'standings.adjust';
