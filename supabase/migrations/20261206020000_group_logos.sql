-- =============================================================================
-- Group logos
--   * groups.logo_url: public URL of the current logo (null = none).
--   * Storage bucket "group-logos": public read (logos are shown on pages),
--     files stored as <group_id>/<file>. Only that group's admins can
--     upload, replace or delete. Max 1 MB; PNG, JPEG or WebP (no SVG: it can
--     carry scripts).
-- =============================================================================
alter table public.groups add column if not exists logo_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('group-logos', 'group-logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public             = excluded.public,
  file_size_limit    = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Group id from an object path "<group_id>/<file>", or null if it isn't a uuid.
create or replace function public.group_id_from_path(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when (storage.foldername(p_name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then ((storage.foldername(p_name))[1])::uuid
  end;
$$;

-- Listing/removing files needs select; public URLs work without it.
create policy "group members list logos"
  on storage.objects for select to authenticated
  using (bucket_id = 'group-logos' and public.is_group_member(public.group_id_from_path(name)));

create policy "group admins upload logos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'group-logos' and public.is_group_admin(public.group_id_from_path(name)));

create policy "group admins update logos"
  on storage.objects for update to authenticated
  using (bucket_id = 'group-logos' and public.is_group_admin(public.group_id_from_path(name)))
  with check (bucket_id = 'group-logos' and public.is_group_admin(public.group_id_from_path(name)));

create policy "group admins delete logos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'group-logos' and public.is_group_admin(public.group_id_from_path(name)));
