-- VFA Platform — 0022 · a manager's own photograph
--
-- `media/managers/<manager_id>/…` was writable only by an admin holding
-- `managers.manage`, which is why fifteen managers have no photograph between
-- them: the field exists, the public profile page renders it, and the only
-- person who could fill it in was somebody else.
--
-- The club folder has allowed this since 0005 — `teams/<team_id>/` is writable
-- by that club's own manager. This is the same rule for the same person, one
-- folder along.
--
-- Deliberately narrow: `<manager_id>` must be *their* manager id. A manager
-- cannot write into another manager's folder, and nothing else about the
-- permission changes.
create or replace function public.can_write_media(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  parts text[];
  folder text;
  owner_ref text;
begin
  if public.is_service_role() then
    return true;
  end if;

  parts := storage.foldername(object_name);
  folder := parts[1];
  owner_ref := parts[2];

  if folder = 'teams' then
    -- Admins with teams.manage, or the manager of that specific club.
    return public.has_capability('teams.manage')
        or exists (
             select 1 from teams t
             where t.id::text = owner_ref
               and t.manager_id = public.current_manager_id()
           );
  elsif folder = 'players' then
    return public.has_capability('players.manage');
  elsif folder = 'managers' then
    -- Admins with managers.manage, or that manager themselves.
    return public.has_capability('managers.manage')
        or owner_ref = public.current_manager_id()::text;
  elsif folder = 'news' then
    return public.has_capability('news.manage');
  end if;

  return false;
end;
$$;
