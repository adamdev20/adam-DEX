/**
 * MangaDex Client Adapter via Same-Origin Cloudflare Edge Proxy (/api/md)
 * Menghindari error 403 CORS / Origin block dari browser.
 */

const MD_PROXY_BASE = '/api/md';
const UPLOADS_BASE = 'https://uploads.mangadex.org';

export const API_BASE_URL = MD_PROXY_BASE;
export const isMangaApiConfigured = true;

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

export function cleanSlug(raw = '') {
  return String(raw).replace(/^\/+|\/+$/g, '');
}

export function proxyImageUrl(rawUrl = '') {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('/api/img')) return rawUrl;
  // Di production (Cloudflare Worker), proxy gambar agar bebas hotlink block
  if (import.meta.env.PROD && rawUrl.startsWith('https://')) {
    return `/api/img?url=${encodeURIComponent(rawUrl)}`;
  }
  return rawUrl;
}

async function fetchMd(path, paramsObj = null) {
  const url = new URL(`${MD_PROXY_BASE}${path}`, window.location.origin);
  if (paramsObj) {
    for (const [key, val] of Object.entries(paramsObj)) {
      if (Array.isArray(val)) {
        val.forEach((v) => url.searchParams.append(key, v));
      } else if (val !== undefined && val !== null && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }
  }

  const fullUrl = url.toString();
  const cached = cache.get(fullUrl);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const response = await fetch(fullUrl, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`MangaDex API Error (${response.status}): Gagal memuat data.`);
  }

  const data = await response.json();
  cache.set(fullUrl, { data, timestamp: Date.now() });
  return data;
}

function extractTitle(attr = {}, lang = 'id') {
  const t = attr.title || {};
  return t[lang] || t.id || t.en || t['ja-ro'] || Object.values(t)[0] || 'Untitled';
}

function extractSynopsis(attr = {}, lang = 'id') {
  const d = attr.description || {};
  return d[lang] || d.id || d.en || Object.values(d)[0] || '';
}

function extractCoverUrl(manga) {
  const rels = Array.isArray(manga?.relationships) ? manga.relationships : [];
  const coverRel = rels.find((r) => r.type === 'cover_art');
  const fileName = coverRel?.attributes?.fileName;
  if (!fileName) return '';
  return proxyImageUrl(`${UPLOADS_BASE}/covers/${manga.id}/${fileName}.512.jpg`);
}

function mapOriginalLangToType(lang) {
  if (lang === 'ko') return 'Manhwa';
  if (lang === 'zh' || lang === 'zh-hk') return 'Manhua';
  return 'Manga';
}

function mapMangaCard(manga, lang = 'id') {
  const attr = manga.attributes || {};
  const lastCh = attr.lastChapter ? `Ch. ${attr.lastChapter}` : (attr.status || '').toUpperCase();
  return {
    endpoint: manga.id,
    title: extractTitle(attr, lang),
    thumb: extractCoverUrl(manga),
    type: mapOriginalLangToType(attr.originalLanguage),
    chapter: lastCh,
  };
}

export async function getMangaList(tab = 'latest', page = 1, lang = 'id') {
  const limit = 20;
  const offset = (Math.max(1, page) - 1) * limit;

  const params = {
    limit,
    offset,
    'includes[]': ['cover_art'],
    'contentRating[]': ['safe', 'suggestive'],
    'availableTranslatedLanguage[]': [lang],
    hasAvailableChapters: 'true',
  };

  if (tab === 'popular') {
    params['order[followedCount]'] = 'desc';
  } else if (tab === 'manhwa') {
    params['originalLanguage[]'] = ['ko'];
    params['order[followedCount]'] = 'desc';
  } else if (tab === 'manhua') {
    params['originalLanguage[]'] = ['zh', 'zh-hk'];
    params['order[followedCount]'] = 'desc';
  } else {
    params['order[latestUploadedChapter]'] = 'desc';
  }

  const res = await fetchMd('/manga', params);
  const items = Array.isArray(res?.data) ? res.data.map((m) => mapMangaCard(m, lang)) : [];
  return { manga_list: items };
}

export async function searchManga(query, lang = 'id') {
  const res = await fetchMd('/manga', {
    title: query.trim(),
    limit: 20,
    'includes[]': ['cover_art'],
    'contentRating[]': ['safe', 'suggestive'],
    'order[relevance]': 'desc',
  });
  const items = Array.isArray(res?.data) ? res.data.map((m) => mapMangaCard(m, lang)) : [];
  return { manga_list: items };
}

