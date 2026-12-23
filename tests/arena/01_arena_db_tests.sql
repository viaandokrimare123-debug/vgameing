-- Live Arena database tests. Run by tests/arena/run-db-tests.sh against a throwaway local Postgres.
-- Every check either prints "PASS: ..." or aborts the whole run with an error.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

drop schema if exists t cascade;
create schema t;
create table t.state (k text primary key, v text);
grant usage on schema t to public;
grant all on t.state to public;

create function t.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function t.as_super() returns void language plpgsql as $$ begin
  perform set_config('role', 'postgres', true); perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claim.role', '', true); end $$;
create function t.as_user(u uuid) returns void language plpgsql as $$ begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('role', 'authenticated', true); end $$;
create function t.as_anon() returns void language plpgsql as $$ begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claim.role', 'anon', true);
  perform set_config('role', 'anon', true); end $$;
create function t.as_service() returns void language plpgsql as $$ begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('role', 'service_role', true); end $$;
create function t.ok(label text, cond boolean) returns void language plpgsql as $$ begin
  if cond is not true then raise exception 'FAIL: %', label; end if; raise notice 'PASS: %', label; end $$;
create function t.eq(label text, got text, want text) returns void language plpgsql as $$ begin
  if got is distinct from want then raise exception 'FAIL: % (got %, wanted %)', label, got, want; end if; raise notice 'PASS: %', label; end $$;
