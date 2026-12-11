import React, { useEffect, useState } from 'react';
import MangaCard from '../components/MangaCard';
import { useLibrary } from '../context/LibraryContext';
import { useDebounce } from '../hooks/useDebounce';
import {
  cleanSlug,
  getGenres,
  getMangaByGenre,
  getMangaList,
  isMangaApiConfigured,
  searchManga,
} from '../lib/mangaApi';

const TABS = [
  { id: 'latest', label: 'Terbaru' },
  { id: 'popular', label: 'Populer' },
  { id: 'manhwa', label: 'Manhwa' },
  { id: 'manhua', label: 'Manhua' },
];

export default function HomePage({ searchQuery, onNavigate }) {
  const { recentHistory } = useLibrary();
  const debouncedSearch = useDebounce(searchQuery, 450);

  const [activeTab, setActiveTab] = useState('latest');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [genres, setGenres] = useState([]);
  const [page, setPage] = useState(1);

  const [mangaList, setMangaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load daftar genre sekali
  useEffect(() => {
    if (!isMangaApiConfigured) return;
    getGenres()
      .then((res) => {
        const list = res?.list_genre || res?.genres || [];
        if (Array.isArray(list)) setGenres(list);
      })
      .catch(() => {});
  }, []);

  // Load daftar manga (Search / Genre / Tab)
  useEffect(() => {
    let active = true;

    async function load() {
      if (!isMangaApiConfigured) {
        setLoading(false);
        setError(
          'Backend API belum terhubung. Atur VITE_MANGA_API_URL pada file .env atau pengaturan Cloudflare Pages.'
        );
        return;
      }

      setLoading(true);
      setError('');

      try {
        let res;
        if (debouncedSearch.trim()) {
          res = await searchManga(debouncedSearch);
        } else if (selectedGenre) {
          res = await getMangaByGenre(selectedGenre, page);
        } else {
          res = await getMangaList(activeTab, page);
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
  }, [activeTab, selectedGenre, page, debouncedSearch]);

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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Strip Lanjut Baca (Continue Reading) */}
      {!isSearching && recentHistory.length > 0 && (
        <section className="mb-10">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-mono text-xs uppercase tracking-widest text-[#666666]">
              Lanjut Baca
            </h2>
            <a
              href="#/library"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/library');
              }}
              className="font-mono text-xs underline underline-offset-4 hover:bg-[#FFE600] px-1"
            >
              Semua Riwayat →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentHistory.slice(0, 3).map((item) => {
              const ep = cleanSlug(item.last_chapter_endpoint);
              const slug = cleanSlug(item.manga_slug);
              return (
                <div
                  key={slug}
                  className="border-[1.5px] border-[#111111] bg-white p-3 flex items-center gap-3"
                >
                  <a
                    href={`#/manga/${encodeURIComponent(slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`#/manga/${encodeURIComponent(slug)}`);
                    }}
                    className="w-12 h-16 shrink-0 border border-[#111111] bg-[#EAE6DF] overflow-hidden"
                  >
                    {item.manga_thumb && (
                      <img
                        src={item.manga_thumb}
                        alt={item.manga_title}
                        referrerPolicy="no-referrer"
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
                      className="font-sans text-sm font-bold truncate block hover:underline"
                    >
                      {item.manga_title}
                    </a>
                    <div className="font-mono text-xs text-[#666666] truncate mt-0.5">
                      {item.last_chapter_title} ({item.scroll_percent || 0}%)
                    </div>
                    <a
                      href={`#/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(
                          `#/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`
                        );
                      }}
                      className="inline-block mt-1.5 px-2 py-0.5 bg-[#FFE600] border border-[#111111] font-mono text-[11px] font-medium hover:bg-[#111111] hover:text-[#F6F6F4] transition-colors"
                    >
                      Resume →
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter & Category Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-[1.5px] border-[#111111] pb-4 mb-6">
        {isSearching ? (
          <div className="font-mono text-sm">
            Hasil pencarian: <span className="font-bold">"{debouncedSearch}"</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((tab) => {
              const active = !selectedGenre && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`px-3 py-1.5 font-mono text-xs font-medium border-[1.5px] border-[#111111] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FFE600] shadow-brutal-sm'
                      : 'bg-white hover:bg-[#FFE600]/40'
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
          <div className="flex items-center gap-2">
            <label htmlFor="genre-select" className="font-mono text-xs text-[#666666]">
              Genre:
            </label>
            <select
              id="genre-select"
              value={selectedGenre}
              onChange={handleGenreChange}
              className="bg-white border-[1.5px] border-[#111111] px-2.5 py-1.5 font-mono text-xs focus:outline-none"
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
        <div className="border-[1.5px] border-[#111111] bg-[#FFE600] p-5 mb-6 font-mono text-xs sm:text-sm">
          <div className="font-bold mb-1">Koneksi API Bermasalah</div>
          <div>{error}</div>
        </div>
      )}

      {/* Manga Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="border-[1.5px] border-[#111111]/20 bg-white animate-pulse"
            >
              <div className="aspect-[2/3] bg-[#EAE6DF]" />
              <div className="p-3 space-y-2">
                <div className="h-4 bg-[#EAE6DF] w-4/5" />
                <div className="h-3 bg-[#EAE6DF] w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : mangaList.length === 0 && !error ? (
        <div className="border-[1.5px] border-[#111111] bg-white p-10 text-center font-mono text-sm text-[#666666]">
          Tidak ada komik yang ditemukan.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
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
        <div className="mt-10 pt-6 border-t-[1.5px] border-[#111111] flex items-center justify-between font-mono text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-4 py-2 border-[1.5px] border-[#111111] bg-white hover:bg-[#FFE600] disabled:opacity-40 disabled:pointer-events-none"
          >
            ← Prev Page
          </button>

          <span className="font-bold">PAGE {page}</span>

          <button
            type="button"
            onClick={() => {
              setPage((p) => p + 1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-4 py-2 border-[1.5px] border-[#111111] bg-white hover:bg-[#FFE600]"
          >
            Next Page →
          </button>
        </div>
      )}
    </div>
  );
}
