-- Players can report uploaded profile pictures; admins can review and remove them.
create table public.vg_avatar_reports (
  id uuid primary key default gen_random_uuid(),
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  avatar_url text not null,
  status text not null default 'open' check (status in ('open','removed','dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, reported_user_id, avatar_url)
);
alter table public.vg_avatar_reports enable row level security;
revoke all on public.vg_avatar_reports from anon, authenticated;
grant select, insert on public.vg_avatar_reports to authenticated;
create policy avatar_reports_insert on public.vg_avatar_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid()) and reported_user_id <> reporter_id and status = 'open'
    and exists (select 1 from public.vg_profiles p where p.user_id = reported_user_id and p.avatar_url = vg_avatar_reports.avatar_url)
  );
create policy avatar_reports_select on public.vg_avatar_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.vg_is_daily_mission_admin());

create function public.vg_admin_resolve_avatar_report(report_id uuid, remove_picture boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.vg_avatar_reports;
begin
  if not exists (select 1 from public.vg_admins a where a.user_id = auth.uid()) then raise exception 'Not authorized'; end if;
  select * into r from public.vg_avatar_reports where id = report_id and status = 'open';
  if not found then return; end if;
  if remove_picture then
    update public.vg_profiles set avatar_url = null, updated_at = now()
      where user_id = r.reported_user_id and avatar_url = r.avatar_url;
  end if;
  update public.vg_avatar_reports set status = case when remove_picture then 'removed' else 'dismissed' end
    where reported_user_id = r.reported_user_id and avatar_url = r.avatar_url and status = 'open';
end $$;
revoke all on function public.vg_admin_resolve_avatar_report(uuid, boolean) from public, anon;
grant execute on function public.vg_admin_resolve_avatar_report(uuid, boolean) to authenticated;

create policy vg_avatars_select_admin on storage.objects for select to authenticated
  using (bucket_id = 'vg-avatars' and public.vg_is_daily_mission_admin());
create policy vg_avatars_delete_admin on storage.objects for delete to authenticated
  using (bucket_id = 'vg-avatars' and public.vg_is_daily_mission_admin());
