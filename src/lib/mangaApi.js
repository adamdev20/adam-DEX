/**
 * adamDEX MangaDex Client Adapter v1.5
 * - Cloudflare Edge Proxy (/api/md & /api/img)
 * - Paginasi penuh feed chapter (hingga 2000+ chapter) + pengurutan numerik akurat
 * - Pembersih sinopsis (Markdown, BBCode, HTML entity, link spam, trailer notes)
 * - Ekstraksi manga_id otomatis di getChapterPages agar direct link selalu terhubung
 */

const MD_PROXY_BASE = '/api/md';
const UPLOADS_BASE = 'https://uploads.mangadex.org';
const CONTENT_RATINGS = ['safe', 'suggestive', 'erotica'];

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
  if (import.meta.env.PROD && rawUrl.startsWith('http')) {
    return `/api/img?url=${encodeURIComponent(rawUrl)}`;
  }
  return rawUrl;
}

/**
 * Membersihkan deskripsi MangaDex dari Markdown, BBCode, HTML entity,
 * garis pemisah, serta blok tautan/catatan eksternal.
 */
export function sanitizeSynopsis(raw = '') {
  if (!raw || typeof raw !== 'string') return '';

  let text = raw
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?p>/gi, '\n');

  // Potong bagian catatan/tautan setelah pemisah horizontal (---, ***, ___)
  const dividerMatch = text.search(/\n\s*(?:---|\*\*\*|___)\s*\n/);
  if (dividerMatch > 60) {
    text = text.slice(0, dividerMatch);
  }

  // Hapus tag BBCode: [b], [i], [u], [url=...], [spoiler], dll.
  text = text
    .replace(/\[url=([^\]]+)\](.*?)\[\/url\]/gis, '$2')
    .replace(/\[\/?(?:b|i|u|s|center|quote|code|spoiler|list|\*)\]/gi, '');

  // Ubah Markdown link [Label](https://...) menjadi Label saja
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1');

  // Hapus simbol Markdown bold/italic/heading/blockquote
  text = text
    .replace(/(\*\*\*|___)(.*?)\1/g, '$2')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|$|[.,!?])/g, '$1$2')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '');

  // Saring baris sampah (URL mentah atau label link eksternal)
  const cleanedLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return true;
      if (/^https?:\/\/\S+$/i.test(line)) return false;
      if (
        /^(official raw|official english|official indonesian|english|indonesian|raw|links?|note|tl note|alt titles?)\s*:?\s*$/i.test(
          line
        )
      ) {
        return false;
      }
      return true;
    });

  return cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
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
  return (
    t[lang] ||
    t.id ||
    t.en ||
    t['ja-ro'] ||
    t['ko-ro'] ||
    Object.values(t)[0] ||
    'Untitled'
  ).trim();
}

function extractAltTitle(attr = {}, primaryTitle = '') {
  const alts = Array.isArray(attr.altTitles) ? attr.altTitles : [];
  for (const key of ['en', 'ja-ro', 'ko-ro', 'id']) {
    const found = alts.find((obj) => obj[key] && obj[key] !== primaryTitle);
    if (found) return found[key];
  }
  return '';
}

function extractSynopsis(attr = {}, lang = 'id') {
  const d = attr.description || {};
  const raw = d[lang] || d.id || d.en || d['ja-ro'] || '';
  return sanitizeSynopsis(raw);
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
  const lastCh = attr.lastChapter
    ? `Ch. ${attr.lastChapter}`
    : (attr.status || '').toUpperCase();
  return {
    endpoint: manga.id,
    title: extractTitle(attr, lang),
    thumb: extractCoverUrl(manga),
    type: mapOriginalLangToType(attr.originalLanguage),
    chapter: lastCh,
    status: (attr.status || '').toLowerCase(),
  };
}

