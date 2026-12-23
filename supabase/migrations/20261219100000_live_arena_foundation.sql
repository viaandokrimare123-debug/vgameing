-- V-GAMEING LIVE ARENA 1.0 — foundation (ADDITIVE ONLY)
--
-- Creates new objects only. It does not alter, drop, truncate or rewrite any existing table,
-- user, wallet, transaction, purchase, skin or rating. Re-running is safe (IF NOT EXISTS / OR REPLACE).
-- Coins are only ever moved through the existing public.vg_apply_coin_delta (idempotent by action_key).
--
-- Trust model
--   * Browsers can NOT write any arena table. All writes go through SECURITY DEFINER RPCs.
--   * Browsers can never report a score. The vg-arena Edge Function replays the submitted INPUT LOG
--     in the shared deterministic simulation and passes the result to the service-only RPCs below.
--   * Obstacle seeds are derived from a per-match server secret and released one chunk at a time.
begin;

create schema if not exists private;

-- ------------------------------------------------------------------ tables

create table if not exists public.arena_ratings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rating integer not null default 1000 check (rating between 0 and 5000),
  xp integer not null default 0 check (xp >= 0),
  matches integer not null default 0 check (matches >= 0),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  draws integer not null default 0 check (draws >= 0),
  win_streak integer not null default 0 check (win_streak >= 0),
  best_win_streak integer not null default 0 check (best_win_streak >= 0),
  best_survival_ticks integer not null default 0 check (best_survival_ticks >= 0),
  total_orbs integer not null default 0 check (total_orbs >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.arena_matches (
  id uuid primary key default gen_random_uuid(),
  mode text not null default 'survival_duel' check (mode in ('survival_duel')),
  kind text not null check (kind in ('ranked','friend','private')),
  status text not null default 'waiting' check (status in ('waiting','countdown','finished','cancelled')),
  room_code text unique check (room_code is null or room_code ~ '^[A-Z0-9]{6}$'),
  created_by uuid not null references auth.users(id) on delete cascade,
  invited_user_id uuid references auth.users(id) on delete cascade,
  player_count smallint not null default 1 check (player_count between 1 and 2),
  ready_count smallint not null default 0 check (ready_count between 0 and 2),
  rated boolean not null default false,
  sim_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  start_at timestamptz,
  deadline_at timestamptz,
  finished_at timestamptz,
  winner_id uuid references auth.users(id) on delete set null,
  outcome text check (outcome is null or outcome in ('win','draw','forfeit','abandoned'))
);
create index if not exists arena_matches_status_idx on public.arena_matches(status, expires_at);
create index if not exists arena_matches_creator_idx on public.arena_matches(created_by, created_at desc);
create index if not exists arena_matches_invited_idx on public.arena_matches(invited_user_id) where invited_user_id is not null;

create table if not exists public.arena_match_players (
  match_id uuid not null references public.arena_matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null check (slot in (1,2)),
  ready boolean not null default false,
  joined_at timestamptz not null default now(),
  submitted_at timestamptz,
  survived_ticks integer check (survived_ticks is null or survived_ticks between 0 and 2700),
  orbs integer check (orbs is null or orbs between 0 and 60),
  death_tick integer check (death_tick is null or death_tick between 0 and 2700),
  flags text[] not null default '{}',
  result text check (result is null or result in ('win','loss','draw')),
  rating_before integer,
  rating_after integer,
  xp_gained integer not null default 0,
  coins_awarded integer not null default 0,
  primary key (match_id, user_id),
  unique (match_id, slot)
);
create index if not exists arena_match_players_user_idx on public.arena_match_players(user_id, joined_at desc);

create table if not exists public.arena_match_secrets (
  match_id uuid primary key references public.arena_matches(id) on delete cascade,
  secret text not null
);

create table if not exists public.arena_match_inputs (
  match_id uuid not null references public.arena_matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  inputs jsonb not null,
  received_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

create table if not exists public.arena_queue (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rating integer not null,
  joined_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 seconds')
);
create index if not exists arena_queue_rating_idx on public.arena_queue(rating);

create table if not exists public.arena_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists arena_blocks_blocked_idx on public.arena_blocks(blocked_id);

create table if not exists public.arena_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_id uuid not null references auth.users(id) on delete cascade,
  match_id uuid not null references public.arena_matches(id) on delete cascade,
  reason text not null check (reason in ('cheating','harassment','inappropriate_name','abuse_of_system','other')),
  details text check (details is null or char_length(details) <= 500),
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, match_id, reported_id),
  check (reporter_id <> reported_id)
);
create index if not exists arena_reports_open_idx on public.arena_reports(status, created_at);

create table if not exists public.arena_reward_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  rewarded_matches integer not null default 0,
  coins integer not null default 0,
  primary key (user_id, day)
);

create table if not exists public.arena_pair_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  opponent_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  matches integer not null default 0,
  rewarded integer not null default 0,
  primary key (user_id, opponent_id, day)
);

create table if not exists public.arena_action_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  at timestamptz not null default now()
);
create index if not exists arena_action_log_idx on public.arena_action_log(user_id, action, at desc);

-- ------------------------------------------------------------------ RLS and privileges

alter table public.arena_ratings enable row level security;
alter table public.arena_matches enable row level security;
alter table public.arena_match_players enable row level security;
alter table public.arena_match_secrets enable row level security;
alter table public.arena_match_inputs enable row level security;
alter table public.arena_queue enable row level security;
alter table public.arena_blocks enable row level security;
alter table public.arena_reports enable row level security;
alter table public.arena_reward_daily enable row level security;
alter table public.arena_pair_daily enable row level security;
alter table public.arena_action_log enable row level security;

