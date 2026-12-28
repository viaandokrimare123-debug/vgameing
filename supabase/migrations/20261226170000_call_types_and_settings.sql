-- Upgrade 3: voice/video call type and per-account call settings. Additive only.
alter table public.vg_call_sessions add column if not exists call_type text not null default 'video'
  check (call_type in ('voice','video'));

create table public.vg_call_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ringing boolean not null default true,
  volume integer not null default 70 check (volume between 0 and 100),
  voice_tone text not null default 'classic' check (voice_tone in ('classic','digital','bell','cyber','minimal')),
  video_tone text not null default 'classic' check (video_tone in ('classic','digital','bell','cyber','minimal')),
  push_calls boolean not null default true,
  dnd boolean not null default false,
  quiet_on boolean not null default false,
  quiet_start smallint not null default 1320 check (quiet_start between 0 and 1439),
  quiet_end smallint not null default 420 check (quiet_end between 0 and 1439),
  time_zone text not null default 'Asia/Kolkata' check (char_length(time_zone) <= 64),
  updated_at timestamptz not null default now()
);
alter table public.vg_call_settings enable row level security;
revoke all on public.vg_call_settings from anon, authenticated;
grant select, insert, update on public.vg_call_settings to authenticated;
create policy call_settings_own on public.vg_call_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
