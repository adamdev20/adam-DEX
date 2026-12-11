/**
 * Client adapter untuk backend febryardiansyah/manga-api
 */

const RAW_BASE_URL = (import.meta.env.VITE_MANGA_API_URL || '').trim();
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');
export const isMangaApiConfigured = Boolean(
  API_BASE_URL && API_BASE_URL.startsWith('http')
);

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit

export function cleanSlug(raw = '') {
  return String(raw).replace(/^\/+|\/+$/g, '');
}

async function fetchApi(path) {
  if (!isMangaApiConfigured) {
    throw new Error(
      'VITE_MANGA_API_URL belum dikonfigurasi di environment variables (.env).'
    );
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const cached = cache.get(url);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`API Error (${response.status}): Gagal memuat data dari server.`);
  }

  const data = await response.json();
  cache.set(url, { data, timestamp: Date.now() });
  return data;
}

export async function getMangaList(tab = 'latest', page = 1) {
  switch (tab) {
    case 'popular':
      return fetchApi(`/api/manga/popular/${page}`);
    case 'manhwa':
      return fetchApi(`/api/manhwa/${page}`);
    case 'manhua':
      return fetchApi(`/api/manhua/${page}`);
    case 'latest':
    default:
      return fetchApi(`/api/manga/page/${page}`);
  }
}

export async function searchManga(query) {
  const q = encodeURIComponent(query.trim());
  return fetchApi(`/api/search/${q}`);
}

export async function getGenres() {
  return fetchApi('/api/genres');
}

export async function getMangaByGenre(genreSlug, page = 1) {
  const slug = cleanSlug(genreSlug);
  return fetchApi(`/api/genres/${slug}/${page}`);
}

export async function getMangaDetail(slug) {
  const clean = cleanSlug(slug);
  return fetchApi(`/api/manga/detail/${clean}`);
}

export async function getChapterPages(chapterEndpoint) {
  const clean = cleanSlug(chapterEndpoint);
  return fetchApi(`/api/chapter/${clean}`);
}
