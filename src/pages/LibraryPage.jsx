import React, { useRef, useState } from 'react';
import MangaCard from '../components/MangaCard';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { checkMangaUpdates, cleanSlug, proxyImageUrl } from '../lib/mangaApi';

const STATUS_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'reading', label: 'Reading' },
  { id: 'plan', label: 'Plan to Read' },
  { id: 'completed', label: 'Completed' },
  { id: 'dropped', label: 'Dropped' },
];

export default function LibraryPage({ onNavigate }) {
  const { user, setAuthModalOpen } = useAuth();
  const {
    bookmarks,
    historyMap,
    recentHistory,
    guestLimit,
    removeBookmark,
    removeHistoryItem,
    exportLibraryJson,
    importLibraryJson,
  } = useLibrary();

  const [activeSection, setActiveSection] = useState('bookmarks');
  const [statusFilter, setStatusFilter] = useState('all');
  const [feedItems, setFeedItems] = useState([]);
  const [checkingFeed, setCheckingFeed] = useState(false);
  const [notice, setNotice] = useState('');
  const importInputRef = useRef(null);

  const filtered =
    statusFilter === 'all'
      ? bookmarks
      : bookmarks.filter((b) => b.status === statusFilter);

  const handleLoadUpdates = async () => {
    setActiveSection('updates');
    const readingList = bookmarks.filter((b) => b.status === 'reading');
    if (readingList.length === 0) {
      setFeedItems([]);
      return;
    }

    setCheckingFeed(true);
    try {
      const slugs = readingList.map((b) => cleanSlug(b.manga_slug));
      const latestData = await checkMangaUpdates(slugs);
      const merged = latestData.map((latest) => {
        const slug = cleanSlug(latest.endpoint);
        const hist = historyMap[slug];
        return {
          ...latest,
          lastReadTitle: hist?.last_chapter_title || 'Belum dibaca',
        };
      });
      setFeedItems(merged);
    } finally {
      setCheckingFeed(false);
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice('');
    try {
      await importLibraryJson(file);
      setNotice('Backup library berhasil diimpor.');
    } catch {
      setNotice('File JSON tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
        <div>
          <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Library
          </h1>
          <p className="font-mono text-xs text-[#7E7E8A] mt-0.5">
            {user
              ? `${bookmarks.length} tersimpan di Cloud`
              : `Mode Guest: ${bookmarks.length}/${guestLimit} lokal`}
          </p>
        </div>

        {/* Backup / Restore JSON */}
        <div className="flex items-center gap-2 font-sans text-xs">
          <button
            type="button"
            onClick={exportLibraryJson}
            className="px-3 py-1.5 rounded-lg bg-[#111114] hover:bg-[#18181D] text-white/90 transition-colors"
          >
            Export JSON
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-[#111114] hover:bg-[#18181D] text-white/90 transition-colors"
          >
            Import JSON
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-white/10 font-sans text-xs text-white">
          {notice}
        </div>
      )}

      {/* Section Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveSection('bookmarks')}
          className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium shrink-0 transition-colors ${
            activeSection === 'bookmarks'
              ? 'bg-white text-[#09090B] font-semibold'
              : 'bg-[#111114] text-[#8E8E98] hover:text-white'
          }`}
        >
          Bookmarks ({bookmarks.length})
        </button>

        <button
          type="button"
          onClick={handleLoadUpdates}
          className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium shrink-0 transition-colors ${
            activeSection === 'updates'
              ? 'bg-white text-[#09090B] font-semibold'
              : 'bg-[#111114] text-[#8E8E98] hover:text-white'
          }`}
        >
          Update Feed
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('history')}
          className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium shrink-0 transition-colors ${
            activeSection === 'history'
              ? 'bg-white text-[#09090B] font-semibold'
              : 'bg-[#111114] text-[#8E8E98] hover:text-white'
          }`}
        >
          Riwayat Baca ({recentHistory.length})
        </button>
      </div>

      {!user && (
        <div className="rounded-2xl bg-[#111114] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-sans text-xs sm:text-sm text-[#8E8E98]">
            Login gratis untuk menyimpan tanpa batas dan sinkronisasi otomatis antar perangkat.
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-white text-[#09090B] font-sans text-xs font-semibold shrink-0"
          >
            Sync Sekarang →
          </button>
        </div>
      )}

      {activeSection === 'bookmarks' ? (
        <>
          {user && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {STATUS_FILTERS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-sans text-xs font-medium shrink-0 transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-white/15 text-white'
                      : 'bg-[#111114] text-[#8E8E98] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-[#111114] p-12 text-center space-y-3">
              <div className="font-sans text-sm text-[#8E8E98]">
                Belum ada komik di daftar ini.
              </div>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/');
                }}
                className="inline-block px-4 py-2 rounded-xl bg-white text-[#09090B] font-sans text-xs font-semibold"
              >
                Jelajahi Komik →
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
              {filtered.map((item) => {
                const slug = cleanSlug(item.manga_slug);
                return (
                  <div key={slug} className="flex flex-col gap-2">
                    <MangaCard
                      item={item}
                      badgeText={(item.status || 'reading').toUpperCase()}
                      onNavigate={onNavigate}
                    />
                    <button
                      type="button"
                      onClick={() => removeBookmark(slug)}
                      className="py-1.5 rounded-lg bg-[#111114] hover:text-red-300 font-sans text-[11px] text-[#7E7E8A] transition-colors"
                    >
                      Hapus
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : activeSection === 'updates' ? (
        checkingFeed ? (
          <div className="font-sans text-xs text-[#8E8E98] py-8">
            Memeriksa rilis chapter terbaru untuk daftar Reading kamu...
          </div>
        ) : feedItems.length === 0 ? (
          <div className="rounded-2xl bg-[#111114] p-12 text-center font-sans text-sm text-[#8E8E98]">
            Tandai komik sebagai "Reading" di Library untuk memantau rilis chapter terbarunya di sini.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {feedItems.map((item) => {
              const slug = cleanSlug(item.endpoint);
              return (
                <a
                  key={slug}
                  href={`/manga/${encodeURIComponent(slug)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/manga/${encodeURIComponent(slug)}`);
                  }}
                  className="rounded-xl bg-[#111114] hover:bg-[#18181D] p-3.5 flex items-center gap-3.5 transition-colors"
                >
                  <div className="w-12 h-16 rounded-md bg-[#18181D] overflow-hidden shrink-0">
                    {item.thumb && (
                      <img
                        src={proxyImageUrl(item.thumb)}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-sans text-sm font-semibold text-white truncate">
                      {item.title}
                    </div>
                    <div className="font-mono text-xs text-white/90">
                      Terbaru: {item.chapter || '-'}
                    </div>
                    <div className="font-mono text-[11px] text-[#7E7E8A] truncate">
                      Terakhir kamu: {item.lastReadTitle}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        )
      ) : recentHistory.length === 0 ? (
        <div className="rounded-2xl bg-[#111114] p-12 text-center font-sans text-sm text-[#8E8E98]">
          Belum ada riwayat bacaan tercatat.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {recentHistory.map((item) => {
            const slug = cleanSlug(item.manga_slug);
            const ep = cleanSlug(item.last_chapter_endpoint);
            return (
              <div
                key={slug}
                className="rounded-xl bg-[#111114] p-3.5 flex items-center gap-3.5"
              >
                <a
                  href={`/manga/${encodeURIComponent(slug)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/manga/${encodeURIComponent(slug)}`);
                  }}
                  className="w-14 h-20 shrink-0 rounded-md bg-[#18181D] overflow-hidden"
                >
                  {item.manga_thumb && (
                    <img
                      src={proxyImageUrl(item.manga_thumb)}
                      alt={item.manga_title}
                      className="w-full h-full object-cover"
                    />
                  )}
                </a>

                <div className="min-w-0 flex-1 space-y-1.5">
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
                  <div className="font-mono text-xs text-[#8E8E98] truncate">
                    {item.last_chapter_title} · Hal. {item.last_page_number || 1}
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <a
                      href={`/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(
                          `/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`
                        );
                      }}
                      className="px-2.5 py-1 rounded-md bg-white text-[#09090B] font-sans text-[11px] font-semibold"
                    >
                      Lanjut →
                    </a>
                    <button
                      type="button"
                      onClick={() => removeHistoryItem(slug)}
                      className="px-2 py-1 rounded-md bg-[#18181D] font-sans text-[11px] text-[#8E8E98] hover:text-red-300"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