revoke all on table
  public.arena_ratings, public.arena_matches, public.arena_match_players, public.arena_match_secrets,
  public.arena_match_inputs, public.arena_queue, public.arena_blocks, public.arena_reports,
  public.arena_reward_daily, public.arena_pair_daily, public.arena_action_log
  from public, anon, authenticated;

-- Read-only access for Realtime and convenience. No client INSERT/UPDATE/DELETE anywhere.
drop policy if exists arena_players_select_own on public.arena_match_players;
create policy arena_players_select_own on public.arena_match_players
  for select to authenticated using (user_id = (select auth.uid()));
grant select (match_id, user_id, slot, ready, joined_at, submitted_at, survived_ticks, orbs,
              death_tick, result, rating_before, rating_after, xp_gained, coins_awarded)
  on public.arena_match_players to authenticated;   -- `flags` (anti-cheat) is intentionally excluded

drop policy if exists arena_matches_select_participant on public.arena_matches;
create policy arena_matches_select_participant on public.arena_matches
  for select to authenticated using (
    created_by = (select auth.uid())
    or invited_user_id = (select auth.uid())
    or exists (select 1 from public.arena_match_players p
               where p.match_id = arena_matches.id and p.user_id = (select auth.uid()))
  );
grant select (id, mode, kind, status, room_code, created_by, invited_user_id, player_count, ready_count,
              rated, sim_version, created_at, updated_at, expires_at, start_at, deadline_at, finished_at,
              winner_id, outcome)
  on public.arena_matches to authenticated;

drop policy if exists arena_ratings_select_own on public.arena_ratings;
create policy arena_ratings_select_own on public.arena_ratings
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.arena_ratings to authenticated;

drop policy if exists arena_blocks_select_own on public.arena_blocks;
create policy arena_blocks_select_own on public.arena_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
grant select on public.arena_blocks to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'arena_matches') then
    alter publication supabase_realtime add table public.arena_matches;
  end if;
end $$;

-- ------------------------------------------------------------------ private helpers

create or replace function private.arena_uid()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'Sign in to play in the Arena' using errcode = '28000'; end if;
  if exists (select 1 from public.vg_bans where user_id = v) then
    raise exception 'Your account is suspended from the Arena' using errcode = '42501';
  end if;
  if not exists (select 1 from public.vg_profiles where user_id = v) then
    raise exception 'Create your Hub Gamer Tag first';
  end if;
  return v;
end $$;

create or replace function private.arena_division(p_rating integer)
returns text language sql immutable set search_path = '' as $$
  select case when p_rating < 1100 then 'Bronze' when p_rating < 1250 then 'Silver'
              when p_rating < 1400 then 'Gold'   when p_rating < 1600 then 'Platinum'
              when p_rating < 1800 then 'Diamond' else 'Neon' end;
$$;

create or replace function private.arena_level(p_xp integer)
returns integer language sql immutable set search_path = '' as $$
  select 1 + floor(sqrt(greatest(p_xp, 0) / 40.0))::integer;
$$;

create or replace function private.arena_blocked(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.arena_blocks
                 where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a));
$$;

create or replace function private.arena_rate_limit(p_user uuid, p_action text, p_max integer, p_window interval)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.arena_action_log
      where user_id = p_user and action = p_action and at > now() - p_window) >= p_max then
    raise exception 'Too many requests. Please slow down and try again shortly.' using errcode = '54000';
  end if;
  insert into public.arena_action_log(user_id, action) values (p_user, p_action);
end $$;

create or replace function private.arena_chunk_seed(p_match uuid, p_index integer, p_which text)
returns bigint language plpgsql stable security definer set search_path = '' as $$
declare v_secret text; v_hash bytea;
begin
  select secret into v_secret from public.arena_match_secrets where match_id = p_match;
  if v_secret is null then raise exception 'Match secret missing'; end if;
  v_hash := extensions.hmac(convert_to(p_which || ':' || p_index::text, 'UTF8'), convert_to(v_secret, 'UTF8'), 'sha256');
  return ('x' || encode(substring(v_hash from 1 for 4), 'hex'))::bit(32)::bigint;   -- uint32
end $$;

create or replace function private.arena_expire_stale()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.arena_queue where expires_at < now();
  update public.arena_matches set status = 'cancelled', outcome = 'abandoned', updated_at = now()
   where status = 'waiting' and expires_at < now();
  delete from public.arena_action_log where at < now() - interval '2 days';
end $$;

create or replace function private.arena_create_match(p_kind text, p_p1 uuid, p_p2 uuid, p_start boolean, p_invited uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_code text;
begin
  if p_kind = 'private' and p_p2 is null then
    loop
      v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',
                   (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1), '')
                 from generate_series(1, 6));
      exit when not exists (select 1 from public.arena_matches where room_code = v_code);
    end loop;
  end if;
  insert into public.arena_matches(kind, status, created_by, invited_user_id, room_code, player_count, ready_count,
                                   rated, start_at, deadline_at, expires_at)
  values (p_kind,
          case when p_start then 'countdown' else 'waiting' end,
          p_p1, p_invited, v_code,
          case when p_p2 is null then 1 else 2 end,
          case when p_start then 2 else 0 end,
          p_kind = 'ranked',
          case when p_start then now() + interval '8 seconds' end,
          case when p_start then now() + interval '8 seconds' + interval '110 seconds' end,
          case when p_kind = 'private' then now() + interval '15 minutes' else now() + interval '10 minutes' end)
  returning id into v_id;
  insert into public.arena_match_players(match_id, user_id, slot, ready) values (v_id, p_p1, 1, p_start);
  if p_p2 is not null then
    insert into public.arena_match_players(match_id, user_id, slot, ready) values (v_id, p_p2, 2, p_start);
  end if;
  insert into public.arena_match_secrets(match_id, secret)
  values (v_id, encode(extensions.gen_random_bytes(32), 'hex'));
  return v_id;