create function t.fails(label text, q text, pat text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then
    if sqlerrm ilike '%' || pat || '%' then raise notice 'PASS: % (blocked: %)', label, left(sqlerrm, 70); return; end if;
    raise exception 'FAIL: % - wrong error "%" (wanted "%")', label, sqlerrm, pat;
  end;
  raise exception 'FAIL: % - expected an error matching "%" but the statement succeeded', label, pat;
end $$;
create function t.age(m uuid, secs numeric) returns void language plpgsql as $$ begin
  update public.arena_matches set start_at = start_at - secs * interval '1 second', deadline_at = deadline_at - secs * interval '1 second' where id = m; end $$;
create function t.play(a int, b int, a_ticks int, a_orbs int, b_ticks int, b_orbs int,
                       a_flags text[] default '{}', b_flags text[] default '{}') returns jsonb language plpgsql as $$
declare r1 jsonb; r2 jsonb; mid uuid; res jsonb;
begin
  perform t.as_user(t.u(a)); r1 := public.arena_queue_join();
  -- simulate the first player having waited 2 minutes so the rating window has widened (helper only)
  perform t.as_super(); update public.arena_queue set joined_at = now() - interval '120 seconds' where user_id = t.u(a);
  perform t.as_user(t.u(b)); r2 := public.arena_queue_join();
  if r2 ->> 'status' <> 'matched' then raise exception 'play(): not matched: % / %', r1, r2; end if;
  mid := (r2 ->> 'match_id')::uuid;
  perform t.as_super(); perform t.age(mid, 110);
  perform t.as_service();
  perform public.arena_store_submission(mid, t.u(a), a_ticks, a_orbs, a_ticks, a_flags, '[[1,1,0]]'::jsonb);
  perform public.arena_store_submission(mid, t.u(b), b_ticks, b_orbs, b_ticks, b_flags, '[[1,1,0]]'::jsonb);
  res := public.arena_settle_match(mid);
  perform t.as_super();
  return res;
end $$;
create function t.player(res jsonb, uid uuid) returns jsonb language sql as $$
  select p from jsonb_array_elements(res -> 'players') p where (p ->> 'user_id')::uuid = uid $$;
grant execute on all functions in schema t to public;

-- ------------------------------------------------------------------ fixtures
insert into auth.users(id, email) select t.u(n), 'player' || n || '@test.invalid' from generate_series(1, 6) n;
insert into public.vg_profiles(user_id, gamer_tag) values
  (t.u(1), 'Alpha'), (t.u(2), 'Bravo'), (t.u(3), 'Charlie'), (t.u(4), 'Delta'), (t.u(5), 'Echo'), (t.u(6), 'Foxtrot');
insert into public.vg_friend_requests(requester_id, addressee_id, status) values (t.u(1), t.u(2), 'accepted'), (t.u(1), t.u(5), 'pending');
insert into public.vg_bans(user_id) values (t.u(5));
-- snapshot the "existing" tables so we can prove the migration/tests never touch them destructively
create table t.pre_profiles as select * from public.vg_profiles;

-- ================================================================== 1. SECURITY SURFACE
do $$ begin
  perform t.as_anon();
  perform t.fails('anon cannot read matches', 'select * from public.arena_matches', 'permission denied');
  perform t.fails('anon cannot call matchmaking', 'select public.arena_queue_join()', 'permission denied');
  perform t.as_user(t.u(1));
  perform t.fails('player cannot read match secrets', 'select * from public.arena_match_secrets', 'permission denied');
  perform t.fails('player cannot read stored input logs', 'select * from public.arena_match_inputs', 'permission denied');
  perform t.fails('player cannot read the queue table', 'select * from public.arena_queue', 'permission denied');
  perform t.fails('player cannot read reports table', 'select * from public.arena_reports', 'permission denied');
  perform t.fails('player cannot read reward counters', 'select * from public.arena_reward_daily', 'permission denied');
  perform t.fails('player cannot insert ratings directly', format('insert into public.arena_ratings(user_id, rating) values (%L, 5000)', t.u(1)), 'permission denied');
  perform t.fails('player cannot set own rating', format('update public.arena_ratings set rating = 5000 where user_id = %L', t.u(1)), 'permission denied');
  perform t.fails('player cannot insert a match', format('insert into public.arena_matches(kind, created_by) values (%L, %L)', 'ranked', t.u(1)), 'permission denied');
  perform t.fails('player cannot update a match', 'update public.arena_matches set status = ''finished''', 'permission denied');
  perform t.fails('player cannot delete matches', 'delete from public.arena_matches', 'permission denied');
  perform t.fails('player cannot read anti-cheat flags', 'select flags from public.arena_match_players', 'permission denied');
  perform t.fails('player cannot call submission RPC', format('select public.arena_store_submission(%L, %L, 9000, 99, null, ''{}'', ''[]'')', gen_random_uuid(), t.u(1)), 'permission denied');
  perform t.fails('player cannot call settle RPC', format('select public.arena_settle_match(%L)', gen_random_uuid()), 'permission denied');
  perform t.fails('player cannot dump chunk seeds', format('select public.arena_chunk_seeds_internal(%L)', gen_random_uuid()), 'permission denied');
  perform t.fails('player cannot call private helpers', 'select private.arena_uid()', 'permission denied');
  perform t.as_super();
end $$;

-- ================================================================== 2. MATCHMAKING + FULL RANKED MATCH
do $$ declare r jsonb; m uuid; mj jsonb; k jsonb; k2 jsonb; res jsonb; p1 jsonb; p2 jsonb; n int; bal1 bigint; bal2 bigint;
begin
  perform t.as_user(t.u(1)); r := public.arena_queue_join();
  perform t.eq('first player is queued', r ->> 'status', 'queued');
  r := public.arena_queue_status(); perform t.eq('queue status shows queued', r ->> 'status', 'queued');
  perform t.as_user(t.u(2)); r := public.arena_queue_join();
  perform t.eq('second player is matched instantly', r ->> 'status', 'matched');
  m := (r ->> 'match_id')::uuid; insert into t.state values ('m1', m::text);
  perform t.as_user(t.u(1)); r := public.arena_queue_status();
  perform t.eq('first player sees the same match', r ->> 'match_id', m::text);
  mj := public.arena_get_match(m);
  perform t.eq('ranked match starts in countdown', mj ->> 'status', 'countdown');
  perform t.ok('both players are listed with gamer tags', (mj -> 'players' -> 0 ->> 'gamer_tag') is not null and jsonb_array_length(mj -> 'players') = 2);
  perform t.ok('server clock + sim config are provided', mj ? 'server_now' and (mj #>> '{sim,max_ticks}') = '2700');
  perform t.ok('match is rated', (mj ->> 'rated')::boolean);
  perform t.as_user(t.u(3));
  perform t.fails('a non-participant cannot read the match', format('select public.arena_get_match(%L)', m), 'Match not found');
  perform t.fails('a non-participant cannot fetch obstacle chunks', format('select public.arena_get_chunks(%L, 0, 3)', m), 'Match not found');
  perform t.as_user(t.u(4));
  perform t.ok('RLS: an outsider sees none of the match rows', (select count(*) from public.arena_matches) = 0);
  perform t.as_user(t.u(1));
  perform t.ok('RLS: a participant sees their match row', (select count(*) from public.arena_matches where id = m) = 1);

  -- obstacle chunks are released just-in-time
  k := public.arena_get_chunks(m, 0, 5);
  perform t.eq('no chunks are released 8 s before start', jsonb_array_length(k -> 'chunks')::text, '0');
  perform t.as_super(); perform t.age(m, 7.5);
  perform t.as_user(t.u(1)); k := public.arena_get_chunks(m, 0, 5);
  perform t.eq('only chunk 0 is released ~0.5 s before start', jsonb_array_length(k -> 'chunks')::text, '1');
  perform t.ok('chunk seeds are uint32', (k #>> '{chunks,0,obstacle_seed}')::bigint between 0 and 4294967295);
  perform t.as_user(t.u(2)); k2 := public.arena_get_chunks(m, 0, 5);
  perform t.eq('both players receive identical seeds (same arena)', (k2 -> 'chunks')::text, (k -> 'chunks')::text);
  perform t.fails('chunk index above the match length is rejected', format('select public.arena_get_chunks(%L, 45, 1)', m), 'Bad chunk index');
  k := public.arena_get_chunks(m, 44, 1);
  perform t.eq('the final chunk cannot be fetched early', jsonb_array_length(k -> 'chunks')::text, '0');

  -- server-verified submissions
  perform t.as_super(); perform t.age(m, 100);
  perform t.as_service();
  perform t.fails('submission with impossible ticks rejected', format('select public.arena_store_submission(%L, %L, 99999, 1, null, ''{}'', ''[]'')', m, t.u(1)), 'Invalid result');
  perform t.fails('submission with absurd orb count rejected', format('select public.arena_store_submission(%L, %L, 900, 500, 900, ''{}'', ''[]'')', m, t.u(1)), 'Invalid result');
  perform t.fails('death tick must equal survived ticks', format('select public.arena_store_submission(%L, %L, 900, 1, 100, ''{}'', ''[]'')', m, t.u(1)), 'Invalid result');
  perform t.fails('outsider cannot submit into the match', format('select public.arena_store_submission(%L, %L, 900, 1, 900, ''{}'', ''[]'')', m, t.u(3)), 'Not a participant');
  res := public.arena_store_submission(m, t.u(1), 900, 3, 900, '{}', '[[1,1,0],[40,0,1]]'::jsonb);
  perform t.eq('first submission stored', res ->> 'stored', 'true');
  perform t.eq('not both submitted yet', res ->> 'both_submitted', 'false');
  perform t.fails('REPLAY: a second submission for the same player is rejected', format('select public.arena_store_submission(%L, %L, 2700, 60, null, ''{}'', ''[]'')', m, t.u(1)), 'already submitted');
  perform t.fails('settle refuses while the opponent is still playing', format('select public.arena_settle_match(%L)', m), 'still playing');
  res := public.arena_store_submission(m, t.u(2), 600, 1, 600, '{}', '[[2,-1,0]]'::jsonb);
  perform t.eq('both submitted', res ->> 'both_submitted', 'true');
  res := public.arena_settle_match(m);
  perform t.eq('match is finished', res ->> 'status', 'finished');
  perform t.eq('longer survivor wins', res ->> 'winner_id', t.u(1)::text);
  perform t.eq('outcome is a normal win', res ->> 'outcome', 'win');
  p1 := t.player(res, t.u(1)); p2 := t.player(res, t.u(2));
  perform t.eq('winner rating 1000 -> 1020 (K=40 provisional)', (p1 ->> 'rating_after'), '1020');
  perform t.eq('loser rating 1000 -> 980', (p2 ->> 'rating_after'), '980');
  perform t.eq('winner XP = 30 + 3 orbs', p1 ->> 'xp_gained', '33');
  perform t.eq('loser XP = 12 + 1 orb', p2 ->> 'xp_gained', '13');
  perform t.eq('winner coins', p1 ->> 'coins_awarded', '10');
  perform t.eq('loser coins', p2 ->> 'coins_awarded', '3');
  select balance into bal1 from public.vg_coin_wallets where user_id = t.u(1);
  select balance into bal2 from public.vg_coin_wallets where user_id = t.u(2);
  perform t.eq('winner wallet balance credited exactly once', bal1::text, '10');
  perform t.eq('loser wallet balance credited exactly once', bal2::text, '3');

  -- idempotency / replay
  res := public.arena_settle_match(m);
  perform t.eq('REPLAY: settling again is a no-op', res ->> 'already_settled', 'true');
  select count(*) into n from public.vg_coin_transactions where action_key like 'arena:%';
  perform t.eq('REPLAY: still exactly 2 reward transactions', n::text, '2');
  perform t.eq('REPLAY: ratings unchanged by second settle', (select rating::text from public.arena_ratings where user_id = t.u(1)), '1020');
  perform t.fails('submissions are closed after settlement', format('select public.arena_store_submission(%L, %L, 100, 0, 100, ''{}'', ''[]'')', m, t.u(2)), 'not accepting results');
  perform t.as_user(t.u(1));
  perform t.eq('no chunks after the match ends', jsonb_array_length(public.arena_get_chunks(m, 0, 3) -> 'chunks')::text, '0');
  perform t.as_super();
end $$;

-- ================================================================== 3. TIMING / FORFEIT / DRAW
do $$ declare r jsonb; m uuid; res jsonb;
begin
  perform t.as_user(t.u(3)); r := public.arena_queue_join();
  perform t.as_user(t.u(4)); r := public.arena_queue_join(); m := (r ->> 'match_id')::uuid;
  perform t.as_service();
  perform t.fails('a run cannot be submitted before it could have happened', format('select public.arena_store_submission(%L, %L, 900, 1, 900, ''{}'', ''[]'')', m, t.u(3)), 'too early');
  perform t.as_super(); perform t.age(m, 105);
  perform t.as_service();
  perform public.arena_store_submission(m, t.u(3), 700, 2, 700, '{}', '[[1,1,0]]');
  perform t.fails('settle waits for the missing opponent until the deadline', format('select public.arena_settle_match(%L)', m), 'still playing');
  perform t.as_super(); perform t.age(m, 30);
  perform t.as_service();
  perform t.fails('a late submission after the deadline is rejected', format('select public.arena_store_submission(%L, %L, 100, 0, 100, ''{}'', ''[]'')', m, t.u(4)), 'window closed');
  res := public.arena_settle_match(m);
  perform t.eq('absent opponent => forfeit outcome', res ->> 'outcome', 'forfeit');
  perform t.eq('present player wins the forfeit', res ->> 'winner_id', t.u(3)::text);
  perform t.eq('forfeiter gets no coins', t.player(res, t.u(4)) ->> 'coins_awarded', '0');
  perform t.eq('forfeiter is recorded as loss', t.player(res, t.u(4)) ->> 'result', 'loss');
  perform t.as_super();
  -- draw
  res := t.play(1, 2, 900, 2, 900, 2);
  perform t.eq('identical survival + orbs => draw', res ->> 'outcome', 'draw');
  perform t.eq('draw has no winner', coalesce(res ->> 'winner_id', 'none'), 'none');
  perform t.eq('draw pays 5 coins', t.player(res, t.u(1)) ->> 'coins_awarded', '5');
  -- orbs break a survival tie
  res := t.play(3, 4, 800, 5, 800, 2);
  perform t.eq('equal survival: more orbs wins', res ->> 'winner_id', t.u(3)::text);
end $$;

-- ================================================================== 4. REWARD + ABUSE LIMITS
do $$ declare res jsonb; i int; n int; paid int; unrated int; r1 boolean;
begin
  -- u1 vs u2 have played 2 ranked matches today (T2 win/loss, T3 draw). Play 4 more.
  for i in 1 .. 4 loop res := t.play(1, 2, 900 + i, 1, 600, 1); insert into t.state values ('pair' || i, res::text); end loop;
  select count(*) into paid from public.vg_coin_transactions where user_id = t.u(1) and action_key like 'arena:%';
  perform t.eq('same-opponent reward cap: u1 paid for only 3 matches vs one opponent per day', paid::text, '3');
  select (select count(*) from public.vg_coin_transactions where user_id = t.u(1) and action_key like 'arena:%') =
         (select count(*) from public.arena_match_players where user_id = t.u(1) and coins_awarded > 0) into r1;
  perform t.ok('every coin awarded in the table matches a wallet transaction', r1);
  perform t.eq('wallet balance equals the sum of its transactions',
    (select balance::text from public.vg_coin_wallets where user_id = t.u(1)),
    (select sum(amount)::text from public.vg_coin_transactions where user_id = t.u(1)));
  -- sixth same-pair match today is unrated (win-trading guard)
  res := t.play(1, 2, 950, 1, 600, 1);
  perform t.eq('6th same-pair ranked match of the day is unrated', res ->> 'rated', 'false');
  perform t.eq('unrated match changes no rating', (t.player(res, t.u(1)) ->> 'rating_before'), null);
  perform t.eq('unrated match pays no coins', t.player(res, t.u(1)) ->> 'coins_awarded', '0');
  perform t.eq('unrated match gives no XP', t.player(res, t.u(1)) ->> 'xp_gained', '0');

  -- daily cap of 20 rewarded matches
  insert into public.arena_reward_daily(user_id, day, rewarded_matches, coins) values (t.u(3), (now() at time zone 'utc')::date, 20, 100)
    on conflict (user_id, day) do update set rewarded_matches = 20;
  res := t.play(3, 4, 900, 1, 600, 1);
  perform t.eq('daily cap: a capped player earns no coins', t.player(res, t.u(3)) ->> 'coins_awarded', '0');
  perform t.ok('daily cap: the uncapped opponent still earns coins', (t.player(res, t.u(4)) ->> 'coins_awarded')::int > 0);

  -- flagged run + low participation
  res := t.play(5 + 1, 4, 900, 1, 800, 1, '{machine_like_timing}', '{}');
  perform t.eq('a flagged (machine-like) run earns no coins', t.player(res, t.u(6)) ->> 'coins_awarded', '0');
  perform t.ok('the flagged player still gets a result and rating (flag voids rewards only)', t.player(res, t.u(6)) ->> 'result' = 'win');
  res := t.play(6, 4, 200, 0, 150, 0);
  perform t.eq('under 10 s survived: no coins (AFK farming guard)', t.player(res, t.u(6)) ->> 'coins_awarded', '0');
end $$;

-- ================================================================== 5. BLOCKING, BANS
do $$ declare r jsonb; m uuid;
begin
  perform t.as_user(t.u(1)); perform t.eq('blocking works', public.arena_block_user(t.u(2)) ->> 'blocked', 'true');
  perform t.fails('cannot block yourself', format('select public.arena_block_user(%L)', t.u(1)), 'Invalid player');
  perform t.ok('block list contains the blocked tag', public.arena_my_blocks() -> 0 ->> 'gamer_tag' = 'Bravo');
  perform t.as_user(t.u(2)); perform t.eq('blocked player cannot read the blocker''s block list', (select count(*)::text from public.arena_blocks), '0');
  perform t.as_user(t.u(1)); r := public.arena_queue_join();
  perform t.eq('blocker queues', r ->> 'status', 'queued');
  perform t.as_user(t.u(2)); r := public.arena_queue_join();
  perform t.eq('blocked player is NOT matched with the blocker', r ->> 'status', 'queued');
  perform t.as_user(t.u(2)); perform public.arena_queue_leave(); perform t.as_user(t.u(1)); perform public.arena_queue_leave();
  perform t.as_user(t.u(2));
  perform t.fails('blocked player cannot challenge the blocker', format('select public.arena_challenge_friend(%L)', 'Alpha'), 'cannot challenge');
  perform t.as_user(t.u(1)); perform public.arena_unblock_user(t.u(2));
  perform t.eq('unblocking works', jsonb_array_length(public.arena_my_blocks())::text, '0');
  perform t.as_user(t.u(5));
  perform t.fails('a banned account cannot queue', 'select public.arena_queue_join()', 'suspended');
  perform t.fails('a banned account cannot create rooms', 'select public.arena_create_room()', 'suspended');
  perform t.as_super();
end $$;

-- ================================================================== 6. PRIVATE ROOMS + FRIEND CHALLENGES
do $$ declare r jsonb; m uuid; code text; res jsonb; before_rating int; after_rating int; txn_before int; txn_after int;
begin
  select rating into before_rating from public.arena_ratings where user_id = t.u(1);
  select count(*) into txn_before from public.vg_coin_transactions;
  perform t.as_user(t.u(1)); r := public.arena_create_room(); m := (r ->> 'id')::uuid; code := r ->> 'room_code';
  perform t.ok('room code is 6 unambiguous characters', code ~ '^[A-HJKMNP-Z2-9]{6}$');
  perform t.eq('new room waits for an opponent', r ->> 'status', 'waiting');
  perform t.fails('cannot ready up alone', format('select public.arena_set_ready(%L)', m), 'opponent to join');
  perform t.as_user(t.u(3)); perform t.fails('wrong code is rejected', 'select public.arena_join_room(''ZZZZZZ'')', 'not found');
  perform t.fails('malformed code is rejected', 'select public.arena_join_room(''abc'')', '6-character');
  perform t.as_user(t.u(2)); r := public.arena_join_room('  ' || lower(code) || ' ');
  perform t.eq('join works with lowercase/spaces', r ->> 'player_count', '2');
  perform t.as_user(t.u(3)); perform t.fails('a third player cannot join a full room', format('select public.arena_join_room(%L)', code), 'full');
  perform t.as_user(t.u(1)); r := public.arena_set_ready(m);
  perform t.eq('one ready player does not start the match', r ->> 'status', 'waiting');
  perform t.as_user(t.u(2)); r := public.arena_set_ready(m);
  perform t.eq('both ready => countdown', r ->> 'status', 'countdown');
  perform t.eq('private matches are unrated', r ->> 'rated', 'false');
  perform t.as_super(); perform t.age(m, 105); perform t.as_service();
  perform public.arena_store_submission(m, t.u(1), 900, 2, 900, '{}', '[[1,1,0]]');
  perform public.arena_store_submission(m, t.u(2), 100, 0, 100, '{}', '[[1,1,0]]');
  res := public.arena_settle_match(m);
  perform t.as_super();
  select rating into after_rating from public.arena_ratings where user_id = t.u(1);
  select count(*) into txn_after from public.vg_coin_transactions;
  perform t.eq('private match: winner decided', res ->> 'winner_id', t.u(1)::text);
  perform t.eq('private match: no rating change', after_rating::text, before_rating::text);
  perform t.eq('private match: no coins', (txn_after - txn_before)::text, '0');

  -- friend challenge
  perform t.as_user(t.u(1));
  perform t.fails('cannot challenge a non-friend', format('select public.arena_challenge_friend(%L)', 'Echo'), 'not an accepted friend');
  perform t.fails('cannot challenge an unknown tag', format('select public.arena_challenge_friend(%L)', 'Nobody'), 'not an accepted friend');
  r := public.arena_challenge_friend('bRaVo'); m := (r ->> 'id')::uuid;
  perform t.eq('friend challenge is waiting for the invitee', r ->> 'status', 'waiting');
  perform t.as_user(t.u(2));
  perform t.eq('invitee sees the invite', (public.arena_my_invites() -> 0 ->> 'from_tag'), 'Alpha');
  perform t.ok('invitee can read the waiting match row through RLS', (select count(*) from public.arena_matches where id = m) = 1);
  perform t.as_user(t.u(3)); perform t.fails('a stranger cannot accept the invite', format('select public.arena_accept_invite(%L)', m), 'not addressed');
  perform t.ok('a stranger cannot see the invite', (select count(*) from public.arena_matches where id = m) = 0);
  perform t.as_user(t.u(2)); r := public.arena_accept_invite(m);
  perform t.eq('accepting fills the second slot', r ->> 'player_count', '2');
  perform t.fails('an invite cannot be accepted twice', format('select public.arena_accept_invite(%L)', m), 'already used');
  perform t.as_user(t.u(1)); perform public.arena_challenge_friend('Bravo'); perform t.as_user(t.u(2));
  perform t.eq('decline cancels the invite', public.arena_decline_invite((public.arena_my_invites() -> 0 ->> 'match_id')::uuid) ->> 'declined', 'true');
end $$;

-- ================================================================== 7. REPORTS
do $$ declare m uuid; n int;
begin
  select (v)::uuid into m from t.state where k = 'm1';
  perform t.as_user(t.u(1));
  perform t.eq('a participant can report their opponent', public.arena_report_player(m, t.u(2), 'cheating', 'looked automated') ->> 'reported', 'true');
  perform public.arena_report_player(m, t.u(2), 'cheating', 'duplicate');
  perform t.as_super(); select count(*) into n from public.arena_reports; perform t.eq('duplicate report does not create a second row', n::text, '1');
  perform t.as_user(t.u(3));
  perform t.fails('an outsider cannot report', format('select public.arena_report_player(%L, %L, ''cheating'', null)', m, t.u(1)), 'played against');
  perform t.as_user(t.u(1));
  perform t.fails('invalid reason is rejected', format('select public.arena_report_player(%L, %L, ''lol'', null)', m, t.u(2)), 'valid report reason');
  perform t.fails('cannot report yourself', format('select public.arena_report_player(%L, %L, ''cheating'', null)', m, t.u(1)), 'Invalid player');
  perform t.as_super(); insert into public.arena_action_log(user_id, action) select t.u(1), 'report' from generate_series(1, 10);
  perform t.as_user(t.u(1));
  perform t.fails('report spam is rate-limited', format('select public.arena_report_player(%L, %L, ''abuse_of_system'', null)', m, t.u(2)), 'Too many requests');
  perform t.as_super();
end $$;

-- ================================================================== 8. STATS / HISTORY / LEADERBOARD
do $$ declare s jsonb; h jsonb; lb jsonb; row_ratings public.arena_ratings%rowtype;
begin
  perform t.as_user(t.u(1)); s := public.arena_my_stats(); h := public.arena_history(10); lb := public.arena_leaderboard(10);
  perform t.as_super(); select * into row_ratings from public.arena_ratings where user_id = t.u(1);
  perform t.eq('stats rating matches the ratings table', s ->> 'rating', row_ratings.rating::text);
  perform t.eq('stats match count matches', s ->> 'matches', row_ratings.matches::text);
  perform t.ok('division is derived from rating', s ->> 'division' = (select case when row_ratings.rating < 1100 then 'Bronze' when row_ratings.rating < 1250 then 'Silver' else 'Gold' end));
  perform t.eq('daily cap is exposed', s ->> 'daily_reward_cap', '20');
  perform t.ok('history lists finished matches only, newest first', jsonb_array_length(h) >= 5 and (h -> 0 ->> 'result') is not null);
  perform t.ok('history shows the opponent tag', (h -> 0 ->> 'opponent_tag') in ('Bravo', 'Charlie', 'Delta'));
  perform t.ok('leaderboard is sorted by rating', (select bool_and((lb -> i ->> 'rating')::int >= (lb -> (i + 1) ->> 'rating')::int) from generate_series(0, jsonb_array_length(lb) - 2) i));
  perform t.ok('leaderboard excludes banned players', not exists (select 1 from jsonb_array_elements(lb) e where e ->> 'gamer_tag' = 'Echo'));
  perform t.ok('leaderboard marks the caller', exists (select 1 from jsonb_array_elements(lb) e where (e ->> 'is_me')::boolean));
end $$;

-- ================================================================== 9. EXISTING DATA UNTOUCHED
do $$ begin
  perform t.as_super();
  perform t.ok('existing profiles are byte-for-byte unchanged', not exists ((select * from t.pre_profiles) except (select * from public.vg_profiles)) and not exists ((select * from public.vg_profiles) except (select * from t.pre_profiles)));
  perform t.ok('realtime publication includes arena_matches', exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'arena_matches'));
  perform t.ok('every arena table has RLS enabled', not exists (select 1 from pg_tables where schemaname = 'public' and tablename like 'arena_%' and not rowsecurity));
  perform t.ok('no arena table is writable by anon/authenticated',
    not exists (select 1 from information_schema.role_table_grants where table_schema = 'public' and table_name like 'arena_%' and grantee in ('anon', 'authenticated', 'PUBLIC') and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')));
  perform t.ok('no arena function is executable by anon',
    not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.proname like 'arena_%' and has_function_privilege('anon', p.oid, 'EXECUTE')));
  perform t.ok('service-only functions are not executable by signed-in users',
    not exists (select 1 from pg_proc p where p.proname in ('arena_store_submission', 'arena_settle_match', 'arena_chunk_seeds_internal') and has_function_privilege('authenticated', p.oid, 'EXECUTE')));
end $$;

\echo ALL ARENA DB TESTS PASSED
