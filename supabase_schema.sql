-- ============================================================================
-- ADAMDEX v2.0 — SUPABASE SCHEMA, IMMUTABLE SUPER ADMIN, & COMMUNITY SYSTEM
-- Aman dijalankan berulang kali (Idempotent) di SQL Editor Supabase
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  avatar_url text,
  role text not null default 'user',
  chapters_read_count integer not null default 0,
  last_chapter_completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{3,20}$')
);

alter table public.profiles
  add column if not exists role text not null default 'user';

alter table public.profiles
  add column if not exists last_chapter_completed_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check check (role in ('user', 'admin', 'super_admin'));

-- Jadikan username 'adam' sebagai immutable super_admin
update public.profiles
set role = 'super_admin', updated_at = now()
where username = 'adam';

-- Trigger proteksi mutlak untuk Super Admin (@adam) & kolom role
create or replace function public.protect_profile_security()
returns trigger
language plpgsql
as $$
begin
  -- Pastikan akun username 'adam' selalu bertipe super_admin
  if new.username = 'adam' then
    new.role := 'super_admin';
  end if;

  if tg_op = 'UPDATE' then
    -- Akun super_admin tidak dapat diubah role-nya atau diturunkan pangkatnya
    if old.role = 'super_admin' or old.username = 'adam' then
      if new.role is distinct from 'super_admin' then
        raise exception 'Immutable Super Admin: status @adam tidak dapat digugat atau diturunkan.';
      end if;
    end if;

    -- Cegah perubahan kolom role langsung dari browser client (anon/authenticated)
    if new.role is distinct from old.role then
      if coalesce(auth.role(), '') in ('anon', 'authenticated')
         and coalesce(current_setting('app.bypass_role_guard', true), '') <> 'true' then
        raise exception 'Forbidden: perubahan role hanya dapat dilakukan oleh Super Admin melalui Console.';
      end if;
    end if;

    -- Cegah manipulasi langsung chapters_read_count dari tabel profiles oleh client
    if new.chapters_read_count is distinct from old.chapters_read_count then
      if coalesce(auth.role(), '') in ('anon', 'authenticated')
         and coalesce(current_setting('app.bypass_score_guard', true), '') <> 'true' then
        raise exception 'Forbidden: skor leaderboard hanya tercatat melalui progres baca resmi.';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_security on public.profiles;
drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_security
  before insert or update on public.profiles
  for each row execute procedure public.protect_profile_security();

create or replace function public.protect_super_admin_delete()
returns trigger
language plpgsql
as $$
begin
  if old.role = 'super_admin' or old.username = 'adam' then
    raise exception 'Immutable Super Admin: akun @adam tidak dapat dihapus.';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_protect_super_admin_delete on public.profiles;
create trigger trg_protect_super_admin_delete
  before delete on public.profiles
  for each row execute procedure public.protect_super_admin_delete();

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

-- Tabel Reading History (dengan last_page_number untuk resume akurat)
create table if not exists public.reading_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  manga_slug text not null,
  manga_title text not null,
  manga_thumb text,
  last_chapter_endpoint text not null,
  last_chapter_title text not null,
  last_page_number integer not null default 1,
  scroll_percent smallint not null default 0 check (scroll_percent >= 0 and scroll_percent <= 100),
  read_chapters jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, manga_slug)
);

alter table public.reading_history
  add column if not exists last_page_number integer not null default 1;

-- Tabel Preferensi Reader
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reader_width text not null default '800px' check (reader_width in ('fit', '800px', '1000px')),
  reader_theme text not null default 'dark' check (reader_theme in ('dark', 'paper')),
  updated_at timestamptz not null default now()
);

-- Tabel Pengumuman Global
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  announcement_text text not null default '',
  announcement_active boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, announcement_text, announcement_active)
values (1, '', false)
on conflict (id) do nothing;

