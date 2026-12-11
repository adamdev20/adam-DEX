# Deploy AdamDEX to Cloudflare Pages

1. Push this project to a GitHub repository.
2. In Cloudflare Dashboard, open **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the AdamDEX repository.
4. Configure:
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `/`
5. Deploy. No environment variables are required.
6. In the Pages project, open **Custom domains** and add `reader.adamsnyder.my.id`.
7. Follow Cloudflare's DNS instructions. If the domain is already on Cloudflare, it can create the needed record.

The included `public/_redirects` file enables SPA fallback for manga detail and reader URLs.
