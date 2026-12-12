-- Secure, evidence-backed daily mission submissions and server-awarded XP.
create table if not exists public.vg_daily_mission_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id text not null check (mission_id in ('house','quiz','reaction','seed')),
  mission_date date not null default (now() at time zone 'Asia/Kolkata')::date,
  evidence_note text not null check (char_length(btrim(evidence_note)) between 10 and 1200),
  evidence_url text not null check (char_length(evidence_url) between 8 and 700 and evidence_url ~ '^https://'),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  reviewer_id uuid references auth.users(id),
  review_note text check (review_note is null or char_length(review_note) <= 500),
  xp_awarded boolean not null default false,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists vg_daily_mission_submissions_user_date_idx on public.vg_daily_mission_submissions(user_id, mission_date desc);
create unique index if not exists vg_daily_mission_one_active_submission_idx on public.vg_daily_mission_submissions(user_id, mission_id, mission_date) where status in ('pending','verified');
alter table public.vg_daily_mission_submissions enable row level security;
create policy "Players can read their own mission submissions" on public.vg_daily_mission_submissions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Players can submit pending mission evidence" on public.vg_daily_mission_submissions for insert to authenticated with check ((select auth.uid()) = user_id and status='pending' and xp_awarded=false and reviewer_id is null and reviewed_at is null);
grant select, insert on public.vg_daily_mission_submissions to authenticated;

create table if not exists public.vg_daily_mission_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total_xp integer not null default 0 check (total_xp >= 0),
  streak integer not null default 0 check (streak >= 0),
  last_active_day date,
  updated_at timestamptz not null default now()
);
alter table public.vg_daily_mission_progress enable row level security;
create policy "Players can read their own mission progression" on public.vg_daily_mission_progress for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.vg_daily_mission_progress to authenticated;

create table if not exists public.vg_daily_mission_bonuses (
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, mission_date)
);
alter table public.vg_daily_mission_bonuses enable row level security;
create policy "Players can read their own mission bonuses" on public.vg_daily_mission_bonuses for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.vg_daily_mission_bonuses to authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.vg_review_daily_mission_submission(p_submission_id uuid,p_approved boolean,p_review_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_admin_id uuid := auth.uid();
  v_submission public.vg_daily_mission_submissions%rowtype;
  v_verified_count integer;
  v_bonus_added integer := 0;
  v_new_xp integer;
begin
  if v_admin_id is null or not exists(select 1 from public.vg_admins a where a.user_id=v_admin_id) then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  select * into v_submission from public.vg_daily_mission_submissions where id=p_submission_id for update;
  if not found then raise exception 'Submission not found'; end if;
  if v_submission.status <> 'pending' then raise exception 'Submission has already been reviewed'; end if;
  if not p_approved then
    update public.vg_daily_mission_submissions set status='rejected',reviewer_id=v_admin_id,review_note=left(coalesce(p_review_note,''),500),reviewed_at=now() where id=p_submission_id;
    return jsonb_build_object('status','rejected','xp_awarded',0);
  end if;
  update public.vg_daily_mission_submissions set status='verified',reviewer_id=v_admin_id,review_note=left(coalesce(p_review_note,''),500),reviewed_at=now(),xp_awarded=true where id=p_submission_id;
  insert into public.vg_daily_mission_progress(user_id,total_xp,streak,last_active_day) values(v_submission.user_id,100,1,v_submission.mission_date)
  on conflict(user_id) do update set
    total_xp=public.vg_daily_mission_progress.total_xp+100,
    streak=case when public.vg_daily_mission_progress.last_active_day=v_submission.mission_date then public.vg_daily_mission_progress.streak when public.vg_daily_mission_progress.last_active_day=v_submission.mission_date-1 then public.vg_daily_mission_progress.streak+1 else 1 end,
    last_active_day=greatest(coalesce(public.vg_daily_mission_progress.last_active_day,v_submission.mission_date),v_submission.mission_date),
    updated_at=now();
  select count(*) into v_verified_count from public.vg_daily_mission_submissions where user_id=v_submission.user_id and mission_date=v_submission.mission_date and status='verified';
  if v_verified_count=4 then
    insert into public.vg_daily_mission_bonuses(user_id,mission_date) values(v_submission.user_id,v_submission.mission_date) on conflict do nothing;
    get diagnostics v_bonus_added=row_count;
    if v_bonus_added=1 then update public.vg_daily_mission_progress set total_xp=total_xp+100,updated_at=now() where user_id=v_submission.user_id; end if;
  end if;
  select total_xp into v_new_xp from public.vg_daily_mission_progress where user_id=v_submission.user_id;
  return jsonb_build_object('status','verified','xp_awarded',100+(v_bonus_added*100),'total_xp',v_new_xp,'verified_today',v_verified_count);
end; $$;
revoke all on function private.vg_review_daily_mission_submission(uuid,boolean,text) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.vg_review_daily_mission_submission(uuid,boolean,text) to authenticated;
