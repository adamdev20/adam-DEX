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
  pagedMode,
}) {
  const [stage, setStage] = useState(0);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setStage(0);
    setRetryKey(0);
  }, [src, dataSaverMode]);

  if (stage >= 2) {
    return (
      <div className="w-full py-16 px-4 bg-[#111114] text-center font-sans text-xs text-white/80 space-y-3">
        <div>Halaman {pageNumber} gagal dimuat.</div>
        <button
          type="button"
          onClick={() => {
            setStage(0);
            setRetryKey((k) => k + 1);
          }}
          className="px-3.5 py-1.5 rounded-lg bg-white text-[#09090B] font-semibold"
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
      data-page={pageNumber}
      key={`${stage}-${retryKey}-${dataSaverMode ? 'ds' : 'hd'}`}
      src={activeSrc}
      alt={`Halaman ${pageNumber}`}
      loading={pagedMode || preloadAll || pageNumber <= 4 ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setStage((s) => s + 1)}
      className={
        pagedMode
          ? 'max-h-[88vh] w-auto max-w-full mx-auto object-contain select-none'
          : 'w-full h-auto block select-none'
      }
    />
  );
}

export default function ReadPage({ chapterEndpoint, mangaSlugParam, onNavigate, lang }) {
  const { user, isStaff, setAuthModalOpen } = useAuth();
  const {
    historyMap,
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
  const [currentPage, setCurrentPage] = useState(1);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState(0); // 0 = off, 1, 2, 3

  const completedTriggeredRef = useRef(false);
  const initialResumedRef = useRef(false);
  const lastSavedPageRef = useRef(1);
  const lastScrollYRef = useRef(0);

  const resolvedMangaSlug = useMemo(() => {
    if (mangaSlugParam) return cleanSlug(mangaSlugParam);
    if (chapterData?.manga_id) return cleanSlug(chapterData.manga_id);
    return '';
  }, [mangaSlugParam, chapterData?.manga_id]);

  const effectiveLang = chapterData?.translated_lang || lang;
  const readerMode = preferences.reader_mode || 'strip'; // 'strip' | 'rtl' | 'ltr'

  useEffect(() => {
    completedTriggeredRef.current = false;
    initialResumedRef.current = false;
    lastSavedPageRef.current = 1;
    lastScrollYRef.current = 0;
    setCurrentPage(1);
    setAutoScrollSpeed(0);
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
        setMangaMeta(JSON.parse(cached));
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

  const pages = useMemo(
    () => (Array.isArray(chapterData?.chapter_image) ? chapterData.chapter_image : []),
    [chapterData]
  );

  // Page-Level Resume saat membuka ulang chapter yang sempat terjeda
  useEffect(() => {
    if (!chapterData || pages.length === 0 || initialResumedRef.current) return;
    initialResumedRef.current = true;

    const saved = historyMap[resolvedMangaSlug];
    if (
      saved &&
      cleanSlug(saved.last_chapter_endpoint) === cleanEp &&
      saved.last_page_number > 1 &&
      saved.last_page_number < pages.length
    ) {
      const targetPage = saved.last_page_number;
      setCurrentPage(targetPage);
      if (readerMode === 'strip') {
        setTimeout(() => {
          const el = document.getElementById(`page-${targetPage}`);
          if (el) el.scrollIntoView({ behavior: 'auto', block: 'start' });
        }, 120);
      }
    }
  }, [chapterData, pages.length, historyMap, resolvedMangaSlug, cleanEp, readerMode]);

  // Auto-Scroll Engine (khusus mode Long-Strip)
  useEffect(() => {
    if (autoScrollSpeed <= 0 || readerMode !== 'strip') return;
    const pixelsPerTick = autoScrollSpeed === 1 ? 2 : autoScrollSpeed === 2 ? 4 : 7;
    const timer = setInterval(() => {
      window.scrollBy(0, pixelsPerTick);
      const doc = document.documentElement;
      if (window.scrollY + window.innerHeight >= doc.scrollHeight - 4) {
        setAutoScrollSpeed(0);
      }
    }, 16);
    return () => clearInterval(timer);
  }, [autoScrollSpeed, readerMode]);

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
      onNavigate(`/read/${encodeURIComponent(targetEp)}${query}`);
    },
    [resolvedMangaSlug, onNavigate]
  );

  const triggerChapterDone = useCallback(() => {
    if (completedTriggeredRef.current || !resolvedMangaSlug || !chapterData) return;
    completedTriggeredRef.current = true;
    markChapterCompleted({
      mangaSlug: resolvedMangaSlug,
      mangaTitle: mangaMeta.mangaTitle,
      mangaThumb: mangaMeta.mangaThumb,
      chapterEndpoint: cleanEp,
      chapterTitle: chapterData.chapter_name || cleanEp,
    });
  }, [
    resolvedMangaSlug,
    chapterData,
    mangaMeta.mangaTitle,
    mangaMeta.mangaThumb,
    cleanEp,
    markChapterCompleted,
  ]);

  // Step page in Paged Mode (RTL / LTR)
  const stepPaged = useCallback(
    (delta) => {
      if (pages.length === 0) return;
      const nextIdx = currentPage + delta;
      if (nextIdx < 1) {
        if (prevChapter) goToChapterEndpoint(prevChapter.chapter_endpoint);
        return;
      }
      if (nextIdx > pages.length) {
        triggerChapterDone();
        if (nextChapter) goToChapterEndpoint(nextChapter.chapter_endpoint);
        return;
      }
      setCurrentPage(nextIdx);
      const pct = Math.round((nextIdx / pages.length) * 100);
      if (resolvedMangaSlug && chapterData) {
        updateReadingProgress({
          mangaSlug: resolvedMangaSlug,
          mangaTitle: mangaMeta.mangaTitle,
          mangaThumb: mangaMeta.mangaThumb,
          chapterEndpoint: cleanEp,
          chapterTitle: chapterData.chapter_name || cleanEp,
          pageNumber: nextIdx,
          scrollPercent: pct,
        });
      }
      if (pct >= 85) {
        triggerChapterDone();
      }
    },
    [
      pages.length,
      currentPage,
      prevChapter,
      nextChapter,
      goToChapterEndpoint,
      triggerChapterDone,
      resolvedMangaSlug,
      chapterData,
      mangaMeta.mangaTitle,
      mangaMeta.mangaThumb,
      cleanEp,
      updateReadingProgress,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (readerMode === 'strip') {
        if (e.key === 'ArrowLeft' && prevChapter) {
          goToChapterEndpoint(prevChapter.chapter_endpoint);
        }
        if (e.key === 'ArrowRight' && nextChapter) {
          goToChapterEndpoint(nextChapter.chapter_endpoint);
        }
      } else {
        const isRtl = readerMode === 'rtl';
        if (e.key === 'ArrowLeft') stepPaged(isRtl ? 1 : -1);
        if (e.key === 'ArrowRight') stepPaged(isRtl ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readerMode, prevChapter, nextChapter, goToChapterEndpoint, stepPaged]);

  // Scroll tracking untuk Long-Strip mode
  useEffect(() => {
    if (!chapterData || readerMode !== 'strip') return;

    const chapterTitle = chapterData.chapter_name || cleanEp;

    if (resolvedMangaSlug) {
      updateReadingProgress({
        mangaSlug: resolvedMangaSlug,
        mangaTitle: mangaMeta.mangaTitle,
        mangaThumb: mangaMeta.mangaThumb,
        chapterEndpoint: cleanEp,
        chapterTitle,
        pageNumber: currentPage,
        scrollPercent: 5,
      });
    }

    const handleScroll = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const pct = maxScroll <= 0 ? 100 : Math.round((scrollTop / maxScroll) * 100);

      // Deteksi nomor halaman aktif berdasarkan posisi viewport
      const imgEls = document.querySelectorAll('img[data-page]');
      let detectedPage = 1;
      for (const el of imgEls) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.45) {
          detectedPage = Number(el.getAttribute('data-page')) || detectedPage;
        } else {
          break;
        }
      }
      setCurrentPage(detectedPage);

      const delta = scrollTop - lastScrollYRef.current;
      if (scrollTop < 80 || pct >= 95) {
        setHudVisible(true);
      } else if (delta > 30) {
        setHudVisible(false);
      } else if (delta < -30) {
        setHudVisible(true);
      }
      lastScrollYRef.current = scrollTop;

      if (
        resolvedMangaSlug &&
        Math.abs(detectedPage - lastSavedPageRef.current) >= 2
      ) {
        lastSavedPageRef.current = detectedPage;
        updateReadingProgress({
          mangaSlug: resolvedMangaSlug,
          mangaTitle: mangaMeta.mangaTitle,
          mangaThumb: mangaMeta.mangaThumb,
          chapterEndpoint: cleanEp,
          chapterTitle,
          pageNumber: detectedPage,
          scrollPercent: pct,
        });
      }

      if (pct >= 85) {
        triggerChapterDone();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [
    chapterData,
    readerMode,
    cleanEp,
    resolvedMangaSlug,
    mangaMeta.mangaTitle,
    mangaMeta.mangaThumb,
    currentPage,
    updateReadingProgress,
    triggerChapterDone,
  ]);

  const isDark = preferences.reader_theme !== 'paper';
  const widthClass =
    preferences.reader_width === 'fit'
      ? 'max-w-full'
      : preferences.reader_width === '1000px'
      ? 'max-w-[960px]'
      : 'max-w-[760px]';

  const activePagedItem = pages[Math.max(0, Math.min(pages.length - 1, currentPage - 1))];

  const handleSurfaceClick = (e) => {
    if (readerMode === 'strip') {
      setHudVisible((v) => !v);
      return;
    }
    const xRatio = e.clientX / window.innerWidth;
    if (xRatio < 0.32) {
      stepPaged(readerMode === 'rtl' ? 1 : -1);
    } else if (xRatio > 0.68) {
      stepPaged(readerMode === 'rtl' ? -1 : 1);
    } else {
      setHudVisible((v) => !v);
    }
  };

  const cycleReaderMode = () => {
    const order = ['strip', 'rtl', 'ltr'];
    const next = order[(order.indexOf(readerMode) + 1) % order.length];
    setAutoScrollSpeed(0);
    updatePreferences({ reader_mode: next });
  };

  return (
    <div
      className={`min-h-screen w-full transition-colors ${
        isDark ? 'bg-[#09090B] text-[#F4F4F6]' : 'bg-[#F4F4F2] text-[#111111]'
      }`}
    >
      {/* Main Canvas */}
      <main
        onClick={handleSurfaceClick}
        className={`mx-auto ${
          readerMode === 'strip' ? widthClass : 'max-w-5xl justify-center'
        } min-h-[85vh] flex flex-col items-center cursor-pointer`}
      >
        {loading ? (
          <div className="py-32 font-sans text-xs tracking-wide opacity-70">
            Memuat halaman chapter...
          </div>
        ) : error ? (
          <div className="my-16 mx-4 p-5 rounded-xl bg-red-500/10 text-red-200 font-sans text-xs sm:text-sm">
            {error}
          </div>
        ) : pages.length === 0 ? (
          <div className="py-32 font-sans text-xs opacity-70">
            Tidak ada gambar ditemukan untuk chapter ini.
          </div>
        ) : readerMode === 'strip' ? (
          <div className="w-full flex flex-col">
            {pages.map((p, idx) => (
              <PageImage
                key={`${p.chapter_image_link}-${idx}`}
                src={p.chapter_image_link}
                saverSrc={p.saver_direct_link}
                proxyFallbackSrc={p.proxy_fallback_link}
                dataSaverMode={Boolean(preferences.data_saver)}
                preloadAll={Boolean(isStaff && preferences.preload_all)}
                pageNumber={p.image_number || idx + 1}
                pagedMode={false}
              />
            ))}
          </div>
        ) : (
          activePagedItem && (
            <div className="w-full min-h-[85vh] flex items-center justify-center py-4 px-2">
              <PageImage
                key={`paged-${currentPage}`}
                src={activePagedItem.chapter_image_link}
                saverSrc={activePagedItem.saver_direct_link}
                proxyFallbackSrc={activePagedItem.proxy_fallback_link}
                dataSaverMode={Boolean(preferences.data_saver)}
                preloadAll={true}
                pageNumber={currentPage}
                pagedMode={true}
              />
            </div>
          )
        )}
      </main>

      {/* Chapter End Navigation (Long-Strip) */}
      {readerMode === 'strip' && !loading && pages.length > 0 && (
        <footer className="py-12 px-4">
          <div className="max-w-lg mx-auto space-y-4">
            {!user && (
              <div className="p-4 rounded-2xl bg-[#111114] text-[#F4F4F6] flex flex-wrap items-center justify-between gap-2 font-sans text-xs">
                <span>Login agar skor bacaanmu tercatat di Leaderboard.</span>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-white text-[#09090B] font-semibold"
                >
                  Sign In
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 font-sans text-xs font-medium">
              <button
                type="button"
                disabled={!prevChapter}
                onClick={() => goToChapterEndpoint(prevChapter.chapter_endpoint)}
                className="py-3 px-3 rounded-xl bg-[#111114] text-white hover:bg-[#18181D] disabled:opacity-30 disabled:pointer-events-none transition-colors truncate"
              >
                ← Prev
              </button>

              <a
                href={
                  resolvedMangaSlug
                    ? `/manga/${encodeURIComponent(resolvedMangaSlug)}`
                    : '/'
                }
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(
                    resolvedMangaSlug
                      ? `/manga/${encodeURIComponent(resolvedMangaSlug)}`
                      : '/'
                  );
                }}
                className="py-3 px-3 rounded-xl bg-[#111114] text-white text-center hover:bg-[#18181D] transition-colors truncate"
              >
                Chapters
              </a>

              <button
                type="button"
                disabled={!nextChapter}
                onClick={() => goToChapterEndpoint(nextChapter.chapter_endpoint)}
                className="py-3 px-3 rounded-xl bg-white text-[#09090B] font-semibold hover:bg-white/90 disabled:opacity-30 disabled:pointer-events-none transition-colors truncate"
              >
                Next →
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Floating Bottom Island HUD */}
      <div
        className={`fixed bottom-4 inset-x-0 z-40 px-3 flex justify-center pointer-events-none transition-all duration-200 ${
          hudVisible ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0'
        }`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto max-w-full flex items-center gap-1.5 sm:gap-2 px-3 py-2 rounded-2xl bg-[#111114]/95 text-[#F4F4F6] border border-white/10 shadow-2xl backdrop-blur-md overflow-x-auto no-scrollbar"
        >
          <a
            href={
              resolvedMangaSlug
                ? `/manga/${encodeURIComponent(resolvedMangaSlug)}`
                : '/'
            }
            onClick={(e) => {
              e.preventDefault();
              onNavigate(
                resolvedMangaSlug
                  ? `/manga/${encodeURIComponent(resolvedMangaSlug)}`
                  : '/'
              );
            }}
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white hover:text-[#09090B] font-sans text-xs font-medium shrink-0 transition-colors"
          >
            ←
          </a>

          {mangaMeta.chapters.length > 0 ? (
            <select
              aria-label="Pilih Chapter"
              value={cleanEp}
              onChange={(e) => goToChapterEndpoint(e.target.value)}
              className="max-w-[130px] sm:max-w-[190px] truncate px-2 py-1.5 rounded-lg bg-white/[0.07] font-sans text-xs font-medium text-white focus:outline-none"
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
            <span className="font-sans text-xs font-medium truncate max-w-[120px]">
              {chapterData?.chapter_name || cleanEp}
            </span>
          )}

          {pages.length > 0 && (
            <span className="font-mono text-[11px] text-[#8E8E98] px-1.5 shrink-0">
              {currentPage}/{pages.length}
            </span>
          )}

          {/* Mode Baca: Strip / RTL / LTR */}
          <button
            type="button"
            onClick={cycleReaderMode}
            title="Ubah Mode Baca (Vertical Strip / Manga RTL / Paged LTR)"
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/15 font-mono text-[11px] font-semibold uppercase shrink-0"
          >
            {readerMode === 'strip'
              ? 'Strip'
              : readerMode === 'rtl'
              ? 'RTL'
              : 'LTR'}
          </button>

          {/* Auto-Scroll (khusus Strip) */}
          {readerMode === 'strip' && (
            <button
              type="button"
              onClick={() => setAutoScrollSpeed((s) => (s + 1) % 4)}
              title="Auto-Scroll"
              className={`px-2.5 py-1.5 rounded-lg font-mono text-[11px] shrink-0 transition-colors ${
                autoScrollSpeed > 0
                  ? 'bg-white text-[#09090B] font-bold'
                  : 'bg-white/[0.07] text-[#8E8E98] hover:text-white'
              }`}
            >
              {autoScrollSpeed > 0 ? `Scroll ${autoScrollSpeed}x` : 'Auto'}
            </button>
          )}

          {/* Staff Turbo Preload */}
          {isStaff && (
            <button
              type="button"
              onClick={() =>
                updatePreferences({ preload_all: !preferences.preload_all })
              }
              title="Staff Turbo Preload"
              className={`px-2 py-1.5 rounded-lg font-mono text-[11px] shrink-0 ${
                preferences.preload_all
                  ? 'bg-white text-[#09090B] font-bold'
                  : 'bg-white/[0.07] text-[#8E8E98] hover:text-white'
              }`}
            >
              ⚡
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              updatePreferences({ data_saver: !preferences.data_saver })
            }
            className={`px-2 py-1.5 rounded-lg font-mono text-[11px] shrink-0 ${
              preferences.data_saver
                ? 'bg-white text-[#09090B] font-semibold'
                : 'bg-white/[0.07] text-[#8E8E98] hover:text-white'
            }`}
          >
            {preferences.data_saver ? 'Lite' : 'HD'}
          </button>

          <button
            type="button"
            onClick={() =>
              updatePreferences({
                reader_theme: isDark ? 'paper' : 'dark',
              })
            }
            className="px-2 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/15 font-mono text-[11px] shrink-0"
          >
            {isDark ? '☀' : '☾'}
          </button>
        </div>
      </div>
    </div>
  );
}
