import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug, getChapterPages, getMangaDetail } from '../lib/mangaApi';

function PageImage({
  src,
  saverSrc,
  proxyFallbackSrc,
  dataSaverMode,
  preloadAll,
  pageNumber,
}) {
  const [stage, setStage] = useState(0);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setStage(0);
    setRetryKey(0);
  }, [src, dataSaverMode]);

  if (stage >= 2) {
    return (
      <div className="w-full py-14 px-4 border-y border-white/10 bg-[#141418] text-center font-sans text-xs text-white/80 space-y-3">
        <div>Halaman {pageNumber} gagal dimuat dari server gambar.</div>
        <button
          type="button"
          onClick={() => {
            setStage(0);
            setRetryKey((k) => k + 1);
          }}
          className="px-3.5 py-1.5 rounded-md bg-white text-[#0A0A0B] font-semibold"
        >
          Muat Ulang Halaman {pageNumber}
        </button>
      </div>
    );
  }

  const primarySrc = dataSaverMode ? saverSrc || src : src;
  const activeSrc = stage === 0 ? primarySrc : proxyFallbackSrc || primarySrc;

  return (
    <img
      id={`page-${pageNumber}`}
      key={`${stage}-${retryKey}-${dataSaverMode ? 'ds' : 'hd'}`}
      src={activeSrc}
      alt={`Halaman ${pageNumber}`}
      loading={preloadAll || pageNumber <= 4 ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setStage((s) => s + 1)}
      className="w-full h-auto block select-none"
    />
  );
}

