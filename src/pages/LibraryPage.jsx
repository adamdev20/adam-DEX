import React, { useState } from 'react';
import MangaCard from '../components/MangaCard';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug, proxyImageUrl } from '../lib/mangaApi';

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
    recentHistory,
    guestLimit,
    removeBookmark,
    removeHistoryItem,
  } = useLibrary();

  const [activeSection, setActiveSection] = useState('bookmarks');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered =
    statusFilter === 'all'
      ? bookmarks
      : bookmarks.filter((b) => b.status === statusFilter);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-white/[0.08] pb-4 mb-5">
        <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Library
        </h1>
        <span className="font-mono text-xs text-[#8E8E98]">
          {user
            ? `${bookmarks.length} tersimpan di Cloud`
            : `Mode Guest: ${bookmarks.length}/${guestLimit} lokal`}
        </span>
      </div>

      {/* Main Section Switch: Bookmarks vs Riwayat Baca */}
      <div className="flex items-center gap-2 mb-5">
        <button
          type="button"
          onClick={() => setActiveSection('bookmarks')}
          className={`px-3.5 py-1.5 rounded-md font-sans text-xs font-medium transition-colors ${
            activeSection === 'bookmarks'
              ? 'bg-white text-[#0A0A0B] font-semibold'
              : 'bg-[#121216] text-[#8E8E98] border border-white/[0.08] hover:text-white'
          }`}
        >
          Bookmarks ({bookmarks.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('history')}
          className={`px-3.5 py-1.5 rounded-md font-sans text-xs font-medium transition-colors ${
            activeSection === 'history'
              ? 'bg-white text-[#0A0A0B] font-semibold'
              : 'bg-[#121216] text-[#8E8E98] border border-white/[0.08] hover:text-white'
          }`}
        >
          Riwayat Baca ({recentHistory.length})
        </button>
      </div>

      {!user && (
        <div className="rounded-xl border border-white/15 bg-[#121216] p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-sans text-xs sm:text-sm text-[#8E8E98]">
            Data saat ini hanya tersimpan di browser lokal (maksimal {guestLimit} bookmark). Login untuk sinkronisasi otomatis ke Cloud.
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-4 py-2 rounded-lg bg-white text-[#0A0A0B] font-sans text-xs font-semibold shrink-0"
          >
            Sync Sekarang →
          </button>
        </div>
      )}

      {activeSection === 'bookmarks' ? (
        <>
          {user && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mb-6">
              {STATUS_FILTERS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-md font-sans text-xs font-medium shrink-0 transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-white/15 text-white border border-white/25'
                      : 'bg-[#121216] text-[#8E8E98] border border-white/[0.08] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-10 sm:p-12 text-center space-y-3">
              <div className="font-sans text-sm text-[#8E8E98]">
                Belum ada komik di daftar ini.
              </div>
              <a
                href="#/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#/');
                }}
                className="inline-block px-4 py-2 rounded-lg bg-white text-[#0A0A0B] font-sans text-xs font-semibold"
              >
                Jelajahi Komik →
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
              {filtered.map((item) => {
                const slug = cleanSlug(item.manga_slug);
                return (
                  <div key={slug} className="flex flex-col">
                    <MangaCard
                      item={item}
                      badgeText={(item.status || 'reading').toUpperCase()}
                      onNavigate={onNavigate}
                    />
                    <button
                      type="button"
                      onClick={() => removeBookmark(slug)}
                      className="mt-1.5 py-1.5 rounded-md border border-white/[0.08] bg-[#121216] hover:border-red-400/40 hover:text-red-300 font-sans text-[11px] text-[#8E8E98] transition-colors"
                    >
                      Hapus
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : recentHistory.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-10 sm:p-12 text-center font-sans text-sm text-[#8E8E98]">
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
                className="rounded-xl border border-white/[0.08] bg-[#121216] p-3.5 flex items-center gap-3.5"
              >
                <a
                  href={`#/manga/${encodeURIComponent(slug)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`#/manga/${encodeURIComponent(slug)}`);
                  }}
                  className="w-14 h-20 shrink-0 rounded-md border border-white/10 bg-[#19191F] overflow-hidden"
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
                    href={`#/manga/${encodeURIComponent(slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`#/manga/${encodeURIComponent(slug)}`);
                    }}
                    className="font-sans text-sm font-semibold text-white truncate block hover:underline"
                  >
                    {item.manga_title}
                  </a>
                  <div className="font-mono text-xs text-[#8E8E98] truncate">
                    {item.last_chapter_title} · {item.scroll_percent || 0}%
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <a
                      href={`#/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(
                          `#/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(slug)}`
                        );
                      }}
                      className="px-2.5 py-1 rounded bg-white text-[#0A0A0B] font-sans text-[11px] font-semibold"
                    >
                      Lanjut →
                    </a>
                    <button
                      type="button"
                      onClick={() => removeHistoryItem(slug)}
                      className="px-2 py-1 rounded border border-white/10 font-sans text-[11px] text-[#8E8E98] hover:text-red-300"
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
