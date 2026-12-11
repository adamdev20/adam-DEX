# adamDEX v2.0 — reader.adamsnyder.my.id

Minimalist Editorial Manga & Manhwa Reader dengan **Super Admin (`@adam`) Immutable Role System**, **Next-Gen Reader (Strip / RTL / LTR + Auto-Scroll + Page Resume)**, **Komunitas**, dan **PWA**.

## Setup Database & Super Admin di Supabase

1. Buka **SQL Editor** → **New Query** di project Supabase kamu.
2. Copy-paste seluruh isi file **`supabase_schema.sql`** lalu klik **Run**.
3. Akun dengan username **`adam`** otomatis diangkat menjadi **`super_admin`** dan terkunci secara permanen di database. Jika kamu baru mendaftarkan `@adam` setelah menjalankan SQL tersebut, jalankan satu baris ini di SQL Editor:
   ```sql
   update public.profiles set role = 'super_admin' where username = 'adam';
   ```
