import { useEffect, useState } from 'react';
import { ArrowRight, Clock, Loader2 } from 'lucide-react';
import { getLatestManga, getMangaByIds, getPopularManga } from '../lib/mangaApi';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { MangaCard } from '../components/MangaCard';

export function HomePage({ onSelectManga, onReadChapter }) {
  const { bookmarks, history } = useAuth();
  const [tab, setTab] = useState('popular');
  const [items, setItems] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load Editor's Picks (featured_manga)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase
      .from('featured_manga')
      .select('*')
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        if (data) setFeatured(data);
      });
  }, []);

  // Load Tabbed Feed
  useEffect(() => {
    let cancelled = false;
    async function loadFeed() {
      setLoading(true);
      setError('');
      try {
        if (tab === 'popular') {
          const data = await getPopularManga(20);
          if (!cancelled) setItems(data);
        } else if (tab === 'latest') {
          const data = await getLatestManga(20);
          if (!cancelled) setItems(data);
        } else if (tab === 'updates') {
          const ids = bookmarks.map((b) => b.manga_id);
          if (ids.length === 0) {
            if (!cancelled) setItems([]);
          } else {
            const data = await getMangaByIds(ids);
            if (!cancelled) setItems(data);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Gagal memuat katalog.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadFeed();
    return () => {
      cancelled = true;
    };
  }, [tab, bookmarks]);

  const bookmarkedIds = new Set(bookmarks.map((b) => b.manga_id));

  return (
    <div className="space-y-8">
      {/* Continue Reading Strip */}
      {history.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-widest text-zinc-400">
              Continue Reading
            </h2>
          </div>

          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {history.slice(0, 8).map((entry) => (
              <div
                key={entry.manga_id}
                className="flex w-64 shrink-0 items-center gap-3 rounded-md border border-zinc-800/90 bg-[#111113] p-2.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectManga(entry.manga_id)}
                  className="h-14 w-10 shrink-0 overflow-hidden rounded border border-zinc-800 bg-zinc-900"
                >
                  {entry.cover_url && (
                    <img
                      src={entry.cover_url}
                      alt={entry.manga_title}
                      className="h-full w-full object-cover"
                    />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectManga(entry.manga_id)}
                    className="block w-full truncate text-left text-xs font-medium text-zinc-100 hover:underline"
                  >
                    {entry.manga_title}
                  </button>
                  <p className="mt-0.5 font-mono text-[10px] text-zinc-400">
                    Ch. {entry.chapter_number} · Hal. {entry.last_page_number}/
                    {entry.total_pages}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onReadChapter({
                        mangaId: entry.manga_id,
                        chapterId: entry.chapter_id,
                        initialPage: entry.last_page_number,
                      })
                    }
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-200 hover:text-white"
                  >
                    <span>Lanjut</span>
                    <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Editor's Picks */}
      {featured.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-widest text-zinc-400">
              Editor&apos;s Picks
            </h2>
          </div>

          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {featured.map((pick) => (
              <button
                key={pick.id}
                type="button"
                onClick={() => onSelectManga(pick.manga_id)}
                className="group flex w-72 shrink-0 items-start gap-3 rounded-md border border-zinc-800/90 bg-[#111113] p-3 text-left transition-colors hover:border-zinc-700"
              >
                <img
                  src={pick.cover_url}
                  alt={pick.title}
                  className="h-20 w-14 shrink-0 rounded border border-zinc-800 bg-zinc-900 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-xs font-semibold text-zinc-100 group-hover:text-white">
                    {pick.title}
                  </p>
                  <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-zinc-400">
                    {pick.note || 'Rekomendasi pilihan editor adamDEX.'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Catalog Tabs & Grid */}
      <section>
        <div className="mb-4 flex items-center justify-between border-b border-zinc-800/80 pb-3">
          <div className="flex items-center gap-1">
            {[
              { id: 'popular', label: 'Popular' },
              { id: 'latest', label: 'Latest' },
              { id: 'updates', label: 'Following' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === t.id
                    ? 'bg-zinc-900 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <span className="hidden font-mono text-[10px] uppercase tracking-wider text-zinc-500 sm:inline">
            {items.length} Titles
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <div className="aspect-[2/3] w-full animate-pulse rounded-md border border-zinc-800/60 bg-zinc-900" />
                <div className="h-3 w-4/5 animate-pulse rounded bg-zinc-900" />
                <div className="h-2.5 w-1/2 animate-pulse rounded bg-zinc-900" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-md border border-zinc-800 bg-[#111113] p-6 text-center text-xs text-zinc-400">
            {error}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-md border border-zinc-800 bg-[#111113] p-8 text-center">
            <Clock className="mx-auto h-5 w-5 text-zinc-600" strokeWidth={1.75} />
            <p className="mt-2 text-xs text-zinc-400">
              {tab === 'updates'
                ? 'Belum ada judul di daftar Following kamu.'
                : 'Tidak ada data tersedia.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4">
            {items.map((manga) => (
              <MangaCard
                key={manga.id}
                manga={manga}
                onSelect={onSelectManga}
                isBookmarked={bookmarkedIds.has(manga.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
