# reader.adamsnyder.my.id

Web Manga & Manhwa Reader minimalis seirama dengan `adamHub`, dilengkapi **Cloudflare Edge Proxy** (anti-403 CORS MangaDex) dan **Supabase** (Auth, Cloud Library, Custom Profile/Avatar, & Leaderboard).

## Setup Database Supabase

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** → **New Query**, lalu copy-paste seluruh isi file **`supabase_schema.sql`** dan klik **Run**.
3. Ambil `Project URL` dan `Publishable key` dari **Project Settings → API Keys**.

## Deploy ke Cloudflare Workers & Pages

1. Push isi repository ini ke GitHub.
2. Di Cloudflare Dashboard → masuk ke project **`adam-reader`** → **Settings → Build → Variables and secrets**:
   - `VITE_SUPABASE_URL` = Project URL Supabase
   - `VITE_SUPABASE_ANON_KEY` = Publishable key (`sb_publishable_...`)
3. Trigger **Retry deployment** dan sambungkan custom domain `reader.adamsnyder.my.id`.
