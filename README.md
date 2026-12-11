# adamDEX v1.6 — reader.adamsnyder.my.id

Web Manga & Manhwa Reader minimalis Dark Noir seirama dengan `adamHub`, dilengkapi **Cloudflare Edge Proxy**, **Supabase Cloud Sync**, **Leaderboard**, dan **Admin Console** khusus `@adam`.

## Setup Database & Admin Role di Supabase

1. Buka **SQL Editor** → **New Query** di project Supabase kamu.
2. Copy-paste seluruh isi file **`supabase_schema.sql`** lalu klik **Run**.
3. Jika kamu mendaftarkan akun `@adam` setelah menjalankan SQL tersebut, jalankan perintah ini di SQL Editor untuk mengangkat akun tersebut menjadi Admin:
   ```sql
   update public.profiles set role = 'admin' where username = 'adam';
   ```