end $$;

create or replace function private.arena_match_json(p_match uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m public.arena_matches%rowtype; v_players jsonb;
begin
  select * into m from public.arena_matches where id = p_match;
  if not found then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'user_id', p.user_id, 'slot', p.slot, 'ready', p.ready,
           'gamer_tag', pr.gamer_tag,
           'rating', coalesce(r.rating, 1000), 'division', private.arena_division(coalesce(r.rating, 1000)),
           'submitted', p.submitted_at is not null,
           'result', case when m.status = 'finished' then p.result end,
           'survived_ticks', case when m.status = 'finished' then p.survived_ticks end,
           'orbs', case when m.status = 'finished' then p.orbs end,
           'rating_before', case when m.status = 'finished' then p.rating_before end,
           'rating_after', case when m.status = 'finished' then p.rating_after end,
           'xp_gained', case when m.status = 'finished' then p.xp_gained end,
           'coins_awarded', case when m.status = 'finished' then p.coins_awarded end
         ) order by p.slot), '[]'::jsonb)
    into v_players
    from public.arena_match_players p
    left join public.vg_profiles pr on pr.user_id = p.user_id
    left join public.arena_ratings r on r.user_id = p.user_id
   where p.match_id = p_match;
  return jsonb_build_object(
    'id', m.id, 'kind', m.kind, 'status', m.status, 'room_code', m.room_code, 'rated', m.rated,
    'created_by', m.created_by, 'invited_user_id', m.invited_user_id,
    'player_count', m.player_count, 'ready_count', m.ready_count,
    'start_at', m.start_at, 'deadline_at', m.deadline_at, 'expires_at', m.expires_at,
    'finished_at', m.finished_at, 'winner_id', m.winner_id, 'outcome', m.outcome,
    'server_now', now(),
    'sim', jsonb_build_object('version', m.sim_version, 'tick_rate', 30, 'max_ticks', 2700,
                              'chunk_ticks', 60, 'lookahead_ticks', 30, 'chunks', 45),
    'players', v_players);
end $$;

-- ------------------------------------------------------------------ matchmaking

create or replace function public.arena_queue_join()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); v_rating integer; v_opp uuid; v_match uuid;
begin
  perform pg_advisory_xact_lock(hashtext('arena_queue'));
  perform private.arena_expire_stale();
  perform private.arena_rate_limit(v_me, 'queue_join', 40, interval '1 hour');

  select m.id into v_match from public.arena_matches m
    join public.arena_match_players p on p.match_id = m.id and p.user_id = v_me
   where m.status = 'countdown' and m.deadline_at > now() and p.submitted_at is null
   order by m.created_at desc limit 1;
  if v_match is not null then
    return jsonb_build_object('status', 'matched', 'match_id', v_match);
  end if;

  insert into public.arena_ratings(user_id) values (v_me) on conflict do nothing;
  select rating into v_rating from public.arena_ratings where user_id = v_me;

  select q.user_id into v_opp from public.arena_queue q
   where q.user_id <> v_me
     and not private.arena_blocked(v_me, q.user_id)
     and abs(q.rating - v_rating) <= 100 + 25 * least(20, floor(extract(epoch from (now() - q.joined_at)) / 5)::integer)
   order by q.joined_at limit 1 for update skip locked;

  if v_opp is not null then
    delete from public.arena_queue where user_id in (v_me, v_opp);
    v_match := private.arena_create_match('ranked', v_opp, v_me, true);
    return jsonb_build_object('status', 'matched', 'match_id', v_match);
  end if;

  insert into public.arena_queue(user_id, rating) values (v_me, v_rating)
  on conflict (user_id) do update set rating = excluded.rating, joined_at = now(), expires_at = now() + interval '90 seconds';
  return jsonb_build_object('status', 'queued', 'rating', v_rating);
end $$;

create or replace function public.arena_queue_status()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); v_match uuid; v_q public.arena_queue%rowtype;
begin
  select m.id into v_match from public.arena_matches m
    join public.arena_match_players p on p.match_id = m.id and p.user_id = v_me
   where m.status = 'countdown' and m.deadline_at > now() and p.submitted_at is null
   order by m.created_at desc limit 1;
  if v_match is not null then return jsonb_build_object('status', 'matched', 'match_id', v_match); end if;
  select * into v_q from public.arena_queue where user_id = v_me and expires_at > now();
  if found then
    return jsonb_build_object('status', 'queued', 'waited_seconds', floor(extract(epoch from (now() - v_q.joined_at)))::integer);
  end if;
  return jsonb_build_object('status', 'idle');
end $$;

create or replace function public.arena_queue_leave()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  delete from public.arena_queue where user_id = v_me;
  return jsonb_build_object('status', 'idle');
end $$;

-- ------------------------------------------------------------------ private rooms and friend challenges

create or replace function public.arena_create_room()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); v_match uuid;
begin
  perform private.arena_expire_stale();
  perform private.arena_rate_limit(v_me, 'create_match', 30, interval '1 hour');
  update public.arena_matches set status = 'cancelled', outcome = 'abandoned', updated_at = now()
   where created_by = v_me and status = 'waiting';
  v_match := private.arena_create_match('private', v_me, null, false);
  return private.arena_match_json(v_match);
end $$;