export async function getMangaList(tab = 'latest', page = 1, lang = 'id') {
  const limit = 20;
  const offset = (Math.max(1, page) - 1) * limit;

  const params = {
    limit,
    offset,
    'includes[]': ['cover_art'],
    'contentRating[]': CONTENT_RATINGS,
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
  const items = Array.isArray(res?.data)
    ? res.data.map((m) => mapMangaCard(m, lang))
    : [];
  return { manga_list: items };
}

export async function searchManga(query, lang = 'id') {
  const res = await fetchMd('/manga', {
    title: query.trim(),
    limit: 24,
    'includes[]': ['cover_art'],
    'contentRating[]': CONTENT_RATINGS,
    'order[relevance]': 'desc',
  });
  const items = Array.isArray(res?.data)
    ? res.data.map((m) => mapMangaCard(m, lang))
    : [];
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
    'contentRating[]': CONTENT_RATINGS,
    'availableTranslatedLanguage[]': [lang],
    hasAvailableChapters: 'true',
    'order[followedCount]': 'desc',
  });
  const items = Array.isArray(res?.data)
    ? res.data.map((m) => mapMangaCard(m, lang))
    : [];
  return { manga_list: items };
}

/**
 * Mengambil seluruh daftar chapter untuk bahasa tertentu dengan paginasi otomatis
 * + pengurutan numerik yang presisi (termasuk chapter desimal seperti 10.5).
 */
async function fetchAllFeedChapters(mangaId, lang) {
  const limit = 500;
  const baseParams = {
    limit,
    offset: 0,
    'translatedLanguage[]': [lang],
    'order[chapter]': 'desc',
    'contentRating[]': CONTENT_RATINGS,
    'includes[]': ['scanlation_group'],
  };

  const firstRes = await fetchMd(`/manga/${mangaId}/feed`, baseParams);
  let allRaw = Array.isArray(firstRes?.data) ? [...firstRes.data] : [];
  const total = typeof firstRes?.total === 'number' ? firstRes.total : allRaw.length;

  if (total > limit) {
    const maxTotal = Math.min(total, 2000);
    const extraOffsets = [];
    for (let off = limit; off < maxTotal; off += limit) {
      extraOffsets.push(off);
    }

    const extraResponses = await Promise.all(
      extraOffsets.map((off) =>
        fetchMd(`/manga/${mangaId}/feed`, { ...baseParams, offset: off }).catch(
          () => null
        )
      )
    );

    for (const r of extraResponses) {
      if (Array.isArray(r?.data)) {
        allRaw = allRaw.concat(r.data);
      }
    }
  }

  const mapped = allRaw
    .filter((ch) => !ch.attributes?.externalUrl && (ch.attributes?.pages ?? 0) > 0)
    .map((ch) => {
      const cAttr = ch.attributes || {};
      const chRaw = cAttr.chapter;
      const numericOrder =
        chRaw !== null && chRaw !== undefined && chRaw !== ''
          ? parseFloat(chRaw)
          : -1;
      const chNum = chRaw ? `Ch. ${chRaw}` : 'Oneshot';
      const subTitle = cAttr.title ? ` — ${cAttr.title}` : '';
      const rels = Array.isArray(ch.relationships) ? ch.relationships : [];
      const groupRel = rels.find((r) => r.type === 'scanlation_group');
      const groupName = groupRel?.attributes?.name || '';
      const publishTimestamp = cAttr.publishAt
        ? new Date(cAttr.publishAt).getTime()
        : 0;
      const publishDate = cAttr.publishAt
        ? new Date(cAttr.publishAt).toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })
        : '';

      return {
        chapter_title: `${chNum}${subTitle}`,
        chapter_num: chRaw ?? '0',
        numeric_order: Number.isNaN(numericOrder) ? -1 : numericOrder,
        chapter_endpoint: ch.id,
        group_name: groupName,
        publish_date: publishDate,
        publish_ts: publishTimestamp,
        pages_count: cAttr.pages || 0,
      };
    });

  // Urutkan descending berdasarkan angka chapter agar Ch. 10.5 berada tepat di atas Ch. 10
  mapped.sort((a, b) => {
    if (b.numeric_order !== a.numeric_order) {
      return b.numeric_order - a.numeric_order;
    }
    return b.publish_ts - a.publish_ts;
  });

  return mapped;
}

