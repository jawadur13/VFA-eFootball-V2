-- VFA Platform — 0005 · Supabase Storage
--
-- One public bucket, four folders. The database stores only the URL (D2/D33,
-- design system §8):
--   media/teams/<team_id>/…      team crests      (admin, or that team's manager)
--   media/players/<player_id>/…  player photos    (players.manage)
--   media/managers/<manager_id>/… manager photos  (managers.manage)
--   media/news/<news_id>/…       article covers   (news.manage)
--
-- Type and size limits are enforced by the bucket itself, so a bad upload is
-- rejected before it reaches the app (docs/12 §4).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  2097152,  -- 2 MB
  array['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/svg+xml']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Which folder may this caller write to?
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
    return public.has_capability('managers.manage');
  elsif folder = 'news' then
    return public.has_capability('news.manage');
  end if;

  return false;
end;
$$;

-- Published media is world-readable; writes are scoped by folder.
drop policy if exists media_public_read on storage.objects;
create policy media_public_read on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists media_insert on storage.objects;
create policy media_insert on storage.objects
  for insert with check (bucket_id = 'media' and public.can_write_media(name));

drop policy if exists media_update on storage.objects;
create policy media_update on storage.objects
  for update using (bucket_id = 'media' and public.can_write_media(name))
  with check (bucket_id = 'media' and public.can_write_media(name));

drop policy if exists media_delete on storage.objects;
create policy media_delete on storage.objects
  for delete using (bucket_id = 'media' and public.can_write_media(name));