export default function ReadPage({ chapterEndpoint, mangaSlugParam, onNavigate, lang }) {
  const { user, isAdmin, setAuthModalOpen } = useAuth();
  const {
    preferences,
    updatePreferences,
    updateReadingProgress,
    markChapterCompleted,
  } = useLibrary();

  const cleanEp = cleanSlug(chapterEndpoint);

  const [chapterData, setChapterData] = useState(null);
  const [mangaMeta, setMangaMeta] = useState({
    mangaTitle: '',
    mangaThumb: '',
    chapters: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hudVisible, setHudVisible] = useState(true);
  const [scrollPct, setScrollPct] = useState(0);

  const completedTriggeredRef = useRef(false);
  const lastSavedPctRef = useRef(0);
  const lastScrollYRef = useRef(0);

  const resolvedMangaSlug = useMemo(() => {
    if (mangaSlugParam) return cleanSlug(mangaSlugParam);
    if (chapterData?.manga_id) return cleanSlug(chapterData.manga_id);
    return '';
  }, [mangaSlugParam, chapterData?.manga_id]);

  const effectiveLang = chapterData?.translated_lang || lang;

  useEffect(() => {
    completedTriggeredRef.current = false;
    lastSavedPctRef.current = 0;
    lastScrollYRef.current = 0;
    setScrollPct(0);
    setHudVisible(true);
    window.scrollTo({ top: 0 });
  }, [cleanEp]);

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

  useEffect(() => {
    if (!resolvedMangaSlug) return;
    let active = true;

    try {
      const cached = sessionStorage.getItem(
        `chapters_${resolvedMangaSlug}_${effectiveLang}`
      );
      if (cached) {
        const parsed = JSON.parse(cached);
        setMangaMeta(parsed);
        return;
      }
    } catch {}

    getMangaDetail(resolvedMangaSlug, effectiveLang)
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
            `chapters_${resolvedMangaSlug}_${effectiveLang}`,
            JSON.stringify(meta)
          );
        } catch {}
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [resolvedMangaSlug, effectiveLang]);

  const { prevChapter, nextChapter } = useMemo(() => {
    const list = mangaMeta.chapters || [];
    const currentIndex = list.findIndex(
      (ch) => cleanSlug(ch.chapter_endpoint) === cleanEp
    );
    if (currentIndex === -1) return { prevChapter: null, nextChapter: null };

    const current = list[currentIndex];
    const currentNum = String(current.chapter_num ?? '');
    const currentGroup = current.group_name || '';

    const newerCandidates = list
      .slice(0, currentIndex)
      .filter((ch) => String(ch.chapter_num ?? '') !== currentNum);
    let next = null;
    if (newerCandidates.length > 0) {
      const nearestNextNum = String(
        newerCandidates[newerCandidates.length - 1].chapter_num ?? ''
      );
      const sameNumGroup = newerCandidates.filter(
        (ch) => String(ch.chapter_num ?? '') === nearestNextNum
      );
      next =
        sameNumGroup.find((ch) => ch.group_name === currentGroup) ||
        sameNumGroup[0];
    }

    const olderCandidates = list
      .slice(currentIndex + 1)
      .filter((ch) => String(ch.chapter_num ?? '') !== currentNum);
    let prev = null;
    if (olderCandidates.length > 0) {
      const nearestPrevNum = String(olderCandidates[0].chapter_num ?? '');
      const sameNumGroup = olderCandidates.filter(
        (ch) => String(ch.chapter_num ?? '') === nearestPrevNum
      );
      prev =
        sameNumGroup.find((ch) => ch.group_name === currentGroup) ||
        sameNumGroup[0];
    }

    return { prevChapter: prev, nextChapter: next };
  }, [mangaMeta.chapters, cleanEp]);

  const goToChapterEndpoint = useCallback(
    (targetEndpoint) => {
      if (!targetEndpoint) return;
      const targetEp = cleanSlug(targetEndpoint);
      const query = resolvedMangaSlug
        ? `?manga=${encodeURIComponent(resolvedMangaSlug)}`
        : '';
      onNavigate(`#/read/${encodeURIComponent(targetEp)}${query}`);
    },
    [resolvedMangaSlug, onNavigate]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowLeft' && prevChapter) {
        goToChapterEndpoint(prevChapter.chapter_endpoint);
      }
      if (e.key === 'ArrowRight' && nextChapter) {
        goToChapterEndpoint(nextChapter.chapter_endpoint);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prevChapter, nextChapter, goToChapterEndpoint]);

  useEffect(() => {
    if (!chapterData) return;

    const chapterTitle = chapterData.chapter_name || cleanEp;

    if (resolvedMangaSlug) {
      updateReadingProgress({
        mangaSlug: resolvedMangaSlug,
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

      const delta = scrollTop - lastScrollYRef.current;
      if (scrollTop < 80 || pct >= 96) {
        setHudVisible(true);
      } else if (delta > 28) {
        setHudVisible(false);
      } else if (delta < -28) {
        setHudVisible(true);
      }
      lastScrollYRef.current = scrollTop;

      if (resolvedMangaSlug && Math.abs(pct - lastSavedPctRef.current) >= 15) {
        lastSavedPctRef.current = pct;
        updateReadingProgress({
          mangaSlug: resolvedMangaSlug,
          mangaTitle: mangaMeta.mangaTitle,
          mangaThumb: mangaMeta.mangaThumb,
          chapterEndpoint: cleanEp,
          chapterTitle,
          scrollPercent: pct,
        });
      }

      if (pct >= 85 && !completedTriggeredRef.current && resolvedMangaSlug) {
        completedTriggeredRef.current = true;
        markChapterCompleted({
          mangaSlug: resolvedMangaSlug,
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
    resolvedMangaSlug,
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
      ? 'max-w-[960px]'
      : 'max-w-[760px]';

  const pages = Array.isArray(chapterData?.chapter_image)
    ? chapterData.chapter_image
    : [];

  const handleJumpPage = (pageNum) => {
    const el = document.getElementById(`page-${pageNum}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className={`min-h-screen w-full transition-colors ${
        isDark ? 'bg-[#09090B] text-[#F4F4F6]' : 'bg-[#F4F4F2] text-[#111111]'
      }`}
    >
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-transform duration-200 ${
          hudVisible ? 'translate-y-0' : '-translate-y-full'
        } ${
          isDark
            ? 'bg-[#0E0E12]/92 border-white/10 text-[#F4F4F6]'
            : 'bg-[#F4F4F2]/92 border-black/10 text-[#111111]'
        }`}
      >
        <div className="max-w-5xl mx-auto px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <a
              href={
                resolvedMangaSlug
                  ? `#/manga/${encodeURIComponent(resolvedMangaSlug)}`
                  : '#/'
              }
              onClick={(e) => {
                e.preventDefault();
                onNavigate(
                  resolvedMangaSlug
                    ? `#/manga/${encodeURIComponent(resolvedMangaSlug)}`
                    : '#/'
                );
              }}
              className="px-2.5 py-1 rounded-md border border-current/20 font-sans text-xs font-medium hover:bg-white hover:text-[#0A0A0B] shrink-0 transition-colors"
            >
              ← Detail
            </a>

            {mangaMeta.chapters.length > 0 ? (
              <select
                aria-label="Pilih Chapter"
                value={cleanEp}
                onChange={(e) => goToChapterEndpoint(e.target.value)}
                className={`min-w-0 max-w-[155px] sm:max-w-xs truncate px-2 py-1 rounded-md border border-current/20 bg-transparent font-sans text-xs font-medium focus:outline-none ${
                  isDark ? 'text-[#F4F4F6]' : 'text-[#111111]'
                }`}
              >
                {mangaMeta.chapters.map((ch) => (
                  <option
                    key={ch.chapter_endpoint}
                    value={cleanSlug(ch.chapter_endpoint)}
                    className="text-[#111111]"
                  >
                    {ch.chapter_title}
                  </option>
                ))}
              </select>
            ) : (
              <div className="truncate font-sans text-xs sm:text-sm font-medium">
                {chapterData?.chapter_name || cleanEp}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-mono text-[11px] shrink-0">
            <span className="px-1.5 py-1 opacity-65 hidden sm:inline">
              {scrollPct}%
            </span>

            {/* Superior Admin Feature: Preload All Pages & Quick Page Jump */}
            {isAdmin && pages.length > 0 && (
              <>
                <select
                  aria-label="Lompat Halaman"
                  defaultValue="1"
                  onChange={(e) => handleJumpPage(e.target.value)}
                  className={`hidden sm:block px-1.5 py-1 rounded-md border border-current/20 bg-transparent ${
                    isDark ? 'text-[#F4F4F6]' : 'text-[#111111]'
                  }`}
                  title="Admin Quick Jump Page"
                >
                  {pages.map((p, i) => {
                    const num = p.image_number || i + 1;
                    return (
                      <option key={num} value={num} className="text-[#111111]">
                        P.{num}/{pages.length}
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    updatePreferences({ preload_all: !preferences.preload_all })
                  }
                  title="Admin Turbo Preload: muat seluruh halaman sekaligus"
                  className={`px-2 py-1 rounded-md border transition-colors ${
                    preferences.preload_all
                      ? 'bg-white text-[#0A0A0B] border-white font-semibold'
                      : 'border-current/20 opacity-85 hover:opacity-100'
                  }`}
                >
                  ⚡Preload
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                updatePreferences({ data_saver: !preferences.data_saver })
              }
              title="Toggle Kualitas HD / Hemat Kuota"
              className={`px-2 py-1 rounded-md border transition-colors ${
                preferences.data_saver
                  ? 'bg-white text-[#0A0A0B] border-white font-semibold'
                  : 'border-current/20 opacity-85 hover:opacity-100'
              }`}
            >
              {preferences.data_saver ? 'Lite' : 'HD'}
            </button>

            <select
              aria-label="Lebar Halaman"
              value={preferences.reader_width}
              onChange={(e) =>
                updatePreferences({ reader_width: e.target.value })
              }
              className={`hidden md:block px-2 py-1 rounded-md border border-current/20 bg-transparent ${
                isDark ? 'text-[#F4F4F6]' : 'text-[#111111]'
              }`}
            >
              <option value="800px" className="text-[#111111]">
                760px
              </option>
              <option value="1000px" className="text-[#111111]">
                960px
              </option>
              <option value="fit" className="text-[#111111]">
                Full
              </option>
            </select>

            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  reader_theme: isDark ? 'paper' : 'dark',
                })
              }
              className="px-2 py-1 rounded-md border border-current/20 hover:bg-white hover:text-[#0A0A0B] transition-colors"
            >
              {isDark ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>
      </header>

      <main
        onClick={() => setHudVisible((v) => !v)}
        className={`mx-auto ${widthClass} min-h-[75vh] flex flex-col items-center`}
      >
        {loading ? (
          <div className="py-28 font-sans text-xs tracking-wide opacity-70">
            Memuat halaman chapter...
          </div>
        ) : error ? (
          <div className="my-12 mx-4 p-5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-200 font-sans text-xs sm:text-sm">
            {error}
          </div>
        ) : pages.length === 0 ? (
          <div className="py-28 font-sans text-xs opacity-70">
            Tidak ada gambar ditemukan untuk chapter ini.
          </div>
        ) : (
          <div className="w-full flex flex-col">
            {pages.map((p, idx) => (
              <PageImage
                key={`${p.chapter_image_link}-${idx}`}
                src={p.chapter_image_link}
                saverSrc={p.saver_direct_link}
                proxyFallbackSrc={p.proxy_fallback_link}
                dataSaverMode={Boolean(preferences.data_saver)}
                preloadAll={Boolean(isAdmin && preferences.preload_all)}
                pageNumber={p.image_number || idx + 1}
              />
            ))}
          </div>
        )}
      </main>

      <footer
        className={`border-t py-7 px-4 ${
          isDark
            ? 'bg-[#0E0E12] border-white/10 text-[#F4F4F6]'
            : 'bg-[#F4F4F2] border-black/10 text-[#111111]'
        }`}
      >
        <div className="max-w-xl mx-auto space-y-4">
          {!user && (
            <div className="p-3.5 rounded-lg border border-current/15 flex flex-wrap items-center justify-between gap-2 font-sans text-xs">
              <span>Login agar chapter yang dibaca masuk ke skor Leaderboard.</span>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3 py-1.5 rounded-md bg-white text-[#0A0A0B] font-semibold"
              >
                Sign In
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 font-sans text-xs font-medium">
            <button
              type="button"
              disabled={!prevChapter}
              onClick={() => goToChapterEndpoint(prevChapter.chapter_endpoint)}
              className="py-2.5 px-2 sm:px-3 rounded-lg border border-current/20 hover:bg-white hover:text-[#0A0A0B] disabled:opacity-30 disabled:pointer-events-none transition-colors truncate"
            >
              ← Prev
            </button>

            <a
              href={
                resolvedMangaSlug
                  ? `#/manga/${encodeURIComponent(resolvedMangaSlug)}`
                  : '#/'
              }
              onClick={(e) => {
                e.preventDefault();
                onNavigate(
                  resolvedMangaSlug
                    ? `#/manga/${encodeURIComponent(resolvedMangaSlug)}`
                    : '#/'
                );
              }}
              className="py-2.5 px-2 sm:px-3 rounded-lg border border-current/20 text-center hover:bg-white hover:text-[#0A0A0B] transition-colors truncate"
            >
              Chapters
            </a>

            <button
              type="button"
              disabled={!nextChapter}
              onClick={() => goToChapterEndpoint(nextChapter.chapter_endpoint)}
              className="py-2.5 px-2 sm:px-3 rounded-lg bg-white text-[#0A0A0B] font-semibold hover:bg-white/90 disabled:opacity-30 disabled:pointer-events-none transition-colors truncate"
            >
              Next →
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
