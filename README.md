# reader.adamsnyder.my.id

Web Manga & Manhwa Reader minimalis seirama dengan `adamHub`, terhubung langsung ke **MangaDex Public API** (filter bahasa `ID` / `EN`) dan **Supabase** (Auth, Cloud Library, Custom Profile/Avatar, & Leaderboard).

## Setup Database Supabase

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** → **New Query**, lalu copy-paste seluruh isi file **`supabase_schema.sql`** dan klik **Run**.
3. Ambil `Project URL` dan `anon public key` dari **Settings → API**.

## Deploy ke Cloudflare Pages

1. Push isi repository ini ke GitHub.
2. Buat project baru di **Cloudflare Pages** → **Connect to Git**:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Tambahkan **Environment Variables** (`VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`) di pengaturan Cloudflare Pages.
4. Sambungkan custom domain `reader.adamsnyder.my.id`.
