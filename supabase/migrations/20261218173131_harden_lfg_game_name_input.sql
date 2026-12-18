alter table public.vg_lfg_rooms
  add constraint vg_lfg_game_name_no_contact
  check (
    game_name !~* '(https?://|www[.]|discord|whatsapp|telegram|instagram|snapchat|@[[:alnum:]_.-]{3,}|[0-9]{7,}|porn|slur)'
  );