create or replace function public.arena_join_room(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); v_code text := upper(btrim(coalesce(p_code, ''))); m public.arena_matches%rowtype;
begin
  perform private.arena_rate_limit(v_me, 'join_room', 20, interval '10 minutes');
  if v_code !~ '^[A-Z0-9]{6}$' then raise exception 'Enter the 6-character room code'; end if;
  select * into m from public.arena_matches
   where room_code = v_code and kind = 'private' and status = 'waiting' and expires_at > now() for update;
  if not found then raise exception 'Room not found or expired'; end if;
  if m.created_by = v_me then raise exception 'You created this room'; end if;
  if m.player_count >= 2 then raise exception 'Room is full'; end if;
  if private.arena_blocked(v_me, m.created_by) then raise exception 'You cannot join this room'; end if;
  insert into public.arena_match_players(match_id, user_id, slot) values (m.id, v_me, 2);
  update public.arena_matches set player_count = 2, updated_at = now() where id = m.id;
  return private.arena_match_json(m.id);
end $$;

create or replace function public.arena_challenge_friend(p_gamer_tag text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); v_friend uuid; v_match uuid;
begin
  perform private.arena_rate_limit(v_me, 'create_match', 30, interval '1 hour');
  select p.user_id into v_friend from public.vg_profiles p
   where lower(p.gamer_tag) = lower(btrim(coalesce(p_gamer_tag, ''))) and p.user_id <> v_me
     and exists (select 1 from public.vg_friend_requests fr
                 where fr.status = 'accepted'
                   and ((fr.requester_id = v_me and fr.addressee_id = p.user_id)
                     or (fr.addressee_id = v_me and fr.requester_id = p.user_id)))
   limit 1;
  if v_friend is null then raise exception 'That player is not an accepted friend'; end if;
  if private.arena_blocked(v_me, v_friend) then raise exception 'You cannot challenge this player'; end if;
  if (select count(*) from public.arena_matches where created_by = v_me and kind = 'friend'
        and status = 'waiting' and expires_at > now()) >= 5 then
    raise exception 'You already have 5 open challenges';
  end if;
  v_match := private.arena_create_match('friend', v_me, null, false, v_friend);
  return private.arena_match_json(v_match);
end $$;

create or replace function public.arena_my_invites()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('match_id', m.id, 'from_user', m.created_by, 'from_tag', pr.gamer_tag,
                                        'expires_at', m.expires_at) order by m.created_at desc)
      from public.arena_matches m
      left join public.vg_profiles pr on pr.user_id = m.created_by
     where m.invited_user_id = v_me and m.kind = 'friend' and m.status = 'waiting' and m.expires_at > now()
       and m.player_count = 1 and not private.arena_blocked(v_me, m.created_by)), '[]'::jsonb);
end $$;

create or replace function public.arena_accept_invite(p_match uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); m public.arena_matches%rowtype;
begin
  select * into m from public.arena_matches where id = p_match for update;
  if not found or m.kind <> 'friend' or m.invited_user_id is distinct from v_me
     or m.status <> 'waiting' or m.expires_at <= now() or m.player_count >= 2 then
    raise exception 'Invite is expired, already used, or not addressed to you';
  end if;
  if private.arena_blocked(v_me, m.created_by) then raise exception 'You cannot join this match'; end if;
  insert into public.arena_match_players(match_id, user_id, slot) values (m.id, v_me, 2);
  update public.arena_matches set player_count = 2, updated_at = now() where id = m.id;
  return private.arena_match_json(m.id);
end $$;

create or replace function public.arena_decline_invite(p_match uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); v_n integer;
begin
  update public.arena_matches set status = 'cancelled', outcome = 'abandoned', updated_at = now()
   where id = p_match and invited_user_id = v_me and status = 'waiting' and player_count = 1;
  get diagnostics v_n = row_count;
  return jsonb_build_object('declined', v_n > 0);
end $$;

create or replace function public.arena_set_ready(p_match uuid, p_ready boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); m public.arena_matches%rowtype; v_ready integer;
begin
  select * into m from public.arena_matches where id = p_match for update;
  if not found or not exists (select 1 from public.arena_match_players where match_id = p_match and user_id = v_me) then
    raise exception 'Match not found';
  end if;
  if m.status <> 'waiting' then raise exception 'This match is no longer waiting for players'; end if;
  if m.expires_at <= now() then raise exception 'This match has expired'; end if;
  if m.player_count < 2 then raise exception 'Waiting for your opponent to join'; end if;
  update public.arena_match_players set ready = coalesce(p_ready, true) where match_id = p_match and user_id = v_me;
  select count(*) into v_ready from public.arena_match_players where match_id = p_match and ready;
  if v_ready = 2 then
    update public.arena_matches set status = 'countdown', ready_count = 2, rated = false,
           start_at = now() + interval '6 seconds',
           deadline_at = now() + interval '6 seconds' + interval '110 seconds', updated_at = now()
     where id = p_match;
  else
    update public.arena_matches set ready_count = v_ready, updated_at = now() where id = p_match;
  end if;
  return private.arena_match_json(p_match);
end $$;

create or replace function public.arena_leave_match(p_match uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); m public.arena_matches%rowtype;
begin
  select * into m from public.arena_matches where id = p_match for update;
  if not found or not exists (select 1 from public.arena_match_players where match_id = p_match and user_id = v_me) then
    return jsonb_build_object('left', false);
  end if;
  if m.status <> 'waiting' then return jsonb_build_object('left', false, 'reason', 'match already started'); end if;
  if m.created_by = v_me then
    update public.arena_matches set status = 'cancelled', outcome = 'abandoned', updated_at = now() where id = p_match;
  else
    delete from public.arena_match_players where match_id = p_match and user_id = v_me;
    update public.arena_match_players set ready = false where match_id = p_match;
    update public.arena_matches set player_count = 1, ready_count = 0, updated_at = now() where id = p_match;
  end if;
  return jsonb_build_object('left', true);
