/**
 * Routes external MangaDex images through our Cloudflare Edge Proxy (/api/img)
 * to eliminate hotlink blocks, CORS issues, and speed up mobile loading.
 */
export function getProxiedImageUrl(originalUrl) {
  if (!originalUrl) return '';
  if (originalUrl.startsWith('/api/img') || originalUrl.startsWith('data:')) {
    return originalUrl;
  }
  return `/api/img?url=${encodeURIComponent(originalUrl)}`;
}

export function buildCoverUrl(mangaId, fileName, size = '512') {
  if (!mangaId || !fileName) return '';
  const suffix = size === 'original' ? '' : `.${size}.jpg`;
  const raw = `https://uploads.mangadex.org/covers/${mangaId}/${fileName}${suffix}`;
  return getProxiedImageUrl(raw);
}
