import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Play,
  Pause,
  SlidersHorizontal,
} from 'lucide-react';
import {
  fetchAllFeedChapters,
  fetchChapterPages,
  getMangaDetail,
} from '../lib/mangaApi';
import { useAuth } from '../context/AuthContext';

export function ReadPage({ mangaId, chapterId, initialPage = 1, onBack, onSwitchChapter }) {
  const { preferences, updatePreferences, saveReadingProgress } = useAuth();

  const [manga, setManga] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [pages, setPages] = useState([]);
  const [currentPage, setCurrentPage] = useState(initialPage || 1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // HUD & Settings state
  const [hudVisible, setHudVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);

  const pageRefs = useRef({});
  const countedChapterRef = useRef(null);

  const mode = preferences.reading_mode || 'long-strip';
  const dataSaver = Boolean(preferences.data_saver);
  const scrollSpeed = preferences.auto_scroll_speed || 2;

  // Load manga metadata & full chapter list for prev/next navigation
  useEffect(() => {
    let cancelled = false;
    getMangaDetail(mangaId).then((m) => {
      if (!cancelled) setManga(m);
    });
    fetchAllFeedChapters(mangaId, ['id', 'en']).then(async (list) => {
      if (cancelled) return;
      if (list.length === 0) {
        const fallback = await fetchAllFeedChapters(mangaId, []);
        if (!cancelled) setChapters(fallback);
      } else {
        setChapters(list);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mangaId]);

  // Load current chapter pages
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setAutoScroll(false);

    fetchChapterPages(chapterId, dataSaver)
      .then((pageList) => {
        if (cancelled) return;
        setPages(pageList);
        const targetPage = Math.min(Math.max(1, initialPage || 1), pageList.length);
        setCurrentPage(targetPage);

        // Turbo preload next 5 images immediately
        pageList.slice(0, 6).forEach((p) => {
          const img = new Image();
          img.src = p.url;
        });

        // Scroll to resumed page in long-strip mode
        if (mode === 'long-strip' && targetPage > 1) {
          setTimeout(() => {
            pageRefs.current[targetPage]?.scrollIntoView({ behavior: 'auto' });
          }, 120);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Gagal memuat halaman chapter.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [chapterId, dataSaver]);

  const currentChapterIndex = useMemo(
    () => chapters.findIndex((c) => c.id === chapterId),
    [chapters, chapterId]
  );

  const currentChapter = chapters[currentChapterIndex] || null;
  const prevChapter = currentChapterIndex > 0 ? chapters[currentChapterIndex - 1] : null;
  const nextChapter =
    currentChapterIndex >= 0 && currentChapterIndex < chapters.length - 1
      ? chapters[currentChapterIndex + 1]
      : null;

  // Turbo Preload upcoming images + next chapter
  useEffect(() => {
    if (!pages.length) return;
    const upcoming = pages.slice(currentPage, currentPage + 4);
    upcoming.forEach((p) => {
      const img = new Image();
      img.src = p.url;
    });

    // Prefetch next chapter pages when user passes 80% of current chapter
    if (nextChapter && currentPage >= Math.ceil(pages.length * 0.8)) {
      fetchChapterPages(nextChapter.id, dataSaver).catch(() => {});
    }
  }, [currentPage, pages, nextChapter, dataSaver]);

  // Track current page in Long-Strip mode via IntersectionObserver
  useEffect(() => {
    if (mode !== 'long-strip' || !pages.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const pageNum = Number(entry.target.getAttribute('data-page'));
            if (pageNum) setCurrentPage(pageNum);
          }
        });
      },
      { threshold: 0.45 }
    );

    Object.values(pageRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [mode, pages]);

  // Auto-scroll loop for Long-Strip
  useEffect(() => {
    if (!autoScroll || mode !== 'long-strip') return;
    const interval = setInterval(() => {
      window.scrollBy({ top: scrollSpeed * 2.5, behavior: 'auto' });
    }, 16);
    return () => clearInterval(interval);
  }, [autoScroll, mode, scrollSpeed]);

  // Debounced Page-Level Resume sync to Supabase
  useEffect(() => {
    if (!manga || !currentChapter || !pages.length) return;

    const timer = setTimeout(() => {
      const reachedEnd = currentPage >= pages.length;
      const shouldIncrement = reachedEnd && countedChapterRef.current !== chapterId;
      if (shouldIncrement) countedChapterRef.current = chapterId;

      saveReadingProgress({
        mangaId,
        mangaTitle: manga.title,
        coverUrl: manga.coverUrl,
        chapterId,
        chapterNumber: currentChapter.chapter,
        lastPageNumber: currentPage,
        totalPages: pages.length,
        incrementStats: shouldIncrement,
      });
    }, 650);

    return () => clearTimeout(timer);
  }, [currentPage, manga, currentChapter, pages.length, chapterId, mangaId]);

  // Keyboard shortcuts for Paged modes
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (mode === 'long-strip') return;
      if (e.key === 'ArrowRight') {
        mode === 'rtl' ? goPrevPage() : goNextPage();
      } else if (e.key === 'ArrowLeft') {
        mode === 'rtl' ? goNextPage() : goPrevPage();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const goNextPage = () => {
    if (currentPage < pages.length) {
      setCurrentPage((p) => p + 1);
      window.scrollTo({ top: 0 });
    } else if (nextChapter) {
      onSwitchChapter(nextChapter.id, 1);
    }
  };

  const goPrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage((p) => p - 1);
      window.scrollTo({ top: 0 });
    } else if (prevChapter) {
      onSwitchChapter(prevChapter.id, 1);
    }
  };

  const handlePagedTap = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;

    if (ratio < 0.3) {
      mode === 'rtl' ? goNextPage() : goPrevPage();
    } else if (ratio > 0.7) {
      mode === 'rtl' ? goPrevPage() : goNextPage();
    } else {
      setHudVisible((v) => !v);
      setSettingsOpen(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#050507] text-zinc-100 select-none">
      {/* Top Floating Editorial Bar */}
      <header
        className={`fixed inset-x-0 top-0 z-40 border-b border-zinc-800/80 bg-[#09090B]/95 backdrop-blur-sm transition-transform duration-200 ${
          hudVisible ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="mx-auto flex h-13 max-w-4xl items-center justify-between gap-2 px-3 sm:px-4">
          <button
            type="button"
            onClick={onBack}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-zinc-300 hover:bg-zinc-900"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">Detail</span>
          </button>

          {/* Title & Quick Chapter Dropdown */}
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-xs font-medium text-zinc-200">
              {manga?.title || 'Loading...'}
            </p>
            {chapters.length > 0 && (
              <select
                value={chapterId}
                onChange={(e) => onSwitchChapter(e.target.value, 1)}
                className="mt-0.5 max-w-[200px] truncate bg-transparent font-mono text-[10px] text-zinc-400 focus:outline-none"
              >
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id} className="bg-zinc-950 text-zinc-100">
                    Ch. {ch.chapter} ({ch.lang.toUpperCase()})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {mode === 'long-strip' && (
              <button
                type="button"
                onClick={() => setAutoScroll((p) => !p)}
                title="Auto Scroll"
                className={`flex h-8 w-8 items-center justify-center rounded-md border text-xs transition-colors ${
                  autoScroll
                    ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                {autoScroll ? (
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
                ) : (
                  <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen((p) => !p)}
              aria-label="Reader settings"
              className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                settingsOpen
                  ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Reader Settings Drawer */}
        {settingsOpen && (
          <div className="border-t border-zinc-800 bg-[#111113] px-4 py-3.5">
            <div className="mx-auto max-w-lg space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Mode Baca</span>
                <div className="flex rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
                  {[
                    { id: 'long-strip', label: 'Long-Strip' },
                    { id: 'rtl', label: 'Paged RTL' },
                    { id: 'ltr', label: 'Paged LTR' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updatePreferences({ reading_mode: m.id })}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        mode === m.id
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Hemat Kuota (Data Saver)</span>
                <button
                  type="button"
                  onClick={() => updatePreferences({ data_saver: !dataSaver })}
                  className={`rounded-md border px-3 py-1 font-mono text-[10px] uppercase ${
                    dataSaver
                      ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-500'
                  }`}
                >
                  {dataSaver ? 'ON' : 'OFF'}
                </button>
              </div>

              {mode === 'long-strip' && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-zinc-400">Kecepatan Auto-Scroll</span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={scrollSpeed}
                    onChange={(e) =>
                      updatePreferences({ auto_scroll_speed: Number(e.target.value) })
                    }
                    className="w-32 accent-zinc-100"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Canvas Area */}
      {loading ? (
        <div className="flex min-h-dvh items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
        </div>
      ) : error ? (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-xs text-zinc-400">{error}</p>
          <button
            type="button"
            onClick={onBack}
            className="rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200"
          >
            Kembali ke Detail
          </button>
        </div>
      ) : mode === 'long-strip' ? (
        <div
          onClick={() => {
            setHudVisible((v) => !v);
            setSettingsOpen(false);
          }}
          className="mx-auto flex max-w-3xl flex-col items-center pt-13 pb-24"
        >
          {pages.map((page) => (
            <img
              key={page.index}
              ref={(el) => {
                pageRefs.current[page.index] = el;
              }}
              data-page={page.index}
              src={page.url}
              alt={`Halaman ${page.index}`}
              loading="lazy"
              className="w-full max-w-full object-contain"
            />
          ))}

          {/* End of Chapter Action Bar */}
          <div className="mt-8 flex w-full max-w-md items-center justify-between gap-3 px-4">
            <button
              type="button"
              disabled={!prevChapter}
              onClick={(e) => {
                e.stopPropagation();
                if (prevChapter) onSwitchChapter(prevChapter.id, 1);
              }}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 text-xs font-medium text-zinc-200 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
              <span>Prev Ch.</span>
            </button>

            <button
              type="button"
              disabled={!nextChapter}
              onClick={(e) => {
                e.stopPropagation();
                if (nextChapter) onSwitchChapter(nextChapter.id, 1);
              }}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-zinc-100 text-xs font-medium text-zinc-950 disabled:opacity-30"
            >
              <span>Next Ch.</span>
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      ) : (
        /* Paged RTL / LTR Mode */
        <div
          onClick={handlePagedTap}
          className="flex min-h-dvh w-full items-center justify-center px-1 pt-13 pb-16"
        >
          {pages[currentPage - 1] && (
            <img
              src={pages[currentPage - 1].url}
              alt={`Halaman ${currentPage}`}
              className="max-h-[84dvh] w-auto max-w-full object-contain"
            />
          )}
        </div>
      )}

      {/* Bottom Scrubber HUD */}
      <footer
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800/80 bg-[#09090B]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm transition-transform duration-200 ${
          hudVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="mx-auto flex h-12 max-w-3xl items-center gap-3 px-4">
          <button
            type="button"
            disabled={!prevChapter}
            onClick={() => prevChapter && onSwitchChapter(prevChapter.id, 1)}
            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>

          <input
            type="range"
            min={1}
            max={Math.max(1, pages.length)}
            value={currentPage}
            onChange={(e) => {
              const nextP = Number(e.target.value);
              setCurrentPage(nextP);
              if (mode === 'long-strip') {
                pageRefs.current[nextP]?.scrollIntoView({ behavior: 'auto' });
              }
            }}
            className="flex-1 accent-zinc-100"
          />

          <span className="shrink-0 font-mono text-[11px] text-zinc-300">
            {currentPage} / {pages.length || 1}
          </span>

          <button
            type="button"
            disabled={!nextChapter}
            onClick={() => nextChapter && onSwitchChapter(nextChapter.id, 1)}
            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </footer>
    </div>
  );
}
