# adamDEX v7.0

Minimalist Dark Noir Editorial manga & manhwa reader powered by React, Vite, Tailwind CSS, Supabase, and Cloudflare Workers.

## Key Upgrades in v7.0
- **Complete Chapter Fetching (`src/lib/mangaApi.js` & `worker/index.js`):**
  - Paginates across all MangaDex `/feed` offsets (`limit=500`) with automatic HTTP `429` rate-limit retry.
  - Preserves array parameters (`translatedLanguage[]`, `contentRating[]`) in Cloudflare Worker.
  - Includes `safe`, `suggestive`, `erotica`, and `pornographic` ratings so mature titles never return empty lists.
  - Filters out external licensed links (`externalUrl !== null`) and `0`-page entries, sorted numerically (`10`, `10.5`, `11`).
- **Dark Noir Editorial UI (Anti-AI-Slop):**
  - Solid `#09090B` / `#111113` surfaces with `1px` `#27272A` borders, crisp `Inter` + `JetBrains Mono` typography, and `lucide-react` icons only.
  - Mobile-first layout (`min-h-dvh`, safe-area bottom nav, distraction-free tap-to-toggle reader HUD).
  - Real-time dismissible & expandable editorial `BroadcastBanner`.

## Setup & Deploy
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Run `supabase_schema.sql` in your Supabase SQL Editor.
4. Build and deploy to Cloudflare Workers/Pages:
   ```bash
   npm run build
   npx wrangler deploy
   ```
