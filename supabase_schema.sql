-- ============================================================================
-- adamDEX v7.0 — Supabase Database Schema & Row Level Security
-- Safe to run on an existing project (uses IF NOT EXISTS & idempotent policies)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin', 'super_admin')),
  chapters_read integer not null default 0,
  pages_read integer not null default 0,
  created_at timestamptz not null default now()
);

-- Protect @adam as permanent super_admin
create or replace function public.enforce_super_admin()
returns trigger as $$
begin
  if lower(new.username) = 'adam' then
    new.role := 'super_admin';
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_enforce_super_admin on public.profiles;
create trigger trg_enforce_super_admin
  before insert or update on public.profiles
  for each row execute function public.enforce_super_admin();

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
declare
  base_username text;
begin
  base_username := coalesce(
    new.raw_user_meta_data->>'username',
    split_part(new.email, '@', 1),
    'reader_' || substr(new.id::text, 1, 6)
  );
  insert into public.profiles (id, username, display_name, role)
  values (
    new.id,
    base_username,
    coalesce(new.raw_user_meta_data->>'display_name', base_username),
    case when lower(base_username) = 'adam' then 'super_admin' else 'user' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. USER BOOKMARKS
create table if not exists public.user_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  manga_id text not null,
  manga_title text not null,
  cover_url text,
  status text not null default 'reading',
  updated_at timestamptz not null default now(),
  unique (user_id, manga_id)
);

-- 3. READING HISTORY (Page-Level Resume)
create table if not exists public.reading_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  manga_id text not null,
  manga_title text not null,
  cover_url text,
  chapter_id text not null,
  chapter_number text not null,
  last_page_number integer not null default 1,
  total_pages integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (user_id, manga_id)
);

-- 4. USER PREFERENCES
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  reading_mode text not null default 'long-strip' check (reading_mode in ('long-strip', 'rtl', 'ltr')),
  data_saver boolean not null default false,
  auto_scroll_speed integer not null default 2,
  preferred_langs text[] not null default array['id', 'en'],
  updated_at timestamptz not null default now()
);

-- 5. SITE SETTINGS (Global Editorial Broadcast)
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  broadcast_active boolean not null default false,
  broadcast_tag text not null default 'SYSTEM',
  broadcast_message text not null default '',
  broadcast_updated_at timestamptz not null default now()
);

insert into public.site_settings (id, broadcast_active, broadcast_tag, broadcast_message)
values (1, true, 'SYSTEM', 'adamDEX v7.0 — Fetch engine diperbarui & tampilan Dark Noir Editorial aktif.')
on conflict (id) do nothing;

-- 6. FEATURED MANGA (Pilihan Editor)
create table if not exists public.featured_manga (
  id uuid primary key default gen_random_uuid(),
  manga_id text unique not null,
  title text not null,
  cover_url text,
  note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 7. MANGA COMMENTS
create table if not exists public.manga_comments (
  id uuid primary key default gen_random_uuid(),
  manga_id text not null,
  chapter_id text,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

-- 8. MANGA RATINGS
create table if not exists public.manga_ratings (
  id uuid primary key default gen_random_uuid(),
  manga_id text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null check (score between 1 and 5),
  updated_at timestamptz not null default now(),
  unique (manga_id, user_id)
);

-- Helper check for admin / super_admin
create or replace function public.is_staff()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'super_admin')
  );
$$ language sql security definer stable;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.user_bookmarks enable row level security;
alter table public.reading_history enable row level security;
alter table public.user_preferences enable row level security;
alter table public.site_settings enable row level security;
alter table public.featured_manga enable row level security;
alter table public.manga_comments enable row level security;
alter table public.manga_ratings enable row level security;

-- RLS Policies
drop policy if exists "Public profiles viewable" on public.profiles;
create policy "Public profiles viewable" on public.profiles for select using (true);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id or public.is_staff());

drop policy if exists "Users manage own bookmarks" on public.user_bookmarks;
create policy "Users manage own bookmarks" on public.user_bookmarks for all using (auth.uid() = user_id);

drop policy if exists "Users manage own history" on public.reading_history;
create policy "Users manage own history" on public.reading_history for all using (auth.uid() = user_id);

drop policy if exists "Users manage own preferences" on public.user_preferences;
create policy "Users manage own preferences" on public.user_preferences for all using (auth.uid() = user_id);

drop policy if exists "Public read site_settings" on public.site_settings;
create policy "Public read site_settings" on public.site_settings for select using (true);

drop policy if exists "Staff manage site_settings" on public.site_settings;
create policy "Staff manage site_settings" on public.site_settings for all using (public.is_staff());

drop policy if exists "Public read featured_manga" on public.featured_manga;
create policy "Public read featured_manga" on public.featured_manga for select using (true);

drop policy if exists "Staff manage featured_manga" on public.featured_manga;
create policy "Staff manage featured_manga" on public.featured_manga for all using (public.is_staff());

drop policy if exists "Public read visible comments" on public.manga_comments;
create policy "Public read visible comments" on public.manga_comments for select using (is_hidden = false or public.is_staff());

drop policy if exists "Auth insert comments" on public.manga_comments;
create policy "Auth insert comments" on public.manga_comments for insert with check (auth.uid() = user_id);

drop policy if exists "Owner or staff delete/update comments" on public.manga_comments;
create policy "Owner or staff delete/update comments" on public.manga_comments for update using (auth.uid() = user_id or public.is_staff());

drop policy if exists "Owner or staff delete comments" on public.manga_comments;
create policy "Owner or staff delete comments" on public.manga_comments for delete using (auth.uid() = user_id or public.is_staff());

drop policy if exists "Public read ratings" on public.manga_ratings;
create policy "Public read ratings" on public.manga_ratings for select using (true);

drop policy if exists "Users manage own ratings" on public.manga_ratings;
create policy "Users manage own ratings" on public.manga_ratings for all using (auth.uid() = user_id);
