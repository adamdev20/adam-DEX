# reader.adamsnyder.my.id

Web Manga & Manhwa Reader minimalis seirama dengan `adamHub`, terhubung dengan backend `febryardiansyah/manga-api` dan **Supabase** (Auth, Cloud Library, Custom Profile/Avatar, & Leaderboard).

## Fitur Utama

- **Guest Access Tanpa Hambatan**: Bebas membaca seluruh komik, menyimpan bookmark lokal (maks. 15 judul), dan melacak riwayat chapter.
- **Account & Cloud Sync (Supabase)**:
  - Migrasi otomatis bookmark & riwayat lokal ke akun saat pertama kali login.
  - Bookmark tanpa batas dengan kategori status (`Reading`, `Plan to Read`, `Completed`, `Dropped`).
  - Auto-resume posisi scroll chapter lintas perangkat.
  - Custom `@username` & upload foto profil (auto-crop & kompres ke WebP 256x256).
- **Leaderboard Anti-Spam**: Peringkat pembaca berdasarkan jumlah chapter unik yang diselesaikan (`scroll >= 85%`).

## Setup Database Supabase

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** → **New Query**, lalu copy-paste seluruh isi file **`supabase_schema.sql`** dan klik **Run**.
3. Ambil `Project URL` dan `anon public key` dari **Settings → API**.

## Setup Lokal

```bash
cp .env.example .env
# Isi VITE_MANGA_API_URL, VITE_SUPABASE_URL, dan VITE_SUPABASE_ANON_KEY

npm install
npm run dev
```

## Deploy ke Cloudflare Pages

1. Push isi repository ini ke GitHub.
2. Buat project baru di **Cloudflare Pages** → **Connect to Git**:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Tambahkan **Environment Variables** (`VITE_MANGA_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) di pengaturan Cloudflare Pages.
4. Sambungkan custom domain `reader.adamsnyder.my.id`.
