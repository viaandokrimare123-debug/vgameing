begin;
revoke all privileges on table public.vg_lfg_rooms, public.vg_lfg_join_requests, public.vg_lfg_reports
  from public, anon, authenticated;

grant select, insert on table public.vg_lfg_rooms to authenticated;
grant update (status) on table public.vg_lfg_rooms to authenticated;

grant select, insert on table public.vg_lfg_join_requests to authenticated;
grant update (status, updated_at) on table public.vg_lfg_join_requests to authenticated;

grant select, insert on table public.vg_lfg_reports to authenticated;

revoke all privileges on table public.vg_push_delivery_log from public, anon, authenticated;
grant select, insert, update, delete on table public.vg_push_delivery_log to service_role;
commit;
