-- V-Gameing Drive cloud save: one row per signed-in player. Additive; touches no existing table.
create table if not exists public.vdrive_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 65536),
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.vdrive_saves enable row level security;
revoke all on public.vdrive_saves from anon, authenticated;
grant select, insert, update on public.vdrive_saves to authenticated;
create policy vdrive_saves_select_own on public.vdrive_saves for select to authenticated using ((select auth.uid()) = user_id);
create policy vdrive_saves_insert_own on public.vdrive_saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy vdrive_saves_update_own on public.vdrive_saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
