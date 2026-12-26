-- Upgrade 1: profile pictures. Additive only; no existing data is changed.
alter table public.vg_profiles add column if not exists avatar_url text;

-- Only built-in designs or a file in the player's own storage folder. No outside URLs.
alter table public.vg_profiles drop constraint if exists vg_profiles_avatar_url_check;
alter table public.vg_profiles add constraint vg_profiles_avatar_url_check check (
  avatar_url is null
  or avatar_url ~ '^preset:([0-9]|1[0-9]|2[0-3])$'
  or avatar_url ~ ('^https://xtmjivldcwyajgyhmygk[.]supabase[.]co/storage/v1/object/public/vg-avatars/' || user_id::text || '/[0-9]+[.](webp|jpg|png)$')
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vg-avatars', 'vg-avatars', true, 1048576, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

create policy vg_avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'vg-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy vg_avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'vg-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy vg_avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'vg-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='vg_profiles') then
    alter publication supabase_realtime add table public.vg_profiles;
  end if;
end $$;
