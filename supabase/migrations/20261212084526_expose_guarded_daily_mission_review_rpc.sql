create or replace function public.vg_review_daily_mission_submission(p_submission_id uuid,p_approved boolean,p_review_note text default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.vg_review_daily_mission_submission(p_submission_id,p_approved,p_review_note);
$$;
revoke all on function public.vg_review_daily_mission_submission(uuid,boolean,text) from public,anon;
grant execute on function public.vg_review_daily_mission_submission(uuid,boolean,text) to authenticated;
