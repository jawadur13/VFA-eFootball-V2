-- 0059 · Small crest copies (owner, 2026-12-09).
--
-- Club crests are 512–960 px PNG/JPEG (up to 211 KB each, 3.6 MB for all 31)
-- but are shown at 20–96 px. `logo_thumb_url` points at a 192 px WebP copy
-- (scripts/team-logo-thumbs.mjs), which the site uses for badges up to 96 px.
-- The original stays, for large views and the share cards.
--
-- A copy belongs to one logo. When `logo_url` changes and the same update does
-- not set a new copy, the old copy is cleared, so a badge never shows the
-- previous crest; the site falls back to the original until a copy is made.

set local lock_timeout = '5s';

alter table teams add column logo_thumb_url text;

comment on column teams.logo_thumb_url is
  'A 192 px WebP copy of logo_url for small badges; null until made, cleared when logo_url changes.';

create or replace function public.teams_clear_stale_logo_thumb()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.logo_url is distinct from old.logo_url
     and new.logo_thumb_url is not distinct from old.logo_thumb_url then
    new.logo_thumb_url := null;
  end if;
  return new;
end;
$$;

create trigger teams_clear_stale_logo_thumb
  before update of logo_url on teams
  for each row execute function public.teams_clear_stale_logo_thumb();