end $$;

create or replace function public.arena_get_match(p_match uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  if not exists (select 1 from public.arena_match_players where match_id = p_match and user_id = v_me)
     and not exists (select 1 from public.arena_matches
                     where id = p_match and invited_user_id = v_me and status = 'waiting') then
    raise exception 'Match not found';
  end if;
  return private.arena_match_json(p_match);
end $$;

-- Obstacle seeds are released one 2-second chunk at a time, 1 second before they begin.
create or replace function public.arena_get_chunks(p_match uuid, p_from integer, p_count integer default 3)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); m public.arena_matches%rowtype; i integer; v_out jsonb := '[]'::jsonb; v_release timestamptz;
begin
  if not exists (select 1 from public.arena_match_players where match_id = p_match and user_id = v_me) then
    raise exception 'Match not found';
  end if;
  select * into m from public.arena_matches where id = p_match;
  if m.status <> 'countdown' or now() > m.deadline_at then return jsonb_build_object('chunks', v_out, 'server_now', now()); end if;
  if p_from is null or p_from < 0 or p_from > 44 then raise exception 'Bad chunk index'; end if;
  for i in p_from .. least(44, p_from + least(greatest(coalesce(p_count, 1), 1), 5) - 1) loop
    v_release := m.start_at + ((i * 60 - 30)::numeric * 1000 / 30) * interval '1 millisecond';
    exit when now() < v_release;
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'index', i, 'obstacle_seed', private.arena_chunk_seed(p_match, i, 'o'),
      'orb_seed', private.arena_chunk_seed(p_match, i, 'b')));
  end loop;
  return jsonb_build_object('chunks', v_out, 'server_now', now());
end $$;

-- ------------------------------------------------------------------ stats, history, leaderboard

create or replace function public.arena_my_stats()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid(); r public.arena_ratings%rowtype; d public.arena_reward_daily%rowtype;
begin
  insert into public.arena_ratings(user_id) values (v_me) on conflict do nothing;
  select * into r from public.arena_ratings where user_id = v_me;
  select * into d from public.arena_reward_daily where user_id = v_me and day = (now() at time zone 'utc')::date;
  return jsonb_build_object(
    'rating', r.rating, 'division', private.arena_division(r.rating), 'xp', r.xp, 'level', private.arena_level(r.xp),
    'xp_for_next_level', 40 * private.arena_level(r.xp) * private.arena_level(r.xp),
    'matches', r.matches, 'wins', r.wins, 'losses', r.losses, 'draws', r.draws,
    'win_rate', case when r.matches > 0 then round(100.0 * r.wins / r.matches) else 0 end,
    'win_streak', r.win_streak, 'best_win_streak', r.best_win_streak,
    'best_survival_seconds', round(r.best_survival_ticks / 30.0, 1), 'total_orbs', r.total_orbs,
    'rewarded_matches_today', coalesce(d.rewarded_matches, 0), 'daily_reward_cap', 20,
    'coins_today', coalesce(d.coins, 0));
end $$;

create or replace function public.arena_history(p_limit integer default 20, p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  return coalesce((
    select jsonb_agg(row_to_json(h)::jsonb order by h.finished_at desc) from (
      select m.id as match_id, m.kind, m.finished_at, m.outcome, me.result,
             me.survived_ticks, me.orbs, me.rating_before, me.rating_after, me.xp_gained, me.coins_awarded,
             op.user_id as opponent_id, pr.gamer_tag as opponent_tag, op.survived_ticks as opponent_survived_ticks,
             op.orbs as opponent_orbs
        from public.arena_match_players me
        join public.arena_matches m on m.id = me.match_id and m.status = 'finished'
        left join public.arena_match_players op on op.match_id = m.id and op.user_id <> me.user_id
        left join public.vg_profiles pr on pr.user_id = op.user_id
       where me.user_id = v_me and (p_before is null or m.finished_at < p_before)
       order by m.finished_at desc limit least(greatest(coalesce(p_limit, 20), 1), 50)) h), '[]'::jsonb);
end $$;

create or replace function public.arena_leaderboard(p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'rank', t.rn, 'user_id', t.user_id, 'gamer_tag', t.gamer_tag, 'rating', t.rating,
             'division', private.arena_division(t.rating), 'wins', t.wins, 'matches', t.matches,
             'best_win_streak', t.best_win_streak, 'is_me', t.user_id = v_me) order by t.rn)
      from (select row_number() over (order by r.rating desc, r.wins desc, r.updated_at) as rn,
                   r.user_id, pr.gamer_tag, r.rating, r.wins, r.matches, r.best_win_streak
              from public.arena_ratings r
              join public.vg_profiles pr on pr.user_id = r.user_id
              left join public.vg_bans b on b.user_id = r.user_id
             where r.matches >= 3 and b.user_id is null
             order by r.rating desc, r.wins desc, r.updated_at
             limit least(greatest(coalesce(p_limit, 20), 1), 100)) t), '[]'::jsonb);
end $$;

-- ------------------------------------------------------------------ safety: block and report

