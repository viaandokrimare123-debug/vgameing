-- New friend requests must start as pending (stops self-made "accepted" friendships).
drop policy if exists friend_requests_insert_requester on public.vg_friend_requests;
create policy friend_requests_insert_requester on public.vg_friend_requests
  for insert to authenticated
  with check ((select auth.uid()) = requester_id and requester_id <> addressee_id and status = 'pending');

-- Messages are allowed only between accepted friends.
drop policy if exists friend_messages_insert_sender on public.vg_friend_messages;
create policy friend_messages_insert_sender on public.vg_friend_messages
  for insert to authenticated
  with check (
    (select auth.uid()) = sender_id and sender_id <> receiver_id
    and exists (
      select 1 from public.vg_friend_requests r
      where r.status = 'accepted'
        and ((r.requester_id = sender_id and r.addressee_id = receiver_id)
          or (r.requester_id = receiver_id and r.addressee_id = sender_id))
    )
  );
