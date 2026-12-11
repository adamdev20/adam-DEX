const API = 'https://api.mangadex.org';
const COVER = 'https://uploads.mangadex.org/covers';

async function request(url, signal) {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    let detail = '';
    try { detail = (await response.json())?.errors?.[0]?.detail || ''; } catch {}
    throw new Error(detail || `MangaDex request failed (${response.status})`);
  }
  return response.json();
}

const coverFrom = (manga, size = '256') => {
  const rel = manga.relationships?.find((item) => item.type === 'cover_art');
  const file = rel?.attributes?.fileName;
  return file ? `${COVER}/${manga.id}/${file}.${size}.jpg` : null;
};
const localized = (obj, preferred = 'en') => obj?.[preferred] || obj?.en || Object.values(obj || {})[0] || '';
const toManga = (m) => ({
  id: m.id,
  title: localized(m.attributes?.title),
  description: localized(m.attributes?.description),
  status: m.attributes?.status || 'unknown',
  year: m.attributes?.year || null,
  contentRating: m.attributes?.contentRating || 'safe',
  cover: coverFrom(m),
  tags: (m.attributes?.tags || []).map((t) => ({ id: t.id, name: localized(t.attributes?.name) })),
  authors: (m.relationships || []).filter((r) => ['author', 'artist'].includes(r.type)).map((r) => ({ id: r.id, name: r.attributes?.name || 'Contributor', role: r.type })),
});

function mangaParams({ limit = 24, offset = 0, title, order = 'followedCount', languages = ['en', 'id'] } = {}) {
  const p = new URLSearchParams();
  p.set('limit', String(limit)); p.set('offset', String(offset));
  p.set('includes[]', 'cover_art');
  p.set('originalLanguage[]', 'ja');
  languages.forEach((l) => p.append('availableTranslatedLanguage[]', l));
  p.set('hasAvailableChapters', 'true');
  p.append('contentRating[]', 'safe');
  p.set(`order[${order}]`, 'desc');
  if (title) p.set('title', title);
  return p;
}

export async function getMangaList(options = {}, signal) {
  const params = mangaParams(options);
  const data = await request(`${API}/manga?${params}`, signal);
  return { total: data.total || 0, mangas: (data.data || []).map(toManga) };
}

export async function getMangaDetails(id, signal) {
  const p = new URLSearchParams();
  ['author', 'artist', 'cover_art'].forEach((x) => p.append('includes[]', x));
  const data = await request(`${API}/manga/${encodeURIComponent(id)}?${p}`, signal);
  const manga = toManga(data.data);
  try {
    const stats = await request(`${API}/statistics/manga/${encodeURIComponent(id)}`, signal);
    const item = stats.statistics?.[id];
    manga.rating = item?.rating?.average ?? null;
    manga.follows = item?.follows ?? null;
  } catch { manga.rating = null; manga.follows = null; }
  return manga;
}

export async function getChapters(id, languages = ['en', 'id'], signal) {
  const p = new URLSearchParams();
  languages.forEach((l) => p.append('translatedLanguage[]', l));
  p.set('limit', '500'); p.set('order[chapter]', 'desc');
  p.set('includes[]', 'scanlation_group');
  p.set('includeUnavailable', '0'); p.set('includeEmptyPages', '0'); p.set('includeExternalUrl', '0');
  const data = await request(`${API}/manga/${encodeURIComponent(id)}/feed?${p}`, signal);
  return (data.data || []).filter((c) => !c.attributes?.externalUrl && !c.attributes?.isUnavailable && Number(c.attributes?.pages) > 0).map((c) => ({
    id: c.id, chapter: c.attributes?.chapter || '?', title: c.attributes?.title || '', volume: c.attributes?.volume,
    pages: c.attributes?.pages || 0, language: c.attributes?.translatedLanguage || '',
    publishedAt: c.attributes?.publishAt || c.attributes?.createdAt,
    groups: (c.relationships || []).filter((r) => r.type === 'scanlation_group').map((r) => r.attributes?.name || 'Scanlation group'),
  }));
}

export async function getChapterPages(chapterId, signal) {
  const data = await request(`${API}/at-home/server/${encodeURIComponent(chapterId)}`, signal);
  const chapter = data.chapter;
  const base = data.baseUrl;
  const hash = chapter?.hash;
  const files = chapter?.dataSaver?.length ? chapter.dataSaver : chapter?.data || [];
  if (!base || !hash || !files.length) throw new Error('No readable pages were returned for this chapter.');
  return files.map((file) => `${base}/data-saver/${hash}/${file}`);
}

export async function searchTags(signal) {
  const data = await request(`${API}/manga/tag`, signal);
  return (data.data || []).map((tag) => ({ id: tag.id, name: localized(tag.attributes?.name) })).sort((a, b) => a.name.localeCompare(b.name));
}