create or replace function public.arena_block_user(p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  if p_user is null or p_user = v_me then raise exception 'Invalid player'; end if;
  if (select count(*) from public.arena_blocks where blocker_id = v_me) >= 200 then raise exception 'Block list is full'; end if;
  insert into public.arena_blocks(blocker_id, blocked_id) values (v_me, p_user) on conflict do nothing;
  delete from public.arena_queue where user_id = v_me;
  update public.arena_matches set status = 'cancelled', outcome = 'abandoned', updated_at = now()
   where status = 'waiting'
     and ((created_by = v_me and (invited_user_id = p_user or exists (select 1 from public.arena_match_players x where x.match_id = arena_matches.id and x.user_id = p_user)))
       or (created_by = p_user and (invited_user_id = v_me or exists (select 1 from public.arena_match_players x where x.match_id = arena_matches.id and x.user_id = v_me))));
  return jsonb_build_object('blocked', true);
end $$;

create or replace function public.arena_unblock_user(p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  delete from public.arena_blocks where blocker_id = v_me and blocked_id = p_user;
  return jsonb_build_object('blocked', false);
end $$;

create or replace function public.arena_my_blocks()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', b.blocked_id, 'gamer_tag', pr.gamer_tag, 'created_at', b.created_at)
                                    order by b.created_at desc)
                     from public.arena_blocks b left join public.vg_profiles pr on pr.user_id = b.blocked_id
                    where b.blocker_id = v_me), '[]'::jsonb);
end $$;

