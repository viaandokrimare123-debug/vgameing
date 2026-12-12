drop policy if exists "Players can submit pending mission evidence" on public.vg_daily_mission_submissions;
create policy "Players can submit pending mission evidence"
on public.vg_daily_mission_submissions for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and mission_date = (now() at time zone 'Asia/Kolkata')::date
  and status = 'pending'
  and xp_awarded = false
  and reviewer_id is null
  and reviewed_at is null
);
