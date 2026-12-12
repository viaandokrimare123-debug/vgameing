-- Block mission self-approval and Google-hosted image URLs.
create or replace function private.vg_review_daily_mission_submission(
  p_submission_id uuid,
  p_approved boolean,
  p_review_note text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_submission public.vg_daily_mission_submissions%rowtype;
  v_verified_count integer;
  v_bonus_added integer := 0;
  v_new_xp integer;
begin
  if v_admin_id is null or not exists (
    select 1 from public.vg_admins a where a.user_id = v_admin_id
  ) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select * into v_submission from public.vg_daily_mission_submissions
    where id = p_submission_id for update;
  if not found then raise exception 'Submission not found'; end if;
  if v_submission.status <> 'pending' then raise exception 'Submission has already been reviewed'; end if;
  if p_approved and v_submission.user_id = v_admin_id then
    raise exception 'You cannot verify your own mission submission. Another admin must review it.'
      using errcode = '42501';
  end if;
  if not p_approved then
    update public.vg_daily_mission_submissions
      set status='rejected', reviewer_id=v_admin_id,
          review_note=left(coalesce(p_review_note,''),500), reviewed_at=now()
      where id=p_submission_id;
    return jsonb_build_object('status','rejected','xp_awarded',0);
  end if;
  update public.vg_daily_mission_submissions
    set status='verified', reviewer_id=v_admin_id,
        review_note=left(coalesce(p_review_note,''),500), reviewed_at=now(), xp_awarded=true
    where id=p_submission_id;
  insert into public.vg_daily_mission_progress(user_id,total_xp,streak,last_active_day)
    values(v_submission.user_id,100,1,v_submission.mission_date)
  on conflict(user_id) do update set
    total_xp=public.vg_daily_mission_progress.total_xp+100,
    streak=case
      when public.vg_daily_mission_progress.last_active_day=v_submission.mission_date then public.vg_daily_mission_progress.streak
      when public.vg_daily_mission_progress.last_active_day=v_submission.mission_date-1 then public.vg_daily_mission_progress.streak+1
      else 1 end,
    last_active_day=greatest(coalesce(public.vg_daily_mission_progress.last_active_day,v_submission.mission_date),v_submission.mission_date),
    updated_at=now();
  select count(*) into v_verified_count from public.vg_daily_mission_submissions
    where user_id=v_submission.user_id and mission_date=v_submission.mission_date and status='verified';
  if v_verified_count=4 then
    insert into public.vg_daily_mission_bonuses(user_id,mission_date)
      values(v_submission.user_id,v_submission.mission_date) on conflict do nothing;
    get diagnostics v_bonus_added=row_count;
    if v_bonus_added=1 then
      update public.vg_daily_mission_progress set total_xp=total_xp+100,updated_at=now()
        where user_id=v_submission.user_id;
    end if;
  end if;
  select total_xp into v_new_xp from public.vg_daily_mission_progress where user_id=v_submission.user_id;
  return jsonb_build_object('status','verified','xp_awarded',100+(v_bonus_added*100),
    'total_xp',v_new_xp,'verified_today',v_verified_count);
end; $$;

create or replace function public.vg_review_daily_mission_submission(
  p_submission_id uuid,p_approved boolean,p_review_note text default null
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.vg_review_daily_mission_submission(p_submission_id,p_approved,p_review_note);
$$;

drop policy if exists "Players can submit pending mission evidence" on public.vg_daily_mission_submissions;
create policy "Players can submit pending mission evidence"
on public.vg_daily_mission_submissions for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and mission_date = (now() at time zone 'Asia/Kolkata')::date
  and status='pending' and xp_awarded=false and reviewer_id is null and reviewed_at is null
  and (
    (mission_id='quiz' and evidence_url is null)
    or (mission_id in ('house','reaction','seed')
      and evidence_url is not null and evidence_url ~ '^https://'
      and evidence_url !~* '^https://([^/]+\\.)*(google\\.[a-z.]+|googleusercontent\\.com|gstatic\\.com)([:/]|$)')
  )
);
