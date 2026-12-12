alter table public.vg_daily_mission_submissions
  alter column evidence_url drop not null;

alter table public.vg_daily_mission_submissions
  drop constraint if exists vg_daily_mission_submissions_evidence_url_check;

alter table public.vg_daily_mission_submissions
  add constraint vg_daily_mission_evidence_url_rule
  check (
    (mission_id='quiz' and evidence_url is null)
    or
    (mission_id in ('house','reaction','seed')
      and evidence_url is not null
      and char_length(evidence_url) between 8 and 700
      and evidence_url ~ '^https://')
  );