-- Tabel Pilihan Staff/Admin (Featured Manga)
create table if not exists public.featured_manga (
  manga_slug text primary key,
  manga_title text not null,
  manga_thumb text,
  manga_type text default 'Manga',
  note text default '',
  created_at timestamptz not null default now()
);

-- Tabel Komentar Komunitas per Komik
create table if not exists public.manga_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  manga_slug text not null,
  manga_title text not null default '',
  content text not null check (char_length(trim(content)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists idx_manga_comments_slug on public.manga_comments(manga_slug, created_at desc);

-- Tabel Rating Komunitas (1 - 10)
create table if not exists public.manga_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  manga_slug text not null,
  score smallint not null check (score between 1 and 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, manga_slug)
);

create index if not exists idx_manga_ratings_slug on public.manga_ratings(manga_slug);

-- RPC: Catat chapter selesai dibaca (dengan Anti-Cheat Cooldown 12 detik)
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
  v_last_completed timestamptz;
  v_can_increment boolean := false;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select last_chapter_completed_at, chapters_read_count
  into v_last_completed, v_new_count
  from public.profiles
  where id = v_user_id;

  if v_last_completed is null or (now() - v_last_completed) >= interval '12 seconds' then
    v_can_increment := true;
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

    if v_can_increment then
      perform set_config('app.bypass_score_guard', 'true', true);
      update public.profiles
      set chapters_read_count = chapters_read_count + 1,
          last_chapter_completed_at = now(),
          updated_at = now()
      where id = v_user_id
      returning chapters_read_count into v_new_count;
    end if;

    return coalesce(v_new_count, 0);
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

    if v_can_increment then
      perform set_config('app.bypass_score_guard', 'true', true);
      update public.profiles
      set chapters_read_count = chapters_read_count + 1,
          last_chapter_completed_at = now(),
          updated_at = now()
      where id = v_user_id
      returning chapters_read_count into v_new_count;
    end if;

    return coalesce(v_new_count, 0);
  end if;

  return coalesce(v_new_count, 0);
end;
$$;

-- RPC KHUSUS SUPER ADMIN (@adam): Angkat atau Cabut Status Admin User Lain
create or replace function public.super_admin_set_role(
  p_target_user_id uuid,
  p_new_role text
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_target_role text;
  v_target_username text;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'super_admin'
  ) then
    raise exception 'Akses ditolak: hanya Super Admin (@adam) yang dapat mengubah role.';
  end if;

  if p_new_role not in ('user', 'admin') then
    raise exception 'Role target hanya boleh user atau admin.';
  end if;

  select role, username into v_target_role, v_target_username
  from public.profiles
  where id = p_target_user_id;

  if v_target_role is null then
    raise exception 'User tidak ditemukan.';
  end if;

  if v_target_role = 'super_admin' or v_target_username = 'adam' or p_target_user_id = auth.uid() then
    raise exception 'Immutable Super Admin: status @adam tidak dapat diubah.';
  end if;

  perform set_config('app.bypass_role_guard', 'true', true);
  update public.profiles
  set role = p_new_role, updated_at = now()
  where id = p_target_user_id;
end;
$$;

-- RPC KHUSUS SUPER ADMIN (@adam): Reset Skor Cheater ke 0
create or replace function public.super_admin_reset_chapters(
  p_target_user_id uuid
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_target_role text;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'super_admin'
  ) then
    raise exception 'Akses ditolak: khusus Super Admin.';
  end if;

  select role into v_target_role from public.profiles where id = p_target_user_id;
  if v_target_role = 'super_admin' then
    raise exception 'Tidak dapat mereset akun Super Admin.';
  end if;

  perform set_config('app.bypass_score_guard', 'true', true);
  update public.profiles
  set chapters_read_count = 0, updated_at = now()
  where id = p_target_user_id;
end;
$$;

-- RPC STAFF (SUPER ADMIN & ADMIN): Hapus Akun Spam (Tidak bisa menyentuh Super Admin)
create or replace function public.staff_remove_profile(
  p_target_user_id uuid
)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_caller_role text;
  v_target_role text;
  v_target_username text;
begin
  select role into v_caller_role from public.profiles where id = auth.uid();
  if v_caller_role not in ('admin', 'super_admin') then
    raise exception 'Akses ditolak: khusus Staff/Admin.';
  end if;

  select role, username into v_target_role, v_target_username
  from public.profiles where id = p_target_user_id;

  if v_target_role = 'super_admin' or v_target_username = 'adam' then
    raise exception 'Immutable Super Admin: akun @adam tidak dapat digugat.';
  end if;

  if v_caller_role = 'admin' and v_target_role = 'admin' then
    raise exception 'Admin tidak dapat menghapus sesama Admin.';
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

grant select on public.manga_comments to anon, authenticated;
grant insert, delete on public.manga_comments to authenticated;

grant select on public.manga_ratings to anon, authenticated;
grant insert, update, delete on public.manga_ratings to authenticated;

grant execute on function public.record_chapter_completion(text, text, text, text, text) to authenticated;
grant execute on function public.super_admin_set_role(uuid, text) to authenticated;
grant execute on function public.super_admin_reset_chapters(uuid) to authenticated;
grant execute on function public.staff_remove_profile(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.user_bookmarks enable row level security;
alter table public.reading_history enable row level security;
alter table public.user_preferences enable row level security;
alter table public.site_settings enable row level security;
alter table public.featured_manga enable row level security;
alter table public.manga_comments enable row level security;
alter table public.manga_ratings enable row level security;

drop policy if exists "Profiles dapat dilihat publik untuk leaderboard" on public.profiles;
create policy "Profiles dapat dilihat publik untuk leaderboard"
  on public.profiles for select using (true);

drop policy if exists "User dapat membuat profil sendiri" on public.profiles;
create policy "User dapat membuat profil sendiri"
  on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "User dapat mengupdate profil sendiri" on public.profiles;
create policy "User dapat mengupdate profil sendiri"
  on public.profiles for update
  using (auth.uid() = id)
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
  on public.site_settings for select using (true);

drop policy if exists "Staff kelola site_settings" on public.site_settings;
drop policy if exists "Admin kelola site_settings" on public.site_settings;
create policy "Staff kelola site_settings"
  on public.site_settings for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'super_admin')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'super_admin')
    )
  );

