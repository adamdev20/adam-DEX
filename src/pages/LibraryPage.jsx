import { useState } from 'react';
import { Bookmark, History, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

export function LibraryPage({ onSelectManga, onReadChapter }) {
  const { user, bookmarks, history, setAuthModalOpen, refreshUserData } = useAuth();
  const [tab, setTab] = useState('bookmarks');

  if (!user) {
    return (
      <div className="rounded-md border border-zinc-800 bg-[#111113] p-8 text-center">
        <Bookmark className="mx-auto h-5 w-5 text-zinc-500" strokeWidth={1.75} />
        <p className="mt-2 text-xs text-zinc-300">
          Masuk untuk melihat bookmark dan riwayat baca yang tersinkronisasi.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="mt-4 h-8 rounded-md bg-zinc-100 px-4 text-xs font-medium text-zinc-950"
        >
          Sign In
        </button>
      </div>
    );
  }

  const removeHistory = async (mangaId) => {
    if (!supabase) return;
    await supabase
      .from('reading_history')
      .delete()
      .eq('user_id', user.id)
      .eq('manga_id', mangaId);
    refreshUserData();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 border-b border-zinc-800 pb-3">
        <button
          type="button"
          onClick={() => setTab('bookmarks')}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            tab === 'bookmarks'
              ? 'bg-zinc-900 text-zinc-100'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Bookmarks ({bookmarks.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('history')}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            tab === 'history'
              ? 'bg-zinc-900 text-zinc-100'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <History className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>History ({history.length})</span>
        </button>
      </div>

      {tab === 'bookmarks' ? (
        bookmarks.length === 0 ? (
          <p className="py-12 text-center text-xs text-zinc-500">
            Belum ada manga yang di-bookmark.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4">
            {bookmarks.map((b) => (
              <button
                key={b.manga_id}
                type="button"
                onClick={() => onSelectManga(b.manga_id)}
                className="group flex flex-col text-left"
              >
                <div className="aspect-[2/3] w-full overflow-hidden rounded-md border border-zinc-800 bg-zinc-900">
                  {b.cover_url && (
                    <img
                      src={b.cover_url}
                      alt={b.manga_title}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-medium text-zinc-200 group-hover:text-white">
                  {b.manga_title}
                </p>
              </button>
            ))}
          </div>
        )
      ) : history.length === 0 ? (
        <p className="py-12 text-center text-xs text-zinc-500">
          Riwayat baca masih kosong.
        </p>
      ) : (
        <div className="divide-y divide-zinc-800/80 rounded-md border border-zinc-800 bg-[#111113]">
          {history.map((h) => (
            <div
              key={h.manga_id}
              className="flex items-center justify-between gap-3 p-3"
            >
              <button
                type="button"
                onClick={() =>
                  onReadChapter({
                    mangaId: h.manga_id,
                    chapterId: h.chapter_id,
                    initialPage: h.last_page_number,
                  })
                }
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <img
                  src={h.cover_url}
                  alt={h.manga_title}
                  className="h-14 w-10 shrink-0 rounded border border-zinc-800 bg-zinc-900 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-zinc-100">
                    {h.manga_title}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-zinc-400">
                    Ch. {h.chapter_number} · Hal. {h.last_page_number}/{h.total_pages}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => removeHistory(h.manga_id)}
                aria-label="Hapus riwayat"
                className="rounded p-1.5 text-zinc-500 hover:bg-zinc-900 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
