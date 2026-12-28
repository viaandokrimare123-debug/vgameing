alter table public.vg_call_settings drop constraint vg_call_settings_voice_tone_check, drop constraint vg_call_settings_video_tone_check;
alter table public.vg_call_settings
  add constraint vg_call_settings_voice_tone_check check (voice_tone in ('premium','classic','digital','bell','cyber','minimal')),
  add constraint vg_call_settings_video_tone_check check (video_tone in ('premium','classic','digital','bell','cyber','minimal')),
  alter column voice_tone set default 'premium',
  alter column video_tone set default 'premium';