drop policy if exists "Publik baca featured_manga" on public.featured_manga;
create policy "Publik baca featured_manga"
  on public.featured_manga for select using (true);

drop policy if exists "Staff kelola featured_manga" on public.featured_manga;
drop policy if exists "Admin kelola featured_manga" on public.featured_manga;
create policy "Staff kelola featured_manga"
  on public.featured_manga for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'super_admin')
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'super_admin')
    )
  );

drop policy if exists "Publik baca komentar" on public.manga_comments;
create policy "Publik baca komentar"
  on public.manga_comments for select using (true);

drop policy if exists "User kirim komentar" on public.manga_comments;
create policy "User kirim komentar"
  on public.manga_comments for insert
  with check (auth.uid() = user_id);

drop policy if exists "User atau Staff hapus komentar" on public.manga_comments;
create policy "User atau Staff hapus komentar"
  on public.manga_comments for delete
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('admin', 'super_admin')
    )
  );

drop policy if exists "Publik baca rating" on public.manga_ratings;
create policy "Publik baca rating"
  on public.manga_ratings for select using (true);

drop policy if exists "User kelola rating sendiri" on public.manga_ratings;
create policy "User kelola rating sendiri"
  on public.manga_ratings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Storage Bucket Avatars
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "Avatar publik dapat dibaca siapa saja" on storage.objects;
create policy "Avatar publik dapat dibaca siapa saja"
  on storage.objects for select using (bucket_id = 'avatars');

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