export async function getGenres() {
  const res = await fetchMd('/manga/tag');
  const tags = Array.isArray(res?.data) ? res.data : [];
  const genres = tags
    .filter((t) => t.attributes?.group === 'genre')
    .map((t) => ({
      genre_name: t.attributes?.name?.en || 'Genre',
      endpoint: t.id,
    }))
    .sort((a, b) => a.genre_name.localeCompare(b.genre_name));

  return { list_genre: genres };
}

export async function getMangaByGenre(genreId, page = 1, lang = 'id') {
  const limit = 20;
  const offset = (Math.max(1, page) - 1) * limit;

  const res = await fetchMd('/manga', {
    'includedTags[]': [cleanSlug(genreId)],
    limit,
    offset,
    'includes[]': ['cover_art'],
    'contentRating[]': ['safe', 'suggestive'],
    'availableTranslatedLanguage[]': [lang],
    'order[followedCount]': 'desc',
  });
  const items = Array.isArray(res?.data) ? res.data.map((m) => mapMangaCard(m, lang)) : [];
  return { manga_list: items };
}

export async function getMangaDetail(mangaId, lang = 'id') {
  const id = cleanSlug(mangaId);

  const [mangaRes, feedRes] = await Promise.all([
    fetchMd(`/manga/${id}`, {
      'includes[]': ['cover_art', 'author'],
    }),
    fetchMd(`/manga/${id}/feed`, {
      limit: 500,
      'translatedLanguage[]': [lang],
      'order[chapter]': 'desc',
      'contentRating[]': ['safe', 'suggestive'],
    }),
  ]);

  const manga = mangaRes?.data;
  if (!manga) throw new Error('Detail komik tidak ditemukan.');

  const attr = manga.attributes || {};
  const rels = Array.isArray(manga.relationships) ? manga.relationships : [];
  const authors = rels
    .filter((r) => r.type === 'author')
    .map((r) => r.attributes?.name)
    .filter(Boolean)
    .join(', ');

  const genres = (attr.tags || [])
    .filter((t) => t.attributes?.group === 'genre')
    .map((t) => ({
      genre_name: t.attributes?.name?.en || '',
    }));

  const rawChapters = Array.isArray(feedRes?.data) ? feedRes.data : [];
  const chapters = rawChapters
    .filter((ch) => !ch.attributes?.externalUrl && (ch.attributes?.pages ?? 0) > 0)
    .map((ch) => {
      const cAttr = ch.attributes || {};
      const chNum = cAttr.chapter ? `Ch. ${cAttr.chapter}` : 'Oneshot';
      const subTitle = cAttr.title ? ` — ${cAttr.title}` : '';
      return {
        chapter_title: `${chNum}${subTitle}`,
        chapter_endpoint: ch.id,
      };
    });

  return {
    title: extractTitle(attr, lang),
    thumb: extractCoverUrl(manga),
    type: mapOriginalLangToType(attr.originalLanguage),
    author: authors || '-',
    status: (attr.status || '-').toUpperCase(),
    synopsis: extractSynopsis(attr, lang),
    genre_list: genres,
    chapter: chapters,
  };
}

export async function getChapterPages(chapterId) {
  const id = cleanSlug(chapterId);

  const [atHomeRes, chapterRes] = await Promise.all([
    fetchMd(`/at-home/server/${id}`),
    fetchMd(`/chapter/${id}`).catch(() => null),
  ]);

  const baseUrl = atHomeRes?.baseUrl || UPLOADS_BASE;
  const hash = atHomeRes?.chapter?.hash;
  const files =
    Array.isArray(atHomeRes?.chapter?.data) && atHomeRes.chapter.data.length > 0
      ? atHomeRes.chapter.data
      : atHomeRes?.chapter?.dataSaver || [];

  const folder =
    Array.isArray(atHomeRes?.chapter?.data) && atHomeRes.chapter.data.length > 0
      ? 'data'
      : 'data-saver';

  const pages = files.map((file, idx) => ({
    chapter_image_link: proxyImageUrl(`${baseUrl}/${folder}/${hash}/${file}`),
    image_number: idx + 1,
  }));

  const cAttr = chapterRes?.data?.attributes || {};
  const chNum = cAttr.chapter ? `Ch. ${cAttr.chapter}` : 'Chapter';
  const chTitle = cAttr.title ? ` — ${cAttr.title}` : '';

  return {
    chapter_name: `${chNum}${chTitle}`,
    chapter_image: pages,
  };
}
