-- ============================================================================
-- ADAMREADER — SUPABASE DATABASE & STORAGE SCHEMA
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  avatar_url text,
  chapters_read_count integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{3,20}$')
);

alter table public.profiles enable row level security;

create policy "Profiles dapat dilihat publik untuk leaderboard"
  on public.profiles for select
  using (true);

create policy "User dapat mengupdate profil sendiri"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "User dapat membuat profil sendiri"
  on public.profiles for insert
  with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  generated_username text;
begin
  generated_username := 'reader_' || substr(replace(new.id::text, '-', ''), 1, 6);
  insert into public.profiles (id, username)
  values (new.id, generated_username)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create table if not exists public.user_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  manga_slug text not null,
  manga_title text not null,
  manga_thumb text,
  manga_type text default 'Manga',
  status text not null default 'reading' check (status in ('reading', 'plan', 'completed', 'dropped')),
  updated_at timestamptz not null default now(),
  unique (user_id, manga_slug)
);

alter table public.user_bookmarks enable row level security;

create policy "User kelola bookmark sendiri"
  on public.user_bookmarks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.reading_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  manga_slug text not null,
  manga_title text not null,
  manga_thumb text,
  last_chapter_endpoint text not null,
  last_chapter_title text not null,
  scroll_percent smallint not null default 0 check (scroll_percent >= 0 and scroll_percent <= 100),
  read_chapters jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, manga_slug)
);

alter table public.reading_history enable row level security;

create policy "User kelola riwayat baca sendiri"
  on public.reading_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reader_width text not null default '800px' check (reader_width in ('fit', '800px', '1000px')),
  reader_theme text not null default 'dark' check (reader_theme in ('dark', 'paper')),
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

create policy "User kelola preferensi sendiri"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.record_chapter_completion(
  p_manga_slug text,
  p_manga_title text,
  p_manga_thumb text,
  p_chapter_endpoint text,
  p_chapter_title text
)
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing jsonb;
  v_new_count integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select read_chapters into v_existing
  from public.reading_history
  where user_id = v_user_id and manga_slug = p_manga_slug;

  if v_existing is null then
    insert into public.reading_history (
      user_id, manga_slug, manga_title, manga_thumb,
      last_chapter_endpoint, last_chapter_title, scroll_percent, read_chapters, updated_at
    )
    values (
      v_user_id, p_manga_slug, p_manga_title, p_manga_thumb,
      p_chapter_endpoint, p_chapter_title, 100, jsonb_build_array(p_chapter_endpoint), now()
    );

    update public.profiles
    set chapters_read_count = chapters_read_count + 1, updated_at = now()
    where id = v_user_id
    returning chapters_read_count into v_new_count;

    return coalesce(v_new_count, 1);
  end if;

  if not (v_existing ? p_chapter_endpoint) then
    update public.reading_history
    set
      read_chapters = v_existing || jsonb_build_array(p_chapter_endpoint),
      last_chapter_endpoint = p_chapter_endpoint,
      last_chapter_title = p_chapter_title,
      scroll_percent = 100,
      updated_at = now()
    where user_id = v_user_id and manga_slug = p_manga_slug;

    update public.profiles
    set chapters_read_count = chapters_read_count + 1, updated_at = now()
    where id = v_user_id
    returning chapters_read_count into v_new_count;

    return coalesce(v_new_count, 0);
  end if;

  select chapters_read_count into v_new_count
  from public.profiles
  where id = v_user_id;

  return coalesce(v_new_count, 0);
end;
$$;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "Avatar publik dapat dibaca siapa saja"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "User dapat upload avatar ke folder sendiri"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "User dapat update avatar sendiri"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "User dapat hapus avatar sendiri"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
