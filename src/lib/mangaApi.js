import { buildCoverUrl, getProxiedImageUrl } from './imageUtils';

const ALL_RATINGS = ['safe', 'suggestive', 'erotica', 'pornographic'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchJsonWithRetry(url, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url);
    if (res.status === 429 && attempt < retries) {
      await sleep(750 * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      throw new Error(`MangaDex API error (${res.status})`);
    }
    return res.json();
  }
  throw new Error('MangaDex rate limit exceeded');
}

function pickLocalizedTitle(attributes) {
  if (!attributes) return 'Untitled';
  const titles = attributes.title || {};
  const altTitles = attributes.altTitles || [];

  if (titles.en) return titles.en;
  if (titles.id) return titles.id;
  if (titles['ja-ro']) return titles['ja-ro'];

  const enAlt = altTitles.find((t) => t.en)?.en;
  if (enAlt) return enAlt;

  const idAlt = altTitles.find((t) => t.id)?.id;
  if (idAlt) return idAlt;

  const firstKey = Object.keys(titles)[0];
  return firstKey ? titles[firstKey] : 'Untitled';
}

function pickDescription(attributes) {
  const desc = attributes?.description || {};
  return desc.id || desc.en || Object.values(desc)[0] || 'Tidak ada sinopsis.';
}

export function normalizeManga(item) {
  const attr = item?.attributes || {};
  const coverRel = item?.relationships?.find((r) => r.type === 'cover_art');
  const authorRel = item?.relationships?.find((r) => r.type === 'author');
  const fileName = coverRel?.attributes?.fileName;

  const tags = (attr.tags || [])
    .map((t) => t.attributes?.name?.en)
    .filter(Boolean)
    .slice(0, 6);

  return {
    id: item.id,
    title: pickLocalizedTitle(attr),
    description: pickDescription(attr),
    status: attr.status || 'unknown',
    year: attr.year || null,
    contentRating: attr.contentRating || 'safe',
    demographic: attr.publicationDemographic || null,
    author: authorRel?.attributes?.name || 'Unknown Author',
    tags,
    coverUrl: fileName ? buildCoverUrl(item.id, fileName, '512') : '',
    coverSmallUrl: fileName ? buildCoverUrl(item.id, fileName, '256') : '',
  };
}

export async function getPopularManga(limit = 20, offset = 0) {
  const params = new URLSearchParams();
  params.set('limit', String(limit));
  params.set('offset', String(offset));
  params.set('order[followedCount]', 'desc');
  params.set('hasAvailableChapters', 'true');
  params.append('includes[]', 'cover_art');
  params.append('includes[]', 'author');
  ALL_RATINGS.forEach((r) => params.append('contentRating[]', r));

  const json = await fetchJsonWithRetry(`/api/md/manga?${params.toString()}`);
  return (json.data || []).map(normalizeManga);
}

export async function getLatestManga(limit = 20, offset = 0) {
  const params = new URLSearchParams();
  params.set('limit', String(limit));
  params.set('offset', String(offset));
  params.set('order[latestUploadedChapter]', 'desc');
  params.set('hasAvailableChapters', 'true');
  params.append('includes[]', 'cover_art');
  params.append('includes[]', 'author');
  ALL_RATINGS.forEach((r) => params.append('contentRating[]', r));

  const json = await fetchJsonWithRetry(`/api/md/manga?${params.toString()}`);
  return (json.data || []).map(normalizeManga);
}

export async function searchManga(query, limit = 15) {
  if (!query || !query.trim()) return [];
  const params = new URLSearchParams();
  params.set('title', query.trim());
  params.set('limit', String(limit));
  params.set('order[relevance]', 'desc');
  params.append('includes[]', 'cover_art');
  params.append('includes[]', 'author');
  ALL_RATINGS.forEach((r) => params.append('contentRating[]', r));

  const json = await fetchJsonWithRetry(`/api/md/manga?${params.toString()}`);
  return (json.data || []).map(normalizeManga);
}

