-- Migration 7: Fix enforce_team_manager_columns to allow service_role writes.
-- The admin client uses the service_role key (no auth session), so auth.uid()
-- is null and is_admin() returns false, incorrectly blocking admin operations.
-- Fix: bypass the column guard when running as service_role.

create or replace function public.enforce_team_manager_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow service_role (admin client) and authenticated admins.
  if current_setting('role') = 'service_role' or public.is_admin() then
    return new;
  end if;

  -- Non-admins (managers) must not change protected columns.
  if new.name        is distinct from old.name
     or new.short_name is distinct from old.short_name
     or new.slug       is distinct from old.slug
     or new.manager_id is distinct from old.manager_id
     or new.founded    is distinct from old.founded then
    raise exception 'Managers may only edit bio, socials, and logo_url';
  end if;

  return new;
end;
$$;
