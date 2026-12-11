import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug, getChapterPages, getMangaDetail } from '../lib/mangaApi';

function PageImage({ src, pageNumber }) {
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  if (failed) {
    return (
      <div className="w-full py-16 px-4 border border-white/20 bg-[#1A1A1A] text-center font-mono text-xs text-white/80 space-y-3">
        <div>Halaman {pageNumber} gagal dimuat dari server gambar.</div>
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setRetryKey((k) => k + 1);
          }}
          className="px-3 py-1.5 bg-[#FFE600] text-[#111111] font-bold"
        >
          Muat Ulang Halaman {pageNumber}
        </button>
      </div>
    );
  }

  return (
    <img
      key={retryKey}
      src={src}
      alt={`Page ${pageNumber}`}
      loading={pageNumber <= 3 ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-auto block select-none"
    />
  );
}

export default function ReadPage({ chapterEndpoint, mangaSlugParam, onNavigate }) {
  const { user, setAuthModalOpen } = useAuth();
  const {
    preferences,
    updatePreferences,
    updateReadingProgress,
    markChapterCompleted,
  } = useLibrary();

  const cleanEp = cleanSlug(chapterEndpoint);
  const inferredMangaSlug = useMemo(() => {
    if (mangaSlugParam) return cleanSlug(mangaSlugParam);
    // Fallback infer dari pola slug umum "judul-manga-chapter-01"
    const match = cleanEp.match(/^(.*?)-chapter-/i);
    return match ? match[1] : '';
  }, [mangaSlugParam, cleanEp]);

  const [chapterData, setChapterData] = useState(null);
  const [mangaMeta, setMangaMeta] = useState({
    mangaTitle: inferredMangaSlug,
    mangaThumb: '',
    chapters: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hudVisible, setHudVisible] = useState(true);
  const [scrollPct, setScrollPct] = useState(0);

  const completedTriggeredRef = useRef(false);
  const lastSavedPctRef = useRef(0);

  // Reset tracker saat pindah chapter
  useEffect(() => {
    completedTriggeredRef.current = false;
    lastSavedPctRef.current = 0;
    setScrollPct(0);
    window.scrollTo({ top: 0 });
  }, [cleanEp]);

  // Fetch gambar chapter
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getChapterPages(cleanEp)
      .then((data) => {
        if (!active) return;
        setChapterData(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Gagal memuat halaman chapter.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cleanEp]);

  // Load daftar chapter untuk tombol Prev / Next
  useEffect(() => {
    if (!inferredMangaSlug) return;
    let active = true;

    try {
      const cached = sessionStorage.getItem(`chapters_${inferredMangaSlug}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        setMangaMeta(parsed);
        return;
      }
    } catch {}

    getMangaDetail(inferredMangaSlug)
      .then((detail) => {
        if (!active || !detail) return;
        const meta = {
          mangaTitle: detail.title,
          mangaThumb: detail.thumb,
          chapters: Array.isArray(detail.chapter) ? detail.chapter : [],
        };
        setMangaMeta(meta);
        try {
          sessionStorage.setItem(
            `chapters_${inferredMangaSlug}`,
            JSON.stringify(meta)
          );
        } catch {}
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [inferredMangaSlug]);

  // Hitung Prev & Next chapter (chapter list dari API biasanya urut terbaru -> terlama)
  const { prevChapter, nextChapter } = useMemo(() => {
    const list = mangaMeta.chapters || [];
    const currentIndex = list.findIndex(
      (ch) => cleanSlug(ch.chapter_endpoint) === cleanEp
    );
    if (currentIndex === -1) return { prevChapter: null, nextChapter: null };

    return {
      nextChapter: currentIndex > 0 ? list[currentIndex - 1] : null,
      prevChapter: currentIndex < list.length - 1 ? list[currentIndex + 1] : null,
    };
  }, [mangaMeta.chapters, cleanEp]);

  const goToChapter = useCallback(
    (ch) => {
      if (!ch) return;
      const targetEp = cleanSlug(ch.chapter_endpoint);
      const query = inferredMangaSlug
        ? `?manga=${encodeURIComponent(inferredMangaSlug)}`
        : '';
      onNavigate(`#/read/${encodeURIComponent(targetEp)}${query}`);
    },
    [inferredMangaSlug, onNavigate]
  );

  // Keyboard shortcuts (ArrowLeft / ArrowRight)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowLeft' && prevChapter) goToChapter(prevChapter);
      if (e.key === 'ArrowRight' && nextChapter) goToChapter(nextChapter);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prevChapter, nextChapter, goToChapter]);

  // Scroll tracker untuk Auto-Resume & Leaderboard Completion (>= 85%)
  useEffect(() => {
    if (!chapterData) return;

    const chapterTitle = chapterData.chapter_name || cleanEp;

    // Catat langsung saat membuka chapter (0%)
    if (inferredMangaSlug) {
      updateReadingProgress({
        mangaSlug: inferredMangaSlug,
        mangaTitle: mangaMeta.mangaTitle,
        mangaThumb: mangaMeta.mangaThumb,
        chapterEndpoint: cleanEp,
        chapterTitle,
        scrollPercent: 5,
      });
    }

    const handleScroll = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const pct = maxScroll <= 0 ? 100 : Math.round((scrollTop / maxScroll) * 100);
      setScrollPct(pct);

      if (inferredMangaSlug && Math.abs(pct - lastSavedPctRef.current) >= 15) {
        lastSavedPctRef.current = pct;
        updateReadingProgress({
          mangaSlug: inferredMangaSlug,
          mangaTitle: mangaMeta.mangaTitle,
          mangaThumb: mangaMeta.mangaThumb,
          chapterEndpoint: cleanEp,
          chapterTitle,
          scrollPercent: pct,
        });
      }

      if (pct >= 85 && !completedTriggeredRef.current && inferredMangaSlug) {
        completedTriggeredRef.current = true;
        markChapterCompleted({
          mangaSlug: inferredMangaSlug,
          mangaTitle: mangaMeta.mangaTitle,
          mangaThumb: mangaMeta.mangaThumb,
          chapterEndpoint: cleanEp,
          chapterTitle,
        });
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [
    chapterData,
    cleanEp,
    inferredMangaSlug,
    mangaMeta.mangaTitle,
    mangaMeta.mangaThumb,
    updateReadingProgress,
    markChapterCompleted,
  ]);

  const isDark = preferences.reader_theme !== 'paper';
  const widthClass =
    preferences.reader_width === 'fit'
      ? 'max-w-full'
      : preferences.reader_width === '1000px'
      ? 'max-w-[1000px]'
      : 'max-w-[800px]';

  const pages = Array.isArray(chapterData?.chapter_image)
    ? chapterData.chapter_image
    : [];

  return (
    <div
      className={`min-h-screen w-full transition-colors ${
        isDark ? 'bg-[#0D0D0D] text-[#F6F6F4]' : 'bg-[#F6F6F4] text-[#111111]'
      }`}
    >
      {/* Top Reader HUD */}
      <header
        className={`sticky top-0 z-40 border-b-[1.5px] transition-transform duration-150 ${
          hudVisible ? 'translate-y-0' : '-translate-y-full'
        } ${
          isDark
            ? 'bg-[#111111] border-white/20 text-[#F6F6F4]'
            : 'bg-[#F6F6F4] border-[#111111] text-[#111111]'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href={
                inferredMangaSlug
                  ? `#/manga/${encodeURIComponent(inferredMangaSlug)}`
                  : '#/'
              }
              onClick={(e) => {
                e.preventDefault();
                onNavigate(
                  inferredMangaSlug
                    ? `#/manga/${encodeURIComponent(inferredMangaSlug)}`
                    : '#/'
                );
              }}
              className="px-2.5 py-1 border border-current font-mono text-xs hover:bg-[#FFE600] hover:text-[#111111] shrink-0"
            >
              ← Detail
            </a>
            <div className="truncate font-mono text-xs sm:text-sm font-medium">
              {chapterData?.chapter_name || cleanEp}
            </div>
          </div>

          {/* Reader Controls */}
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <span className="px-2 py-1 opacity-70">{scrollPct}%</span>

            <select
              aria-label="Lebar Halaman"
              value={preferences.reader_width}
              onChange={(e) =>
                updatePreferences({ reader_width: e.target.value })
              }
              className={`px-2 py-1 border border-current bg-transparent ${
                isDark ? 'text-[#F6F6F4]' : 'text-[#111111]'
              }`}
            >
              <option value="800px" className="text-[#111111]">
                800px
              </option>
              <option value="1000px" className="text-[#111111]">
                1000px
              </option>
              <option value="fit" className="text-[#111111]">
                Full Width
              </option>
            </select>

            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  reader_theme: isDark ? 'paper' : 'dark',
                })
              }
              className="px-2.5 py-1 border border-current hover:bg-[#FFE600] hover:text-[#111111]"
            >
              {isDark ? 'Paper' : 'Dark'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Vertical Strip Area (Tap to toggle HUD) */}
      <main
        onClick={() => setHudVisible((v) => !v)}
        className={`mx-auto ${widthClass} min-h-[75vh] flex flex-col items-center`}
      >
        {loading ? (
          <div className="py-24 font-mono text-xs uppercase tracking-widest opacity-75">
            Memuat halaman chapter...
          </div>
        ) : error ? (
          <div className="my-12 mx-4 p-5 border-[1.5px] border-[#111111] bg-[#FFE600] text-[#111111] font-mono text-xs sm:text-sm">
            {error}
          </div>
        ) : pages.length === 0 ? (
          <div className="py-24 font-mono text-xs opacity-75">
            Tidak ada gambar ditemukan untuk chapter ini.
          </div>
        ) : (
          <div className="w-full flex flex-col">
            {pages.map((p, idx) => (
              <PageImage
                key={`${p.chapter_image_link}-${idx}`}
                src={p.chapter_image_link}
                pageNumber={p.image_number || idx + 1}
              />
            ))}
          </div>
        )}
      </main>

      {/* Bottom Chapter Navigation */}
      <footer
        className={`border-t-[1.5px] py-8 px-4 ${
          isDark
            ? 'bg-[#111111] border-white/20 text-[#F6F6F4]'
            : 'bg-[#F6F6F4] border-[#111111] text-[#111111]'
        }`}
      >
        <div className="max-w-2xl mx-auto space-y-5">
          {!user && (
            <div className="p-3 border border-current/40 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span>Login agar chapter yang dibaca masuk ke skor Leaderboard.</span>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-2.5 py-1 bg-[#FFE600] text-[#111111] font-bold"
              >
                Sign In
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 font-mono text-xs">
            <button
              type="button"
              disabled={!prevChapter}
              onClick={() => goToChapter(prevChapter)}
              className="py-3 px-3 border-[1.5px] border-current hover:bg-[#FFE600] hover:text-[#111111] disabled:opacity-30 disabled:pointer-events-none"
            >
              ← Prev Ch
            </button>

            <a
              href={
                inferredMangaSlug
                  ? `#/manga/${encodeURIComponent(inferredMangaSlug)}`
                  : '#/'
              }
              onClick={(e) => {
                e.preventDefault();
                onNavigate(
                  inferredMangaSlug
                    ? `#/manga/${encodeURIComponent(inferredMangaSlug)}`
                    : '#/'
                );
              }}
              className="py-3 px-3 border-[1.5px] border-current text-center hover:bg-[#FFE600] hover:text-[#111111]"
            >
              Chapters
            </a>

            <button
              type="button"
              disabled={!nextChapter}
              onClick={() => goToChapter(nextChapter)}
              className="py-3 px-3 border-[1.5px] border-current bg-[#FFE600] text-[#111111] font-bold hover:opacity-90 disabled:opacity-30 disabled:pointer-events-none"
            >
              Next Ch →
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