export async function getMangaByIds(ids = []) {
  if (!ids.length) return [];
  const params = new URLSearchParams();
  params.set('limit', String(Math.min(ids.length, 100)));
  ids.forEach((id) => params.append('ids[]', id));
  params.append('includes[]', 'cover_art');
  params.append('includes[]', 'author');
  ALL_RATINGS.forEach((r) => params.append('contentRating[]', r));

  const json = await fetchJsonWithRetry(`/api/md/manga?${params.toString()}`);
  return (json.data || []).map(normalizeManga);
}

export async function getMangaDetail(mangaId) {
  const params = new URLSearchParams();
  params.append('includes[]', 'cover_art');
  params.append('includes[]', 'author');
  params.append('includes[]', 'artist');

  const json = await fetchJsonWithRetry(`/api/md/manga/${mangaId}?${params.toString()}`);
  return normalizeManga(json.data);
}

/**
 * Fetches ALL readable chapters across paginated MangaDex /feed endpoints.
 * Fixes missing chapters caused by:
 * 1) Strict contentRating filters
 * 2) Offset truncation (>500 chapters)
 * 3) External licensed chapters (pages === 0 / externalUrl !== null)
 * 4) Rate-limit 429 failures during pagination
 */
export async function fetchAllFeedChapters(mangaId, langs = ['id', 'en']) {
  const limit = 500;
  let offset = 0;
  let total = Infinity;
  const rawItems = [];

  while (offset < total) {
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    params.set('order[chapter]', 'asc');
    params.append('includes[]', 'scanlation_group');

    if (langs && langs.length > 0) {
      langs.forEach((lang) => params.append('translatedLanguage[]', lang));
    }

    ALL_RATINGS.forEach((rating) => params.append('contentRating[]', rating));

    const json = await fetchJsonWithRetry(
      `/api/md/manga/${mangaId}/feed?${params.toString()}`
    );

    total = json.total ?? 0;
    const batch = json.data || [];
    rawItems.push(...batch);

    if (batch.length < limit) break;
    offset += limit;
    await sleep(120);
  }

  // Filter out external licensed links & 0-page placeholders
  const validChapters = rawItems
    .filter((item) => {
      const attr = item?.attributes;
      return attr && !attr.externalUrl && Number(attr.pages || 0) > 0;
    })
    .map((item) => {
      const attr = item.attributes;
      const group = item.relationships?.find((r) => r.type === 'scanlation_group');
      const rawCh = attr.chapter ?? '0';
      const parsedNum = parseFloat(rawCh);

      return {
        id: item.id,
        chapter: rawCh,
        chapterNum: Number.isNaN(parsedNum) ? -1 : parsedNum,
        volume: attr.volume || null,
        title: (attr.title || '').trim(),
        lang: attr.translatedLanguage || 'en',
        pages: Number(attr.pages || 0),
        groupName: group?.attributes?.name || 'No Group',
        publishAt: attr.publishAt,
      };
    });

  // Sort numerically (handles 1, 2, 10, 10.5, 11 accurately)
  validChapters.sort((a, b) => {
    if (a.chapterNum !== b.chapterNum) return a.chapterNum - b.chapterNum;
    return new Date(b.publishAt) - new Date(a.publishAt);
  });

  return validChapters;
}

export async function fetchChapterPages(chapterId, dataSaver = false) {
  const json = await fetchJsonWithRetry(`/api/md/at-home/server/${chapterId}`);
  const baseUrl = json.baseUrl;
  const hash = json.chapter?.hash;
  const fileList = dataSaver
    ? json.chapter?.dataSaver || []
    : json.chapter?.data || [];
  const qualitySegment = dataSaver ? 'data-saver' : 'data';

  if (!baseUrl || !hash || fileList.length === 0) {
    throw new Error('Halaman chapter tidak tersedia dari server.');
  }

  return fileList.map((fileName, index) => ({
    index: index + 1,
    url: getProxiedImageUrl(`${baseUrl}/${qualitySegment}/${hash}/${fileName}`),
  }));
}
