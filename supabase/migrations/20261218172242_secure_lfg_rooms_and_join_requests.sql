begin;

-- Lock the legacy contact-handle LFG table without deleting its existing rows.
drop policy if exists "Public can create LFG posts" on public.lfg_posts;
drop policy if exists "Public can read active LFG posts" on public.lfg_posts;
revoke all on table public.lfg_posts from anon, authenticated;

-- Authenticated-only rooms contain no public contact-handle fields.
create table if not exists public.vg_lfg_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  game_name text not null check (char_length(btrim(game_name)) between 2 and 36),
  game_mode text not null check (game_mode in ('Survival','Creative','Minigames','Build Team','Co-op','Other')),
  edition text not null default 'Not applicable' check (edition in ('Java','Bedrock','Either','Not applicable')),
  region text not null default 'Any' check (region in ('Any','Asia','Europe','North America','South America','Oceania','Africa')),
  player_limit smallint not null default 4 check (player_limit between 2 and 8),
  details text not null
    check (char_length(btrim(details)) between 10 and 240)
    check (details !~* '(https?://|www[.]|discord|whatsapp|telegram|instagram|snapchat|@[[:alnum:]_.-]{3,}|[0-9]{7,}|fuck|shit|bitch|asshole|porn|nazi|slur)'),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 hours')
);

create index if not exists vg_lfg_rooms_open_expiry_idx
  on public.vg_lfg_rooms (status, expires_at desc);
create index if not exists vg_lfg_rooms_owner_created_idx
  on public.vg_lfg_rooms (owner_id, created_at desc);

create table if not exists public.vg_lfg_join_requests (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.vg_lfg_rooms(id) on delete restrict,
  requester_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, requester_id)
);

create index if not exists vg_lfg_join_room_status_idx
  on public.vg_lfg_join_requests (room_id, status, created_at desc);
create index if not exists vg_lfg_join_requester_idx
  on public.vg_lfg_join_requests (requester_id, created_at desc);

create table if not exists public.vg_lfg_reports (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.vg_lfg_rooms(id) on delete restrict,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('unsafe_contact','harassment','inappropriate_content','spam','other')),
  created_at timestamptz not null default now(),
  unique (room_id, reporter_id)
);

alter table public.vg_lfg_rooms enable row level security;
alter table public.vg_lfg_join_requests enable row level security;
alter table public.vg_lfg_reports enable row level security;

drop policy if exists vg_lfg_rooms_read_authenticated on public.vg_lfg_rooms;
create policy vg_lfg_rooms_read_authenticated
  on public.vg_lfg_rooms for select to authenticated
  using (owner_id = (select auth.uid()) or (status = 'open' and expires_at > now()));

drop policy if exists vg_lfg_rooms_insert_owner on public.vg_lfg_rooms;
create policy vg_lfg_rooms_insert_owner
  on public.vg_lfg_rooms for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status = 'open'
    and expires_at > now()
    and expires_at <= now() + interval '24 hours'
  );

drop policy if exists vg_lfg_rooms_update_owner on public.vg_lfg_rooms;
create policy vg_lfg_rooms_update_owner
  on public.vg_lfg_rooms for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists vg_lfg_join_select_participant on public.vg_lfg_join_requests;
create policy vg_lfg_join_select_participant
  on public.vg_lfg_join_requests for select to authenticated
  using (
    requester_id = (select auth.uid())
    or exists (
      select 1 from public.vg_lfg_rooms r
      where r.id = room_id and r.owner_id = (select auth.uid())
    )
  );

drop policy if exists vg_lfg_join_insert_requester on public.vg_lfg_join_requests;
create policy vg_lfg_join_insert_requester
  on public.vg_lfg_join_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.vg_lfg_rooms r
      where r.id = room_id
        and r.owner_id <> (select auth.uid())
        and r.status = 'open'
        and r.expires_at > now()
    )
  );

drop policy if exists vg_lfg_join_update_participant on public.vg_lfg_join_requests;
create policy vg_lfg_join_update_participant
  on public.vg_lfg_join_requests for update to authenticated
  using (
    (requester_id = (select auth.uid()) and status = 'pending')
    or exists (
      select 1 from public.vg_lfg_rooms r
      where r.id = room_id and r.owner_id = (select auth.uid())
    )
  )
  with check (
    (requester_id = (select auth.uid()) and status = 'cancelled')
    or (
      status in ('accepted','declined')
      and exists (
        select 1 from public.vg_lfg_rooms r
        where r.id = room_id and r.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists vg_lfg_reports_insert_owner on public.vg_lfg_reports;
create policy vg_lfg_reports_insert_owner
  on public.vg_lfg_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (select 1 from public.vg_lfg_rooms r where r.id = room_id)
  );

drop policy if exists vg_lfg_reports_read_reporter_or_admin on public.vg_lfg_reports;
create policy vg_lfg_reports_read_reporter_or_admin
  on public.vg_lfg_reports for select to authenticated
  using (
    reporter_id = (select auth.uid())
    or exists (
      select 1 from public.vg_admins a
      where a.user_id = (select auth.uid())
    )
  );

revoke all on table public.vg_lfg_rooms, public.vg_lfg_join_requests, public.vg_lfg_reports from anon;
grant select, insert on table public.vg_lfg_rooms to authenticated;
grant update (status) on table public.vg_lfg_rooms to authenticated;
grant select, insert on table public.vg_lfg_join_requests to authenticated;
grant update (status, updated_at) on table public.vg_lfg_join_requests to authenticated;
grant select, insert on table public.vg_lfg_reports to authenticated;
revoke delete on table public.vg_lfg_rooms, public.vg_lfg_join_requests, public.vg_lfg_reports from anon, authenticated;

-- The trigger is in a private, non-exposed schema and has no user-callable execute grant.
create schema if not exists vg_private;
revoke all on schema vg_private from public, anon, authenticated;
create or replace function vg_private.enforce_lfg_join_capacity()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid;
  v_limit smallint;
  v_accepted bigint;
begin
  if tg_op = 'UPDATE' and old.status is distinct from new.status and new.status = 'accepted' then
    select r.owner_id, r.player_limit into v_owner, v_limit
      from public.vg_lfg_rooms r
     where r.id = new.room_id
     for update;
    if v_owner is null or auth.uid() is distinct from v_owner then
      raise exception 'Only the room owner can accept a join request.';
    end if;
    select count(*) into v_accepted
      from public.vg_lfg_join_requests j
     where j.room_id = new.room_id and j.status = 'accepted' and j.id <> new.id;
    if v_accepted + 2 > v_limit then
      raise exception 'This squad is full.';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function vg_private.enforce_lfg_join_capacity() from public, anon, authenticated;
drop trigger if exists vg_lfg_join_capacity_guard on public.vg_lfg_join_requests;
create trigger vg_lfg_join_capacity_guard
before update of status on public.vg_lfg_join_requests
for each row execute function vg_private.enforce_lfg_join_capacity();

commit;
