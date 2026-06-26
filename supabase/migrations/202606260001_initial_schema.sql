create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.creator_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('小红书', '得物', '抖音', '其他')),
  name text not null,
  niche text not null check (niche in ('家居', '穿搭', '美妆', '数码', '探店', '其他')),
  followers integer not null default 0 check (followers >= 0),
  positioning text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  account_id uuid not null references public.creator_accounts(id) on delete cascade,
  title text not null,
  content text,
  tags text[] not null default '{}',
  publish_time timestamptz,
  note_type text not null default '图文' check (note_type in ('图文', '视频')),
  has_product boolean not null default false,
  product_name text,
  cover_url text,
  ai_score integer check (ai_score between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.note_media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  media_type text not null check (media_type in ('cover', 'image')),
  url text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.note_stats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  record_label text not null,
  record_time timestamptz not null default now(),
  views integer not null default 0 check (views >= 0),
  likes integer not null default 0 check (likes >= 0),
  favorites integer not null default 0 check (favorites >= 0),
  comments integer not null default 0 check (comments >= 0),
  shares integer not null default 0 check (shares >= 0),
  followers_gained integer not null default 0 check (followers_gained >= 0),
  product_clicks integer not null default 0 check (product_clicks >= 0),
  orders integer not null default 0 check (orders >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.ai_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  report_type text not null default 'note',
  score integer check (score between 0 and 100),
  cover_analysis text,
  title_analysis text,
  content_analysis text,
  data_analysis text,
  problems text,
  suggestions text,
  raw_response jsonb,
  created_at timestamptz not null default now()
);

create index if not exists creator_accounts_user_id_idx on public.creator_accounts(user_id);
create index if not exists notes_user_id_idx on public.notes(user_id);
create index if not exists notes_account_id_idx on public.notes(account_id);
create index if not exists notes_publish_time_idx on public.notes(publish_time desc);
create index if not exists note_media_user_id_idx on public.note_media(user_id);
create index if not exists note_media_note_id_idx on public.note_media(note_id);
create index if not exists note_stats_user_id_idx on public.note_stats(user_id);
create index if not exists note_stats_note_id_idx on public.note_stats(note_id);
create index if not exists ai_reports_user_id_idx on public.ai_reports(user_id);
create index if not exists ai_reports_note_id_idx on public.ai_reports(note_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists notes_set_updated_at on public.notes;
create trigger notes_set_updated_at
before update on public.notes
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.creator_accounts enable row level security;
alter table public.notes enable row level security;
alter table public.note_media enable row level security;
alter table public.note_stats enable row level security;
alter table public.ai_reports enable row level security;

create policy "profiles_select_own" on public.profiles
for select to authenticated
using ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "accounts_select_own" on public.creator_accounts
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "accounts_insert_own" on public.creator_accounts
for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "accounts_update_own" on public.creator_accounts
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "accounts_delete_own" on public.creator_accounts
for delete to authenticated
using ((select auth.uid()) = user_id);

create policy "notes_select_own" on public.notes
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "notes_insert_own" on public.notes
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.creator_accounts
    where creator_accounts.id = notes.account_id
    and creator_accounts.user_id = (select auth.uid())
  )
);

create policy "notes_update_own" on public.notes
for update to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.creator_accounts
    where creator_accounts.id = notes.account_id
    and creator_accounts.user_id = (select auth.uid())
  )
);

create policy "notes_delete_own" on public.notes
for delete to authenticated
using ((select auth.uid()) = user_id);

create policy "media_select_own" on public.note_media
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "media_insert_own" on public.note_media
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.notes
    where notes.id = note_media.note_id
    and notes.user_id = (select auth.uid())
  )
);

create policy "media_update_own" on public.note_media
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "media_delete_own" on public.note_media
for delete to authenticated
using ((select auth.uid()) = user_id);

create policy "stats_select_own" on public.note_stats
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "stats_insert_own" on public.note_stats
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.notes
    where notes.id = note_stats.note_id
    and notes.user_id = (select auth.uid())
  )
);

create policy "stats_update_own" on public.note_stats
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "stats_delete_own" on public.note_stats
for delete to authenticated
using ((select auth.uid()) = user_id);

create policy "reports_select_own" on public.ai_reports
for select to authenticated
using ((select auth.uid()) = user_id);

create policy "reports_insert_own" on public.ai_reports
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.notes
    where notes.id = ai_reports.note_id
    and notes.user_id = (select auth.uid())
  )
);

create policy "reports_update_own" on public.ai_reports
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "reports_delete_own" on public.ai_reports
for delete to authenticated
using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'note-media',
  'note-media',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "note_media_storage_select_own" on storage.objects
for select to authenticated
using (
  bucket_id = 'note-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "note_media_storage_insert_own" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'note-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "note_media_storage_update_own" on storage.objects
for update to authenticated
using (
  bucket_id = 'note-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'note-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "note_media_storage_delete_own" on storage.objects
for delete to authenticated
using (
  bucket_id = 'note-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
