import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Loader2,
  MessageSquare,
  Search,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { fetchAllFeedChapters, getMangaDetail } from '../lib/mangaApi';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

export function DetailPage({ mangaId, onBack, onReadChapter }) {
  const { user, isAdmin, bookmarks, history, toggleBookmark, setAuthModalOpen } = useAuth();

  const [manga, setManga] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loadingManga, setLoadingManga] = useState(true);
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [chapterError, setChapterError] = useState('');

  // Chapter list controls
  const [langFilter, setLangFilter] = useState('all');
  const [chapterQuery, setChapterQuery] = useState('');
  const [sortDesc, setSortDesc] = useState(true);
  const [descExpanded, setDescExpanded] = useState(false);

  // Community: Ratings & Comments
  const [avgRating, setAvgRating] = useState({ avg: 0, count: 0 });
  const [userRating, setUserRating] = useState(0);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingManga(true);
    setLoadingChapters(true);
    setChapterError('');

    getMangaDetail(mangaId)
      .then((data) => {
        if (!cancelled) setManga(data);
      })
      .finally(() => {
        if (!cancelled) setLoadingManga(false);
      });

    // Fetch ALL chapters across ID & EN (and fallback all langs if empty)
    fetchAllFeedChapters(mangaId, ['id', 'en'])
      .then(async (list) => {
        if (cancelled) return;
        if (list.length === 0) {
          const allLangsList = await fetchAllFeedChapters(mangaId, []);
          if (!cancelled) setChapters(allLangsList);
        } else {
          setChapters(list);
        }
      })
      .catch((err) => {
        if (!cancelled) setChapterError(err.message || 'Gagal memuat daftar chapter.');
      })
      .finally(() => {
        if (!cancelled) setLoadingChapters(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mangaId]);

  // Load ratings & comments
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase
      .from('manga_ratings')
      .select('user_id, score')
      .eq('manga_id', mangaId)
      .then(({ data }) => {
        if (!data) return;
        const count = data.length;
        const avg = count ? data.reduce((acc, r) => acc + r.score, 0) / count : 0;
        setAvgRating({ avg, count });
        if (user) {
          const mine = data.find((r) => r.user_id === user.id);
          setUserRating(mine ? mine.score : 0);
        }
      });

    supabase
      .from('manga_comments')
      .select('id, content, created_at, user_id, profiles(username, role)')
      .eq('manga_id', mangaId)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setComments(data);
      });
  }, [mangaId, user]);

  const availableLangs = useMemo(() => {
    const set = new Set(chapters.map((c) => c.lang));
    return ['all', ...Array.from(set)];
  }, [chapters]);

  const filteredChapters = useMemo(() => {
    const filtered = chapters.filter((ch) => {
      if (langFilter !== 'all' && ch.lang !== langFilter) return false;
      if (chapterQuery.trim()) {
        const q = chapterQuery.trim().toLowerCase();
        const matchNum = ch.chapter.toLowerCase().includes(q);
        const matchTitle = ch.title.toLowerCase().includes(q);
        return matchNum || matchTitle;
      }
      return true;
    });

    return sortDesc ? [...filtered].reverse() : filtered;
  }, [chapters, langFilter, chapterQuery, sortDesc]);

  const isBookmarked = bookmarks.some((b) => b.manga_id === mangaId);
  const savedHistory = history.find((h) => h.manga_id === mangaId);

  const handleRate = async (score) => {
    if (!user || !supabase) {
      setAuthModalOpen(true);
      return;
    }
    setUserRating(score);
    await supabase.from('manga_ratings').upsert(
      {
        manga_id: mangaId,
        user_id: user.id,
        score,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'manga_id,user_id' }
    );

    const { data } = await supabase
      .from('manga_ratings')
      .select('score')
      .eq('manga_id', mangaId);
    if (data) {
      const count = data.length;
      const avg = count ? data.reduce((acc, r) => acc + r.score, 0) / count : 0;
      setAvgRating({ avg, count });
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!user || !supabase) {
      setAuthModalOpen(true);
      return;
    }
    if (!commentText.trim()) return;

    setSubmittingComment(true);
    const { data } = await supabase
      .from('manga_comments')
      .insert({
        manga_id: mangaId,
        user_id: user.id,
        content: commentText.trim(),
      })
      .select('id, content, created_at, user_id, profiles(username, role)')
      .single();

    if (data) {
      setComments((prev) => [data, ...prev]);
      setCommentText('');
    }
    setSubmittingComment(false);
  };

  const handleDeleteComment = async (commentId) => {
    if (!supabase) return;
    await supabase.from('manga_comments').delete().eq('id', commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  if (loadingManga) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
      </div>
    );
  }

  if (!manga) {
    return (
      <div className="py-12 text-center text-xs text-zinc-400">
        Manga tidak ditemukan.
      </div>
    );
  }

  const firstChapter = chapters[0];

  return (
    <div className="space-y-8">
      {/* Back Navigation */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-100"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>Kembali</span>
      </button>

      {/* Editorial Header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="mx-auto w-36 shrink-0 overflow-hidden rounded-md border border-zinc-800 bg-zinc-900 sm:mx-0 sm:w-44">
          {manga.coverUrl && (
            <img
              src={manga.coverUrl}
              alt={manga.title}
              className="aspect-[2/3] w-full object-cover"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5">
              {manga.status}
            </span>
            {manga.year && <span>{manga.year}</span>}
            <span>· {manga.author}</span>
          </div>

          <h1 className="text-lg font-semibold leading-snug tracking-tight text-zinc-100 sm:text-xl">
            {manga.title}
          </h1>

          {/* Tags */}
          {manga.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {manga.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded border border-zinc-800/80 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-400"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Synopsis */}
          <div>
            <p
              className={`text-xs leading-relaxed text-zinc-400 ${
                descExpanded ? '' : 'line-clamp-3'
              }`}
            >
              {manga.description}
            </p>
            {manga.description.length > 180 && (
              <button
                type="button"
                onClick={() => setDescExpanded((p) => !p)}
                className="mt-1 font-mono text-[10px] uppercase tracking-wider text-zinc-300 hover:underline"
              >
                {descExpanded ? 'Ringkas' : 'Selengkapnya'}
              </button>
            )}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {savedHistory ? (
              <button
                type="button"
                onClick={() =>
                  onReadChapter({
                    mangaId,
                    chapterId: savedHistory.chapter_id,
                    initialPage: savedHistory.last_page_number,
                  })
                }
                className="inline-flex h-9 items-center gap-2 rounded-md bg-zinc-100 px-4 text-xs font-medium text-zinc-950 transition-colors hover:bg-white"
              >
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>
                  Lanjut Ch. {savedHistory.chapter_number} (Hal.{' '}
                  {savedHistory.last_page_number})
                </span>
              </button>
            ) : (
              firstChapter && (
                <button
                  type="button"
                  onClick={() =>
                    onReadChapter({
                      mangaId,
                      chapterId: firstChapter.id,
                      initialPage: 1,
                    })
                  }
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-zinc-100 px-4 text-xs font-medium text-zinc-950 transition-colors hover:bg-white"
                >
                  <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Baca Ch. {firstChapter.chapter}</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => toggleBookmark(manga)}
              className={`inline-flex h-9 items-center gap-2 rounded-md border px-3.5 text-xs font-medium transition-colors ${
                isBookmarked
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-100'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              {isBookmarked ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Tersimpan</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Bookmark</span>
                </>
              )}
            </button>
          </div>

          {/* Star Rating Row */}
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-zinc-400">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => handleRate(star)}
                  className="p-0.5 text-zinc-500 transition-colors hover:text-zinc-100"
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      star <= (userRating || Math.round(avgRating.avg))
                        ? 'fill-zinc-100 text-zinc-100'
                        : ''
                    }`}
                    strokeWidth={1.75}
                  />
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] text-zinc-400">
              {avgRating.avg.toFixed(1)} ({avgRating.count})
            </span>
          </div>
        </div>
      </div>

      {/* Chapter List Section */}
      <section className="space-y-3">
        <div className="flex flex-col gap-2.5 border-b border-zinc-800 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-200">
              Chapters
            </h2>
            <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              {filteredChapters.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Filter */}
            <div className="flex items-center rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
              {availableLangs.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLangFilter(lang)}
                  className={`rounded px-2 py-1 font-mono text-[10px] uppercase transition-colors ${
                    langFilter === lang
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>

            {/* Chapter Search */}
            <div className="relative flex-1 sm:w-40">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                strokeWidth={1.75}
              />
              <input
                type="text"
                value={chapterQuery}
                onChange={(e) => setChapterQuery(e.target.value)}
                placeholder="No. ch..."
                className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-950 pr-2.5 pl-8 text-xs text-zinc-200 placeholder-zinc-600 focus:border-zinc-700 focus:outline-none"
              />
            </div>

            {/* Sort Order */}
            <button
              type="button"
              onClick={() => setSortDesc((p) => !p)}
              title="Urutkan chapter"
              className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 font-mono text-[10px] uppercase text-zinc-300 hover:border-zinc-700"
            >
              <ArrowUpDown className="h-3 w-3" strokeWidth={1.75} />
              <span>{sortDesc ? 'Newest' : 'Oldest'}</span>
            </button>
          </div>
        </div>

        {loadingChapters ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Mengambil seluruh daftar chapter...</span>
          </div>
        ) : chapterError ? (
          <div className="rounded-md border border-zinc-800 bg-[#111113] p-6 text-center text-xs text-zinc-400">
            {chapterError}
          </div>
        ) : filteredChapters.length === 0 ? (
          <div className="rounded-md border border-zinc-800 bg-[#111113] p-6 text-center text-xs text-zinc-400">
            Tidak ada chapter yang cocok dengan filter ini.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/70 rounded-md border border-zinc-800 bg-[#111113]">
            {filteredChapters.map((ch) => {
              const isLastRead = savedHistory?.chapter_id === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() =>
                    onReadChapter({
                      mangaId,
                      chapterId: ch.id,
                      initialPage: isLastRead ? savedHistory.last_page_number : 1,
                    })
                  }
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-zinc-900/90"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-zinc-100">
                        Ch. {ch.chapter}
                      </span>
                      <span className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400">
                        {ch.lang}
                      </span>
                      {isLastRead && (
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-zinc-950">
                          Last Read
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {ch.title || ch.groupName}
                    </p>
                  </div>

                  <div className="shrink-0 text-right font-mono text-[10px] text-zinc-500">
                    <div>{ch.pages} hal</div>
                    <div className="mt-0.5 hidden sm:block">{ch.groupName}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Comments Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-2.5">
          <MessageSquare className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.75} />
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Discussion ({comments.length})
          </h2>
        </div>

        <form onSubmit={handlePostComment} className="flex gap-2">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={
              user ? 'Tulis komentar...' : 'Sign in untuk ikut berkomentar...'
            }
            className="h-9 flex-1 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 placeholder-zinc-600 focus:border-zinc-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submittingComment}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-zinc-100 px-3.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-white disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Kirim</span>
          </button>
        </form>

        <div className="space-y-2.5">
          {comments.length === 0 ? (
            <p className="py-4 text-center text-xs text-zinc-500">
              Belum ada komentar untuk judul ini.
            </p>
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between gap-3 rounded-md border border-zinc-800/80 bg-[#111113] p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-medium text-zinc-200">
                      @{c.profiles?.username || 'reader'}
                    </span>
                    {c.profiles?.role && c.profiles.role !== 'user' && (
                      <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                        {c.profiles.role}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                    {c.content}
                  </p>
                </div>

                {(isAdmin || user?.id === c.user_id) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteComment(c.id)}
                    aria-label="Hapus komentar"
                    className="rounded p-1 text-zinc-500 hover:bg-zinc-900 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
