create or replace function private.vg_is_daily_mission_admin()
returns boolean language sql security definer set search_path = '' as $$
  select auth.uid() is not null and exists(select 1 from public.vg_admins a where a.user_id=auth.uid());
$$;
revoke all on function private.vg_is_daily_mission_admin() from public,anon;
grant execute on function private.vg_is_daily_mission_admin() to authenticated;

create or replace function public.vg_is_daily_mission_admin()
returns boolean language sql security invoker set search_path = '' as $$
  select private.vg_is_daily_mission_admin();
$$;
revoke all on function public.vg_is_daily_mission_admin() from public,anon;
grant execute on function public.vg_is_daily_mission_admin() to authenticated;

create policy "V-GAMEING admins can read mission review queue"
on public.vg_daily_mission_submissions for select to authenticated
using ((select private.vg_is_daily_mission_admin()));
