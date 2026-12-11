# AdamDEX

A client-side manga discovery and reading app powered by the public MangaDex API. Built as a static Vite + React site for Cloudflare Pages.

## Features
- Manga discovery, search, manga details and chapter lists.
- English and Indonesian chapter filtering (or both).
- Vertical and paged reading layouts.
- Local bookmarks and reading history using browser localStorage.
- Responsive dark/light interface.
- No custom API server, database, or secret environment variables.

## Requirements
- Node.js 20.19+ or 22.12+
- npm

## Development
```bash
npm install
npm run dev
```

## Production build
```bash
npm run build
npm run preview
```

The production output is generated in `dist/`.

## Cloudflare Pages
- Framework preset: **Vite**
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/`
- No environment variables required.

A `public/_redirects` file is included so direct visits to `/manga/:id` and `/read/:mangaId/:chapterId` resolve to the client app.

## API and limitations
- Manga metadata, chapters and page manifests are fetched directly from `https://api.mangadex.org` in the browser.
- Covers and chapter pages load directly from MangaDex's image CDN.
- MangaDex availability, browser CORS policy, network conditions and API rate limits are outside this project's control. If direct browser requests are blocked or rate-limited, a server-side proxy would be required; that would no longer be a fully backend-free deployment.
- Bookmarks, history and preferences are stored only in the current browser profile. They do not sync between devices.
- Only safe-rated manga are requested by default. Respect MangaDex's terms and scanlation group attribution.

## Credits
Manga data and chapter delivery are provided by [MangaDex](https://mangadex.org). This is a non-commercial fan project and is not affiliated with MangaDex.