create or replace function public.arena_report_player(p_match uuid, p_reported uuid, p_reason text, p_details text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.arena_uid();
begin
  if p_reported is null or p_reported = v_me then raise exception 'Invalid player'; end if;
  if not exists (select 1 from public.arena_match_players where match_id = p_match and user_id = v_me)
     or not exists (select 1 from public.arena_match_players where match_id = p_match and user_id = p_reported) then
    raise exception 'You can only report a player you played against';
  end if;
  if p_reason is null or p_reason not in ('cheating','harassment','inappropriate_name','abuse_of_system','other') then
    raise exception 'Choose a valid report reason';
  end if;
  perform private.arena_rate_limit(v_me, 'report', 10, interval '1 day');
  insert into public.arena_reports(reporter_id, reported_id, match_id, reason, details)
  values (v_me, p_reported, p_match, p_reason, nullif(left(btrim(coalesce(p_details, '')), 500), ''))
  on conflict (reporter_id, match_id, reported_id) do nothing;
  return jsonb_build_object('reported', true);
end $$;

-- ------------------------------------------------------------------ SERVER-ONLY: submissions and settlement

create or replace function private.arena_require_service()
returns void language plpgsql stable set search_path = '' as $$
declare v_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if v_role = '' then
    v_role := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
  end if;
  if v_role <> 'service_role' then raise exception 'service role required' using errcode = '42501'; end if;
end $$;

create or replace function public.arena_chunk_seeds_internal(p_match uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_out jsonb := '[]'::jsonb; i integer;
begin
  perform private.arena_require_service();
  for i in 0 .. 44 loop
    v_out := v_out || jsonb_build_array(jsonb_build_array(private.arena_chunk_seed(p_match, i, 'o'), private.arena_chunk_seed(p_match, i, 'b')));
  end loop;
  return v_out;
end $$;

-- Stores ONE replay-verified result per player per match. A second call for the same player fails.
create or replace function public.arena_store_submission(
  p_match uuid, p_user uuid, p_survived_ticks integer, p_orbs integer, p_death_tick integer,
  p_flags text[], p_inputs jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.arena_matches%rowtype; p public.arena_match_players%rowtype;
begin
  perform private.arena_require_service();
  select * into m from public.arena_matches where id = p_match for update;
  if not found then raise exception 'Match not found'; end if;
  if m.status <> 'countdown' then raise exception 'Match is not accepting results'; end if;
  select * into p from public.arena_match_players where match_id = p_match and user_id = p_user for update;
  if not found then raise exception 'Not a participant'; end if;
  if p.submitted_at is not null then raise exception 'Result already submitted'; end if;
  if now() > m.deadline_at then raise exception 'Submission window closed'; end if;
  if p_survived_ticks is null or p_survived_ticks < 0 or p_survived_ticks > 2700
     or p_orbs is null or p_orbs < 0 or p_orbs > 60
     or (p_death_tick is not null and p_death_tick <> p_survived_ticks) then
    raise exception 'Invalid result';
  end if;
  -- A run that lasted N ticks cannot have been submitted before N ticks of real time have passed.
  if now() < m.start_at + (p_survived_ticks::numeric * 1000 / 30) * interval '1 millisecond' - interval '3 seconds' then
    raise exception 'Result submitted too early';
  end if;
  if octet_length(p_inputs::text) > 40000 then raise exception 'Input log too large'; end if;
  insert into public.arena_match_inputs(match_id, user_id, inputs) values (p_match, p_user, p_inputs);
  update public.arena_match_players
     set submitted_at = now(), survived_ticks = p_survived_ticks, orbs = p_orbs, death_tick = p_death_tick,
         flags = coalesce(p_flags, '{}')
   where match_id = p_match and user_id = p_user;
  return jsonb_build_object('stored', true,
    'both_submitted', (select count(*) from public.arena_match_players where match_id = p_match and submitted_at is not null) = 2);
end $$;

create or replace function private.arena_try_reward(p_user uuid, p_opp uuid, p_match uuid, p_amount integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'utc')::date; v_done integer; v_pair integer;
begin
  if p_amount <= 0 then return 0; end if;
  select coalesce(max(rewarded_matches), 0) into v_done from public.arena_reward_daily where user_id = p_user and day = v_day;
  if v_done >= 20 then return 0; end if;
  select coalesce(max(rewarded), 0) into v_pair from public.arena_pair_daily where user_id = p_user and opponent_id = p_opp and day = v_day;
  if v_pair >= 3 then return 0; end if;
  perform public.vg_apply_coin_delta(p_user, p_amount, 'arena_match', 'arena:' || p_match::text || ':' || p_user::text,
                                     jsonb_build_object('match_id', p_match, 'mode', 'survival_duel'));
  insert into public.arena_reward_daily(user_id, day, rewarded_matches, coins) values (p_user, v_day, 1, p_amount)
  on conflict (user_id, day) do update set rewarded_matches = public.arena_reward_daily.rewarded_matches + 1,
                                           coins = public.arena_reward_daily.coins + p_amount;
  insert into public.arena_pair_daily(user_id, opponent_id, day, matches, rewarded) values (p_user, p_opp, v_day, 0, 1)
  on conflict (user_id, opponent_id, day) do update set rewarded = public.arena_pair_daily.rewarded + 1;
  return p_amount;
end $$;

-- Idempotent: the first call settles, any later call returns the stored outcome.
create or replace function public.arena_settle_match(p_match uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  m public.arena_matches%rowtype; a public.arena_match_players%rowtype; b public.arena_match_players%rowtype;
  v_a_sub boolean; v_b_sub boolean; v_winner uuid; v_outcome text; v_ra public.arena_ratings%rowtype; v_rb public.arena_ratings%rowtype;
  v_day date := (now() at time zone 'utc')::date; v_pair integer; v_rated boolean;
  v_sa numeric; v_ea numeric; v_ka integer; v_kb integer; v_da integer := 0; v_db integer := 0;
  v_xa integer := 0; v_xb integer := 0; v_ca integer := 0; v_cb integer := 0; v_res_a text; v_res_b text;
  v_flag_a boolean; v_flag_b boolean; v_amt_a integer; v_amt_b integer;
begin
  perform private.arena_require_service();
  select * into m from public.arena_matches where id = p_match for update;
  if not found then raise exception 'Match not found'; end if;
  if m.status = 'finished' then return private.arena_match_json(p_match) || jsonb_build_object('already_settled', true); end if;
  if m.status <> 'countdown' then raise exception 'Match cannot be settled in status %', m.status; end if;
  select * into a from public.arena_match_players where match_id = p_match and slot = 1 for update;
  select * into b from public.arena_match_players where match_id = p_match and slot = 2 for update;
  v_a_sub := a.submitted_at is not null; v_b_sub := b.submitted_at is not null;
  if not (v_a_sub and v_b_sub) and now() <= m.deadline_at then raise exception 'Opponent is still playing'; end if;

  if v_a_sub and v_b_sub then
    if a.survived_ticks <> b.survived_ticks then v_winner := case when a.survived_ticks > b.survived_ticks then a.user_id else b.user_id end;
    elsif a.orbs <> b.orbs then v_winner := case when a.orbs > b.orbs then a.user_id else b.user_id end;
    end if;
    v_outcome := case when v_winner is null then 'draw' else 'win' end;
  elsif v_a_sub then v_winner := a.user_id; v_outcome := 'forfeit';
  elsif v_b_sub then v_winner := b.user_id; v_outcome := 'forfeit';
  else v_outcome := 'abandoned';
  end if;
  v_res_a := case when v_outcome = 'abandoned' or v_outcome = 'draw' then 'draw' when v_winner = a.user_id then 'win' else 'loss' end;
  v_res_b := case when v_outcome = 'abandoned' or v_outcome = 'draw' then 'draw' when v_winner = b.user_id then 'win' else 'loss' end;

  v_rated := m.kind = 'ranked' and v_outcome <> 'abandoned';
  if v_rated then
    select coalesce(max(matches), 0) into v_pair from public.arena_pair_daily where user_id = a.user_id and opponent_id = b.user_id and day = v_day;
    if v_pair >= 5 then v_rated := false; end if;   -- repeated same-pair matches stop counting (win-trading guard)
  end if;

  if v_rated then
    insert into public.arena_ratings(user_id) values (a.user_id), (b.user_id) on conflict do nothing;
    select * into v_ra from public.arena_ratings where user_id = a.user_id for update;
    select * into v_rb from public.arena_ratings where user_id = b.user_id for update;
    v_ka := case when v_ra.matches < 10 then 40 else 24 end;
    v_kb := case when v_rb.matches < 10 then 40 else 24 end;
    v_ea := 1.0 / (1.0 + power(10.0, (v_rb.rating - v_ra.rating) / 400.0));
    v_sa := case v_res_a when 'win' then 1 when 'draw' then 0.5 else 0 end;
    v_da := round(v_ka * (v_sa - v_ea));
    v_db := round(v_kb * ((1 - v_sa) - (1 - v_ea)));
    v_flag_a := coalesce(array_length(a.flags, 1), 0) > 0;
    v_flag_b := coalesce(array_length(b.flags, 1), 0) > 0;
    v_xa := case v_res_a when 'win' then 30 when 'draw' then 15 else 12 end + least(coalesce(a.orbs, 0), 10);
    v_xb := case v_res_b when 'win' then 30 when 'draw' then 15 else 12 end + least(coalesce(b.orbs, 0), 10);
    -- coins: only for real participation (>= 10 s survived), never for flagged runs
    v_amt_a := case when not v_a_sub or coalesce(a.survived_ticks, 0) < 300 or v_flag_a then 0
                    else case v_res_a when 'win' then 10 when 'draw' then 5 else 3 end end;
    v_amt_b := case when not v_b_sub or coalesce(b.survived_ticks, 0) < 300 or v_flag_b then 0
                    else case v_res_b when 'win' then 10 when 'draw' then 5 else 3 end end;
    v_ca := private.arena_try_reward(a.user_id, b.user_id, p_match, v_amt_a);
    v_cb := private.arena_try_reward(b.user_id, a.user_id, p_match, v_amt_b);

    update public.arena_ratings set
      rating = greatest(0, rating + v_da), xp = xp + v_xa, matches = matches + 1,
      wins = wins + (v_res_a = 'win')::int, losses = losses + (v_res_a = 'loss')::int, draws = draws + (v_res_a = 'draw')::int,
      win_streak = case v_res_a when 'win' then win_streak + 1 when 'loss' then 0 else win_streak end,
      best_win_streak = greatest(best_win_streak, case v_res_a when 'win' then win_streak + 1 else win_streak end),
      best_survival_ticks = greatest(best_survival_ticks, coalesce(a.survived_ticks, 0)),
      total_orbs = total_orbs + coalesce(a.orbs, 0), updated_at = now()
     where user_id = a.user_id;
    update public.arena_ratings set
      rating = greatest(0, rating + v_db), xp = xp + v_xb, matches = matches + 1,
      wins = wins + (v_res_b = 'win')::int, losses = losses + (v_res_b = 'loss')::int, draws = draws + (v_res_b = 'draw')::int,
      win_streak = case v_res_b when 'win' then win_streak + 1 when 'loss' then 0 else win_streak end,
      best_win_streak = greatest(best_win_streak, case v_res_b when 'win' then win_streak + 1 else win_streak end),
      best_survival_ticks = greatest(best_survival_ticks, coalesce(b.survived_ticks, 0)),
      total_orbs = total_orbs + coalesce(b.orbs, 0), updated_at = now()
     where user_id = b.user_id;
    update public.arena_match_players set rating_before = v_ra.rating, rating_after = greatest(0, v_ra.rating + v_da)
     where match_id = p_match and user_id = a.user_id;
    update public.arena_match_players set rating_before = v_rb.rating, rating_after = greatest(0, v_rb.rating + v_db)
     where match_id = p_match and user_id = b.user_id;
  end if;

  if m.kind = 'ranked' then
    insert into public.arena_pair_daily(user_id, opponent_id, day, matches) values (a.user_id, b.user_id, v_day, 1)
      on conflict (user_id, opponent_id, day) do update set matches = public.arena_pair_daily.matches + 1;
    insert into public.arena_pair_daily(user_id, opponent_id, day, matches) values (b.user_id, a.user_id, v_day, 1)
      on conflict (user_id, opponent_id, day) do update set matches = public.arena_pair_daily.matches + 1;
  end if;

  update public.arena_match_players set result = v_res_a, xp_gained = v_xa, coins_awarded = v_ca where match_id = p_match and user_id = a.user_id;
  update public.arena_match_players set result = v_res_b, xp_gained = v_xb, coins_awarded = v_cb where match_id = p_match and user_id = b.user_id;
  update public.arena_match_players set survived_ticks = coalesce(survived_ticks, 0), orbs = coalesce(orbs, 0)
   where match_id = p_match;
  update public.arena_matches set status = 'finished', outcome = v_outcome, winner_id = v_winner, rated = v_rated,
         finished_at = now(), updated_at = now() where id = p_match;
  return private.arena_match_json(p_match);
end $$;

-- ------------------------------------------------------------------ function privileges

revoke all on function
  private.arena_uid(), private.arena_division(integer), private.arena_level(integer),
  private.arena_blocked(uuid, uuid), private.arena_rate_limit(uuid, text, integer, interval),
  private.arena_chunk_seed(uuid, integer, text), private.arena_expire_stale(),
  private.arena_create_match(text, uuid, uuid, boolean, uuid), private.arena_match_json(uuid),
  private.arena_require_service(), private.arena_try_reward(uuid, uuid, uuid, integer)
  from public, anon, authenticated;

revoke all on function
  public.arena_queue_join(), public.arena_queue_status(), public.arena_queue_leave(),
  public.arena_create_room(), public.arena_join_room(text), public.arena_challenge_friend(text),
  public.arena_my_invites(), public.arena_accept_invite(uuid), public.arena_decline_invite(uuid),
  public.arena_set_ready(uuid, boolean), public.arena_leave_match(uuid), public.arena_get_match(uuid),
  public.arena_get_chunks(uuid, integer, integer), public.arena_my_stats(),
  public.arena_history(integer, timestamptz), public.arena_leaderboard(integer),
  public.arena_block_user(uuid), public.arena_unblock_user(uuid), public.arena_my_blocks(),
  public.arena_report_player(uuid, uuid, text, text),
  public.arena_chunk_seeds_internal(uuid), public.arena_store_submission(uuid, uuid, integer, integer, integer, text[], jsonb),
  public.arena_settle_match(uuid)
  from public, anon, authenticated;

grant execute on function
  public.arena_queue_join(), public.arena_queue_status(), public.arena_queue_leave(),
  public.arena_create_room(), public.arena_join_room(text), public.arena_challenge_friend(text),
  public.arena_my_invites(), public.arena_accept_invite(uuid), public.arena_decline_invite(uuid),
  public.arena_set_ready(uuid, boolean), public.arena_leave_match(uuid), public.arena_get_match(uuid),
  public.arena_get_chunks(uuid, integer, integer), public.arena_my_stats(),
  public.arena_history(integer, timestamptz), public.arena_leaderboard(integer),
  public.arena_block_user(uuid), public.arena_unblock_user(uuid), public.arena_my_blocks(),
  public.arena_report_player(uuid, uuid, text, text)
  to authenticated;

grant execute on function
  public.arena_chunk_seeds_internal(uuid), public.arena_store_submission(uuid, uuid, integer, integer, integer, text[], jsonb),
  public.arena_settle_match(uuid)
  to service_role;

commit;
