-- VFA Platform — 0032 · privileged columns are not self-service
-- (audit SEC-1, SEC-3, SEC-7)
--
-- Before this, `profiles_update_own` let any signed-in user update every column
-- of their own profile, including `role`, `is_owner` and `is_super_admin`, and
-- `profiles_manage` let an admin holding only `managers.manage` do the same to
-- any profile. `managers_update_own` likewise let a manager rename or retire
-- themselves, which the dashboard never offers.
--
-- Production writes to these columns all go through the service client
-- (src/app/admin/admins/actions.ts, src/app/admin/managers/actions.ts), which
-- `is_service_role()` exempts from every guard below.

-- ---------------------------------------------------------------------------
-- 1. Capabilities need an admin role, so a stray flag or capability row on a
--    manager grants nothing. The owner always passes, whatever their role, so
--    they can never be locked out (ruling R4).
-- ---------------------------------------------------------------------------
create or replace function public.has_capability(cap admin_capability)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from profiles p
    where p.id = auth.uid()
      and (p.role = 'admin' or p.is_owner)
      and (
        p.is_owner
        -- Super admins hold everything except reopening a closed season.
        or (p.is_super_admin and cap <> 'season.reopen')
        or exists (
          select 1 from admin_capabilities ac
          where ac.profile_id = p.id and ac.capability = cap
        )
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. role / is_owner change only through the service role, and is_super_admin
--    only through the service role or the owner.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_service_role() then
    return new;
  end if;

  if new.role is distinct from old.role
     or new.is_owner is distinct from old.is_owner then
    raise exception 'Only the server may change a role or ownership';
  end if;

  if new.is_super_admin is distinct from old.is_super_admin
     and not exists (select 1 from profiles where id = auth.uid() and is_owner) then
    raise exception 'Only the owner may grant or remove super admin';
  end if;

  return new;
end;
$$;

create trigger profiles_privilege_guard
  before update on profiles
  for each row execute function public.enforce_profile_privileges();

-- ---------------------------------------------------------------------------
-- 3. Column grant: a signed-in user may only touch the display fields. Which
--    rows they reach is still decided by RLS (their own, or any with
--    admins.manage).
-- ---------------------------------------------------------------------------
revoke update on profiles from authenticated;
grant update (display_name, avatar_url) on profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 4. managers.manage no longer writes profiles; only admins.manage does.
-- ---------------------------------------------------------------------------
drop policy profiles_manage on profiles;
create policy profiles_manage on profiles
  for all using (public.has_capability('admins.manage'))
  with check (public.has_capability('admins.manage'));

-- ---------------------------------------------------------------------------
-- 5. Managers edit their own nickname / bio / socials / photo, nothing else —
--    the same fields as updateOwnProfile in src/app/dashboard/actions.ts.
--    Admins with managers.manage (setManagerStatus) and the service role
--    (updateManager) are exempt.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_manager_self_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_service_role() or public.has_capability('managers.manage') then
    return new;
  end if;

  if new.id            is distinct from old.id
     or new.profile_id is distinct from old.profile_id
     or new.name       is distinct from old.name
     or new.status     is distinct from old.status
     or new.created_at is distinct from old.created_at then
    raise exception 'Managers may only edit their nickname, bio, socials and photo';
  end if;

  return new;
end;
$$;

create trigger managers_self_column_guard
  before update on managers
  for each row execute function public.enforce_manager_self_columns();
