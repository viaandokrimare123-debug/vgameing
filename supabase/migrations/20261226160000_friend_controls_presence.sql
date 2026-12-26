-- Upgrade 2: cancel / remove / block, presence and mutual friends. Additive; no rows are deleted.
create table public.vg_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.vg_blocks enable row level security;
revoke all on public.vg_blocks from anon, authenticated;
grant select, delete on public.vg_blocks to authenticated;
create policy blocks_select_own on public.vg_blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy blocks_delete_own on public.vg_blocks for delete to authenticated using (blocker_id = (select auth.uid()));

create function private.vg_blocked_between(a uuid, b uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select (select auth.uid()) in (a, b) and exists (
    select 1 from public.vg_blocks k
    where (k.blocker_id = a and k.blocked_id = b) or (k.blocker_id = b and k.blocked_id = a));
$$;
revoke all on function private.vg_blocked_between(uuid, uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.vg_blocked_between(uuid, uuid) to authenticated;

create policy blocked_no_requests on public.vg_friend_requests as restrictive for insert to authenticated
  with check (not private.vg_blocked_between(requester_id, addressee_id));
create policy blocked_no_messages on public.vg_friend_messages as restrictive for insert to authenticated
  with check (not private.vg_blocked_between(sender_id, receiver_id));
create policy blocked_no_calls on public.vg_call_sessions as restrictive for insert to authenticated
  with check (not private.vg_blocked_between(caller_id, callee_id));
create policy blocked_no_squad_joins on public.vg_lfg_join_requests as restrictive for insert to authenticated
  with check (not exists (select 1 from public.vg_lfg_rooms m where m.id = room_id and private.vg_blocked_between(requester_id, m.owner_id)));

-- Only a pending request can be answered, so a removed friendship cannot be switched back on.
create policy only_pending_can_be_answered on public.vg_friend_requests as restrictive for update to authenticated
  using (status = 'pending') with check (status in ('accepted','declined'));

-- Cancel a sent request, or remove a friend.
create function public.vg_end_friendship(other_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Not authorized'; end if;
  update public.vg_friend_requests set status = 'cancelled'
   where (status = 'accepted' and ((requester_id = me and addressee_id = other_user) or (requester_id = other_user and addressee_id = me)))
      or (status = 'pending' and requester_id = me and addressee_id = other_user);
end $$;

create function public.vg_block_user(other_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or me = other_user then raise exception 'Not allowed'; end if;
  insert into public.vg_blocks (blocker_id, blocked_id) values (me, other_user) on conflict do nothing;
  update public.vg_friend_requests set status = 'cancelled'
   where status in ('pending','accepted')
     and ((requester_id = me and addressee_id = other_user) or (requester_id = other_user and addressee_id = me));
  update public.vg_call_sessions set status = 'ended', ended_at = now()
   where status in ('ringing','accepted')
     and ((caller_id = me and callee_id = other_user) or (caller_id = other_user and callee_id = me));
end $$;

create table public.vg_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state text not null default 'online' check (state in ('online','idle','ingame','offline')),
  hidden boolean not null default false,
  last_seen timestamptz not null default now()
);
alter table public.vg_presence enable row level security;
revoke all on public.vg_presence from anon, authenticated;
grant select, insert, update on public.vg_presence to authenticated;
create policy presence_select on public.vg_presence for select to authenticated using (
  user_id = (select auth.uid()) or (not hidden and exists (
    select 1 from public.vg_friend_requests f where f.status = 'accepted'
      and ((f.requester_id = (select auth.uid()) and f.addressee_id = vg_presence.user_id)
        or (f.addressee_id = (select auth.uid()) and f.requester_id = vg_presence.user_id)))));
create policy presence_insert_own on public.vg_presence for insert to authenticated with check (user_id = (select auth.uid()));
create policy presence_update_own on public.vg_presence for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The server sets the time, so "last active" does not depend on a device clock.
create function public.vg_presence_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.last_seen := now(); return new; end $$;
create trigger vg_presence_time before insert or update on public.vg_presence
  for each row execute function public.vg_presence_touch();

create function public.vg_presence_for_friends() returns table(user_id uuid, state text, seconds_ago integer)
language sql stable security invoker set search_path = '' as $$
  select p.user_id, p.state, extract(epoch from now() - p.last_seen)::integer
  from public.vg_presence p where p.user_id <> (select auth.uid());
$$;

create function public.vg_mutual_friend_count(other_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  with f as (
    select requester_id a, addressee_id b from public.vg_friend_requests where status = 'accepted'
    union all
    select addressee_id, requester_id from public.vg_friend_requests where status = 'accepted')
  select count(*)::integer from f mine join f theirs on mine.b = theirs.b
  where mine.a = auth.uid() and theirs.a = other_user and other_user <> auth.uid()
    and not exists (select 1 from public.vg_blocks k where (k.blocker_id = other_user and k.blocked_id = auth.uid()));
$$;

revoke all on function public.vg_end_friendship(uuid), public.vg_block_user(uuid), public.vg_presence_for_friends(), public.vg_mutual_friend_count(uuid) from public, anon;
grant execute on function public.vg_end_friendship(uuid), public.vg_block_user(uuid), public.vg_presence_for_friends(), public.vg_mutual_friend_count(uuid) to authenticated;
