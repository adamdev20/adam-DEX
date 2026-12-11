import React, { useState } from 'react';
import MangaCard from '../components/MangaCard';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug } from '../lib/mangaApi';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'reading', label: 'Reading' },
  { id: 'plan', label: 'Plan to Read' },
  { id: 'completed', label: 'Completed' },
  { id: 'dropped', label: 'Dropped' },
];

export default function LibraryPage({ onNavigate }) {
  const { user, setAuthModalOpen } = useAuth();
  const { bookmarks, guestLimit, removeBookmark } = useLibrary();
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered =
    statusFilter === 'all'
      ? bookmarks
      : bookmarks.filter((b) => b.status === statusFilter);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b-[1.5px] border-[#111111] pb-4 mb-6">
        <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight">
          Library
        </h1>
        <span className="font-mono text-xs text-[#666666]">
          {user
            ? `${bookmarks.length} tersimpan di Cloud`
            : `Mode Guest: ${bookmarks.length}/${guestLimit} lokal`}
        </span>
      </div>

      {/* Guest Sync Banner */}
      {!user && (
        <div className="border-[1.5px] border-[#111111] bg-[#FFE600] p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-sans text-sm">
            Bookmark saat ini hanya tersimpan di browser ini (maksimal {guestLimit} judul). Login untuk sinkronisasi otomatis ke Cloud tanpa batas.
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-4 py-2 bg-[#111111] text-[#F6F6F4] font-mono text-xs font-bold shrink-0"
          >
            Sync Sekarang →
          </button>
        </div>
      )}

      {/* Status Filter Tabs (Aktif untuk User Login) */}
      {user && (
        <div className="flex flex-wrap gap-2 mb-6">
          {STATUS_FILTERS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 font-mono text-xs border-[1.5px] border-[#111111] ${
                statusFilter === tab.id
                  ? 'bg-[#FFE600] font-bold shadow-brutal-sm'
                  : 'bg-white hover:bg-[#FFE600]/40'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="border-[1.5px] border-[#111111] bg-white p-10 text-center space-y-3">
          <div className="font-mono text-sm text-[#666666]">
            Belum ada komik di daftar ini.
          </div>
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/');
            }}
            className="inline-block px-4 py-2 bg-[#FFE600] border-[1.5px] border-[#111111] font-mono text-xs font-bold"
          >
            Jelajahi Komik →
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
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
                  className="mt-1.5 py-1 border border-[#111111]/30 hover:border-[#111111] hover:bg-[#111111] hover:text-[#F6F6F4] font-mono text-[11px] text-[#666666] transition-colors"
                >
                  Hapus
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
