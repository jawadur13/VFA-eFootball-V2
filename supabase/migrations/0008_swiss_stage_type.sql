-- 0008 — Add a 'swiss' value to the stage_type enum.
--
-- Swiss stages (e.g. VCL Option 1) behave like a league table for standings
-- but never auto-generate fixtures; every matchup is created manually.
--
-- NOTE: `ALTER TYPE ... ADD VALUE` cannot run inside a transaction block
-- alongside statements that use the new value. This migration only adds the
-- enum value; nothing else references 'swiss' at migration time.

alter type stage_type add value if not exists 'swiss';
