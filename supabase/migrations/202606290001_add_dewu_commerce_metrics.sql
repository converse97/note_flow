alter table public.note_stats
  add column if not exists item_visits integer not null default 0 check (item_visits >= 0),
  add column if not exists item_wants integer not null default 0 check (item_wants >= 0);