export async function getMangaDetail(mangaId, lang = 'id') {
  const id = cleanSlug(mangaId);
  const altLang = lang === 'id' ? 'en' : 'id';

  const [mangaRes, primaryChapters, altCountRes] = await Promise.all([
    fetchMd(`/manga/${id}`, {
      'includes[]': ['cover_art', 'author', 'artist'],
    }),
    fetchAllFeedChapters(id, lang),
    fetchMd(`/manga/${id}/feed`, {
      limit: 1,
      'translatedLanguage[]': [altLang],
      'contentRating[]': CONTENT_RATINGS,
    }).catch(() => null),
  ]);

  const manga = mangaRes?.data;
  if (!manga) throw new Error('Detail komik tidak ditemukan.');

  const attr = manga.attributes || {};
  const rels = Array.isArray(manga.relationships) ? manga.relationships : [];
  const authors = [
    ...new Set(
      rels
        .filter((r) => r.type === 'author' || r.type === 'artist')
        .map((r) => r.attributes?.name)
        .filter(Boolean)
    ),
  ].join(', ');

  const genres = (attr.tags || [])
    .filter((t) => t.attributes?.group === 'genre' || t.attributes?.group === 'theme')
    .slice(0, 12)
    .map((t) => ({
      genre_name: t.attributes?.name?.en || '',
    }));

  const primaryTitle = extractTitle(attr, lang);
  const altTitle = extractAltTitle(attr, primaryTitle);
  const altChaptersTotal =
    typeof altCountRes?.total === 'number' ? altCountRes.total : 0;

  return {
    title: primaryTitle,
    alt_title: altTitle,
    thumb: extractCoverUrl(manga),
    type: mapOriginalLangToType(attr.originalLanguage),
    author: authors || '-',
    status: (attr.status || '-').toUpperCase(),
    year: attr.year || null,
    synopsis: extractSynopsis(attr, lang),
    genre_list: genres,
    chapter: primaryChapters,
    alt_lang: altLang,
    alt_chapters_count: altChaptersTotal,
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
  const dataFiles = Array.isArray(atHomeRes?.chapter?.data)
    ? atHomeRes.chapter.data
    : [];
  const saverFiles = Array.isArray(atHomeRes?.chapter?.dataSaver)
    ? atHomeRes.chapter.dataSaver
    : [];

  const useData = dataFiles.length > 0;
  const files = useData ? dataFiles : saverFiles;
  const folder = useData ? 'data' : 'data-saver';

  const pages = files.map((file, idx) => {
    const directUrl = `${baseUrl}/${folder}/${hash}/${file}`;
    const saverFile = saverFiles[idx];
    const saverDirectUrl = saverFile
      ? `${baseUrl}/data-saver/${hash}/${saverFile}`
      : directUrl;

    return {
      chapter_image_link: directUrl,
      saver_direct_link: saverDirectUrl,
      proxy_fallback_link: proxyImageUrl(saverDirectUrl),
      image_number: idx + 1,
    };
  });

  const cData = chapterRes?.data;
  const cAttr = cData?.attributes || {};
  const rels = Array.isArray(cData?.relationships) ? cData.relationships : [];
  const mangaRel = rels.find((r) => r.type === 'manga');

  const chNum = cAttr.chapter ? `Ch. ${cAttr.chapter}` : 'Chapter';
  const chTitle = cAttr.title ? ` — ${cAttr.title}` : '';

  return {
    chapter_name: `${chNum}${chTitle}`,
    manga_id: mangaRel?.id || '',
    translated_lang: cAttr.translatedLanguage || '',
    chapter_image: pages,
  };
}
