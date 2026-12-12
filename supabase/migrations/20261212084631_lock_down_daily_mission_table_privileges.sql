revoke all on public.vg_daily_mission_submissions from public, anon, authenticated;
grant select, insert on public.vg_daily_mission_submissions to authenticated;
revoke all on public.vg_daily_mission_progress from public, anon, authenticated;
grant select on public.vg_daily_mission_progress to authenticated;
revoke all on public.vg_daily_mission_bonuses from public, anon, authenticated;
grant select on public.vg_daily_mission_bonuses to authenticated;
