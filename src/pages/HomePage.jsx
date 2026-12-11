import React, { useEffect, useRef, useState } from 'react';
import MangaCard from '../components/MangaCard';
import { useLibrary } from '../context/LibraryContext';
import {
  cleanSlug,
  getGenres,
  getMangaCatalog,
  proxyImageUrl,
} from '../lib/mangaApi';

const FORMAT_TABS = [
  { id: 'latest', label: 'Semua' },
  { id: 'manga', label: 'Manga' },
  { id: 'manhwa', label: 'Manhwa' },
  { id: 'manhua', label: 'Manhua' },
];

export default function HomePage({ onNavigate, lang }) {
  const { recentHistory, featuredManga } = useLibrary();

  const [activeTab, setActiveTab] = useState('latest');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('latest');
  const [genres, setGenres] = useState([]);
  const [page, setPage] = useState(1);

  const [mangaList, setMangaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const prevLangRef = useRef(lang);

  useEffect(() => {
    getGenres()
      .then((res) => {
        const list = res?.list_genre || [];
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
        const res = await getMangaCatalog({
          tab: activeTab,
          genreId: selectedGenre,
          statusFilter,
          sortBy,
          page: currentPage,
          lang,
        });

        if (!active) return;
        setMangaList(Array.isArray(res?.manga_list) ? res.manga_list : []);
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
  }, [activeTab, selectedGenre, statusFilter, sortBy, page, lang]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10">
      {/* 1. Kurasi Staff / Admin Picks */}
      {featuredManga.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-[#09090B]">
              CURATED
            </span>
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#8E8E98]">
              Pilihan Editor
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {featuredManga.map((item) => (
              <MangaCard
                key={item.manga_slug}
                item={{
                  endpoint: item.manga_slug,
                  title: item.manga_title,
                  thumb: item.manga_thumb,
                  type: item.manga_type,
                }}
                badgeText={item.note || 'PILIHAN EDITOR'}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </section>
      )}

      {/* 2. Strip Lanjut Baca (Surface Elevation tanpa border soup) */}
      {recentHistory.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#8E8E98]">
              Lanjut Baca
            </h2>
            <a
              href="/library"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/library');
              }}
              className="font-sans text-xs text-[#7E7E8A] hover:text-white transition-colors"
            >
              Semua riwayat →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {recentHistory.slice(0, 3).map((item) => {
              const ep = cleanSlug(item.last_chapter_endpoint);
              const slug = cleanSlug(item.manga_slug);
              return (
                <div
                  key={slug}
                  className="rounded-xl bg-[#111114] hover:bg-[#18181D] p-3 flex items-center gap-3.5 transition-colors"
                >
                  <a
                    href={`/manga/${encodeURIComponent(slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`/manga/${encodeURIComponent(slug)}`);
                    }}
                    className="w-12 h-16 shrink-0 rounded-md bg-[#18181D] overflow-hidden"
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
                      href={`/manga/${encodeURIComponent(slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/manga/${encodeURIComponent(slug)}`);
                      }}
                      className="font-sans text-sm font-semibold text-white truncate block hover:underline"
                    >
                      {item.manga_title}
                    </a>
                    <div className="font-mono text-[11px] text-[#8E8E98] truncate mt-0.5">
                      {item.last_chapter_title} · Hal. {item.last_page_number || 1}
                    </div>
                    <a
                      href={`/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(
                          `/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`
                        );
                      }}
                      className="inline-flex items-center gap-1 mt-2 px-2.5 py-1 rounded-md bg-white text-[#09090B] hover:bg-white/90 font-sans text-[11px] font-semibold transition-colors"
                    >
                      Lanjut →
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Katalog Utama & Multi-Filter */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {FORMAT_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium shrink-0 transition-colors ${
                    active
                      ? 'bg-white text-[#09090B] font-semibold'
                      : 'bg-[#111114] text-[#8E8E98] hover:text-white hover:bg-[#18181D]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Multi-Filter Controls */}
          <div className="flex flex-wrap items-center gap-2 font-sans text-xs">
            <select
              aria-label="Urutkan"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="bg-[#111114] hover:bg-[#18181D] rounded-lg px-3 py-1.5 text-white focus:outline-none"
            >
              <option value="latest">Update Terbaru</option>
              <option value="popular">Terpopuler</option>
              <option value="rating">Rating Tertinggi</option>
            </select>

            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="bg-[#111114] hover:bg-[#18181D] rounded-lg px-3 py-1.5 text-white focus:outline-none"
            >
              <option value="">Semua Status</option>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
            </select>

            {genres.length > 0 && (
              <select
                aria-label="Genre"
                value={selectedGenre}
                onChange={(e) => {
                  setSelectedGenre(e.target.value);
                  setPage(1);
                }}
                className="bg-[#111114] hover:bg-[#18181D] rounded-lg px-3 py-1.5 text-white focus:outline-none max-w-[160px]"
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
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/10 p-4 font-sans text-xs sm:text-sm text-red-200">
            <div className="font-semibold mb-0.5">Gagal Memuat Katalog</div>
            <div className="opacity-85">{error}</div>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="space-y-2.5 animate-pulse">
                <div className="aspect-[2/3] rounded-lg bg-[#111114]" />
                <div className="h-3.5 bg-[#111114] rounded w-4/5" />
                <div className="h-3 bg-[#111114] rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : mangaList.length === 0 && !error ? (
          <div className="rounded-xl bg-[#111114] p-12 text-center font-sans text-sm text-[#8E8E98]">
            Tidak ada komik Bahasa {lang === 'id' ? 'Indonesia' : 'Inggris'} untuk filter ini.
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

        {!loading && mangaList.length > 0 && (
          <div className="pt-6 border-t border-white/[0.06] flex items-center justify-between font-mono text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 rounded-lg bg-[#111114] hover:bg-[#18181D] text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              ← Prev
            </button>

            <span className="text-[#7E7E8A]">Halaman {page}</span>

            <button
              type="button"
              onClick={() => {
                setPage((p) => p + 1);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 rounded-lg bg-[#111114] hover:bg-[#18181D] text-white transition-colors"
            >
              Next →
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
