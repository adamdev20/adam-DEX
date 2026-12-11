-- ============================================================================
-- ADAMDEX v1.6 — SUPABASE SCHEMA, GRANTS, & ADMIN ROLE SYSTEM
-- Aman dijalankan berulang kali (Idempotent) di SQL Editor Supabase
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  chapters_read_count integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{3,20}$')
);

alter table public.profiles
  add column if not exists role text not null default 'user'
  check (role in ('user', 'admin'));

-- Kunci kolom role agar tidak bisa diubah lewat API browser biasa
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role then
    if coalesce(auth.role(), '') in ('anon', 'authenticated') then
      raise exception 'Forbidden: role hanya dapat diubah melalui SQL Editor.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before update on public.profiles
  for each row execute procedure public.protect_profile_role();

-- Otomatis jadikan username 'adam' sebagai admin jika sudah terdaftar
update public.profiles
set role = 'admin', updated_at = now()
where username = 'adam';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  generated_username text;
begin
  generated_username := 'reader_' || substr(replace(new.id::text, '-', ''), 1, 6);
  insert into public.profiles (id, username, role)
  values (new.id, generated_username, 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Tabel Bookmarks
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

-- Tabel Reading History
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

-- Tabel Preferensi Reader
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reader_width text not null default '800px' check (reader_width in ('fit', '800px', '1000px')),
  reader_theme text not null default 'dark' check (reader_theme in ('dark', 'paper')),
  updated_at timestamptz not null default now()
);

-- Tabel Pengumuman Global (Admin Broadcast)
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  announcement_text text not null default '',
  announcement_active boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, announcement_text, announcement_active)
values (1, '', false)
on conflict (id) do nothing;

-- Tabel Pilihan Admin (Featured Manga di Beranda)
create table if not exists public.featured_manga (
  manga_slug text primary key,
  manga_title text not null,
  manga_thumb text,
  manga_type text default 'Manga',
  note text default '',
  created_at timestamptz not null default now()
);

-- RPC: Catat chapter selesai dibaca (User)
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

-- RPC Superior Admin 1: Atur skor chapters_read_count user mana pun
create or replace function public.admin_set_user_chapters(
  p_target_user_id uuid,
  p_new_count integer
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Akses ditolak: khusus admin.';
  end if;

  update public.profiles
  set chapters_read_count = greatest(0, coalesce(p_new_count, 0)),
      updated_at = now()
  where id = p_target_user_id;
end;
$$;

-- RPC Superior Admin 2: Hapus profil spam dari leaderboard
create or replace function public.admin_remove_profile(
  p_target_user_id uuid
)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Akses ditolak: khusus admin.';
  end if;

  if p_target_user_id = auth.uid() then
    raise exception 'Tidak dapat menghapus akun admin sendiri.';
  end if;

  delete from public.profiles where id = p_target_user_id;
end;
$$;

-- ============================================================================
-- GRANTS & ROW LEVEL SECURITY (RLS)
-- ============================================================================
grant usage on schema public to anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

grant select, insert, update, delete on public.user_bookmarks to authenticated;
grant select, insert, update, delete on public.reading_history to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;

grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;

grant select on public.featured_manga to anon, authenticated;
grant insert, update, delete on public.featured_manga to authenticated;

grant execute on function public.record_chapter_completion(text, text, text, text, text) to authenticated;
grant execute on function public.admin_set_user_chapters(uuid, integer) to authenticated;
grant execute on function public.admin_remove_profile(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.user_bookmarks enable row level security;
alter table public.reading_history enable row level security;
alter table public.user_preferences enable row level security;
alter table public.site_settings enable row level security;
alter table public.featured_manga enable row level security;

drop policy if exists "Profiles dapat dilihat publik untuk leaderboard" on public.profiles;
create policy "Profiles dapat dilihat publik untuk leaderboard"
  on public.profiles for select
  using (true);

drop policy if exists "User dapat mengupdate profil sendiri" on public.profiles;
create policy "User dapat mengupdate profil sendiri"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "User dapat membuat profil sendiri" on public.profiles;
create policy "User dapat membuat profil sendiri"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "User kelola bookmark sendiri" on public.user_bookmarks;
create policy "User kelola bookmark sendiri"
  on public.user_bookmarks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "User kelola riwayat baca sendiri" on public.reading_history;
create policy "User kelola riwayat baca sendiri"
  on public.reading_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "User kelola preferensi sendiri" on public.user_preferences;
create policy "User kelola preferensi sendiri"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Publik baca site_settings" on public.site_settings;
create policy "Publik baca site_settings"
  on public.site_settings for select
  using (true);

drop policy if exists "Admin kelola site_settings" on public.site_settings;
create policy "Admin kelola site_settings"
  on public.site_settings for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

drop policy if exists "Publik baca featured_manga" on public.featured_manga;
create policy "Publik baca featured_manga"
  on public.featured_manga for select
  using (true);

drop policy if exists "Admin kelola featured_manga" on public.featured_manga;
create policy "Admin kelola featured_manga"
  on public.featured_manga for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- Storage Bucket Avatars
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "Avatar publik dapat dibaca siapa saja" on storage.objects;
create policy "Avatar publik dapat dibaca siapa saja"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "User dapat upload avatar ke folder sendiri" on storage.objects;
create policy "User dapat upload avatar ke folder sendiri"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "User dapat update avatar sendiri" on storage.objects;
create policy "User dapat update avatar sendiri"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "User dapat hapus avatar sendiri" on storage.objects;
create policy "User dapat hapus avatar sendiri"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
