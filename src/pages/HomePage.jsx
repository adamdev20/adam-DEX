import React, { useEffect, useRef, useState } from 'react';
import MangaCard from '../components/MangaCard';
import { useLibrary } from '../context/LibraryContext';
import { useDebounce } from '../hooks/useDebounce';
import {
  cleanSlug,
  getGenres,
  getMangaByGenre,
  getMangaList,
  isMangaApiConfigured,
  proxyImageUrl,
  searchManga,
} from '../lib/mangaApi';

const TABS = [
  { id: 'latest', label: 'Update Terbaru' },
  { id: 'popular', label: 'Populer' },
  { id: 'manhwa', label: 'Manhwa' },
  { id: 'manhua', label: 'Manhua' },
];

export default function HomePage({ searchQuery, onNavigate, lang }) {
  const { recentHistory, featuredManga } = useLibrary();
  const debouncedSearch = useDebounce(searchQuery, 450);

  const [activeTab, setActiveTab] = useState('latest');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [genres, setGenres] = useState([]);
  const [page, setPage] = useState(1);

  const [mangaList, setMangaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const prevLangRef = useRef(lang);

  useEffect(() => {
    if (!isMangaApiConfigured) return;
    getGenres()
      .then((res) => {
        const list = res?.list_genre || res?.genres || [];
        if (Array.isArray(list)) setGenres(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;

    let currentPage = page;
    if (prevLangRef.current !== lang) {
      prevLangRef.current = lang;
      currentPage = 1;
      setPage(1);
    }

    async function load() {
      setLoading(true);
      setError('');

      try {
        let res;
        if (debouncedSearch.trim()) {
          res = await searchManga(debouncedSearch, lang);
        } else if (selectedGenre) {
          res = await getMangaByGenre(selectedGenre, currentPage, lang);
        } else {
          res = await getMangaList(activeTab, currentPage, lang);
        }

        if (!active) return;
        const items = res?.manga_list || res?.data || [];
        setMangaList(Array.isArray(items) ? items : []);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Gagal mengambil daftar komik.');
        setMangaList([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [activeTab, selectedGenre, page, debouncedSearch, lang]);

  const handleTabChange = (tabId) => {
    setSelectedGenre('');
    setPage(1);
    setActiveTab(tabId);
  };

  const handleGenreChange = (e) => {
    setSelectedGenre(e.target.value);
    setPage(1);
  };

  const isSearching = Boolean(debouncedSearch.trim());

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
      {/* Strip Pilihan Admin (Curated Featured Manga) */}
      {!isSearching && featuredManga.length > 0 && (
        <section className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-[#0A0A0B]">
                ADMIN PICKS
              </span>
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-white/90">
                Rekomendasi Kurasi
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {featuredManga.map((item) => (
              <MangaCard
                key={item.manga_slug}
                item={{
                  endpoint: item.manga_slug,
                  title: item.manga_title,
                  thumb: item.manga_thumb,
                  type: item.manga_type,
                }}
                badgeText={item.note || 'PILIHAN ADMIN'}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </section>
      )}

      {/* Strip Lanjut Baca */}
      {!isSearching && recentHistory.length > 0 && (
        <section className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#8E8E98]">
              Lanjut Baca
            </h2>
            <a
              href="#/library"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/library');
              }}
              className="font-sans text-xs text-[#8E8E98] hover:text-white transition-colors"
            >
              Lihat semua →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentHistory.slice(0, 3).map((item) => {
              const ep = cleanSlug(item.last_chapter_endpoint);
              const slug = cleanSlug(item.manga_slug);
              return (
                <div
                  key={slug}
                  className="rounded-lg border border-white/[0.08] bg-[#121216] hover:border-white/20 p-3 flex items-center gap-3 transition-colors"
                >
                  <a
                    href={`#/manga/${encodeURIComponent(slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`#/manga/${encodeURIComponent(slug)}`);
                    }}
                    className="w-12 h-16 shrink-0 rounded border border-white/10 bg-[#19191F] overflow-hidden"
                  >
                    {item.manga_thumb && (
                      <img
                        src={proxyImageUrl(item.manga_thumb)}
                        alt={item.manga_title}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </a>

                  <div className="min-w-0 flex-1">
                    <a
                      href={`#/manga/${encodeURIComponent(slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`#/manga/${encodeURIComponent(slug)}`);
                      }}
                      className="font-sans text-sm font-semibold text-white truncate block hover:underline"
                    >
                      {item.manga_title}
                    </a>
                    <div className="font-mono text-xs text-[#8E8E98] truncate mt-0.5">
                      {item.last_chapter_title} · {item.scroll_percent || 0}%
                    </div>
                    <a
                      href={`#/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(
                          `#/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`
                        );
                      }}
                      className="inline-flex items-center gap-1 mt-2 px-2.5 py-1 rounded bg-white text-[#0A0A0B] hover:bg-white/90 font-sans text-[11px] font-semibold transition-colors"
                    >
                      Lanjut baca →
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter & Category Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4 mb-6">
        {isSearching ? (
          <div className="font-sans text-sm text-[#8E8E98]">
            Hasil pencarian untuk{' '}
            <span className="font-semibold text-white">"{debouncedSearch}"</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {TABS.map((tab) => {
              const active = !selectedGenre && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`px-3 py-1.5 rounded-md font-sans text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#0A0A0B] font-semibold'
                      : 'bg-[#121216] text-[#8E8E98] border border-white/[0.08] hover:text-white hover:border-white/20'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Genre Dropdown */}
        {!isSearching && genres.length > 0 && (
          <div className="flex items-center justify-between sm:justify-end gap-2">
            <label htmlFor="genre-select" className="font-sans text-xs text-[#8E8E98]">
              Genre
            </label>
            <select
              id="genre-select"
              value={selectedGenre}
              onChange={handleGenreChange}
              className="flex-1 sm:flex-initial bg-[#121216] border border-white/10 focus:border-white/30 rounded-md px-2.5 py-1.5 font-sans text-xs text-white focus:outline-none"
            >
              <option value="">Semua Genre</option>
              {genres.map((g) => {
                const gSlug = cleanSlug(g.endpoint || g.genre_name);
                return (
                  <option key={gSlug} value={gSlug}>
                    {g.genre_name}
                  </option>
                );
              })}
            </select>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 mb-6 font-sans text-xs sm:text-sm text-red-200">
          <div className="font-semibold mb-0.5">Gagal Memuat Katalog</div>
          <div className="opacity-85">{error}</div>
        </div>
      )}

      {/* Responsive Manga Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-white/[0.06] bg-[#121216] overflow-hidden animate-pulse"
            >
              <div className="aspect-[2/3] bg-[#19191F]" />
              <div className="p-3 space-y-2.5">
                <div className="h-3.5 bg-[#19191F] rounded w-4/5" />
                <div className="h-3 bg-[#19191F] rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : mangaList.length === 0 && !error ? (
        <div className="rounded-lg border border-white/[0.08] bg-[#121216] p-10 sm:p-12 text-center font-sans text-sm text-[#8E8E98]">
          Tidak ada komik Bahasa {lang === 'id' ? 'Indonesia' : 'Inggris'} yang ditemukan.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {mangaList.map((item, idx) => (
            <MangaCard
              key={`${item.endpoint || item.title}-${idx}`}
              item={item}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isSearching && !loading && mangaList.length > 0 && (
        <div className="mt-8 sm:mt-10 pt-5 border-t border-white/[0.08] flex items-center justify-between font-mono text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3.5 sm:px-4 py-2 rounded-md border border-white/15 bg-[#121216] text-white hover:border-white/35 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            ← Prev
          </button>

          <span className="text-[#8E8E98]">Halaman {page}</span>

          <button
            type="button"
            onClick={() => {
              setPage((p) => p + 1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3.5 sm:px-4 py-2 rounded-md border border-white/15 bg-[#121216] text-white hover:border-white/35 transition-colors"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
