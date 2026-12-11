import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug, getMangaDetail, proxyImageUrl } from '../lib/mangaApi';

const STATUS_OPTIONS = [
  { value: 'reading', label: 'Reading' },
  { value: 'plan', label: 'Plan to Read' },
  { value: 'completed', label: 'Completed' },
  { value: 'dropped', label: 'Dropped' },
];

export default function DetailPage({ slug, onNavigate, lang, onLangChange }) {
  const { user, isAdmin, setAuthModalOpen } = useAuth();
  const {
    bookmarks,
    historyMap,
    featuredManga,
    saveBookmark,
    removeBookmark,
    pinFeaturedManga,
    unpinFeaturedManga,
  } = useLibrary();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [chapterFilter, setChapterFilter] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [dedupeChapters, setDedupeChapters] = useState(false);
  const [bookmarkNotice, setBookmarkNotice] = useState('');
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);

  const cleanedSlug = cleanSlug(slug);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSynopsisExpanded(false);

    getMangaDetail(cleanedSlug, lang)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        if (Array.isArray(data?.chapter)) {
          try {
            sessionStorage.setItem(
              `chapters_${cleanedSlug}_${lang}`,
              JSON.stringify({
                mangaTitle: data.title,
                mangaThumb: data.thumb,
                chapters: data.chapter,
              })
            );
          } catch {}
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Gagal memuat detail komik.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cleanedSlug, lang]);

  const currentBookmark = bookmarks.find(
    (b) => cleanSlug(b.manga_slug) === cleanedSlug
  );
  const isPinnedFeatured = featuredManga.some(
    (f) => cleanSlug(f.manga_slug) === cleanedSlug
  );
  const mangaHistory = historyMap[cleanedSlug];
  const readChaptersSet = useMemo(
    () => new Set(mangaHistory?.read_chapters || []),
    [mangaHistory]
  );

  const filteredChapters = useMemo(() => {
    let rawList = Array.isArray(detail?.chapter) ? [...detail.chapter] : [];

    if (dedupeChapters) {
      const seen = new Set();
      rawList = rawList.filter((ch) => {
        const key = String(ch.chapter_num || ch.chapter_endpoint);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    const ordered = sortAsc ? rawList.reverse() : rawList;
    if (!chapterFilter.trim()) return ordered;
    const q = chapterFilter.toLowerCase();
    return ordered.filter(
      (ch) =>
        (ch.chapter_title || '').toLowerCase().includes(q) ||
        (ch.group_name || '').toLowerCase().includes(q)
    );
  }, [detail, sortAsc, dedupeChapters, chapterFilter]);

  const handleBookmarkAction = async (status = 'reading') => {
    if (!detail) return;
    setBookmarkNotice('');
    try {
      await saveBookmark(
        {
          slug: cleanedSlug,
          title: detail.title,
          thumb: detail.thumb,
          type: detail.type,
        },
        status
      );
      setBookmarkNotice(
        user ? 'Tersimpan di Cloud Library.' : 'Tersimpan di browser lokal.'
      );
    } catch (err) {
      setBookmarkNotice(err.message);
    }
  };

  const handleToggleFeatured = async () => {
    if (!detail || !isAdmin) return;
    setPinBusy(true);
    setBookmarkNotice('');
    try {
      if (isPinnedFeatured) {
        await unpinFeaturedManga(cleanedSlug);
        setBookmarkNotice('Dihapus dari Pilihan Admin di Beranda.');
      } else {
        await pinFeaturedManga({
          slug: cleanedSlug,
          title: detail.title,
          thumb: detail.thumb,
          type: detail.type,
          note: 'ADMIN PICK',
        });
        setBookmarkNotice('Disematkan ke Pilihan Admin di Beranda.');
      }
    } catch (err) {
      setBookmarkNotice(err.message);
    } finally {
      setPinBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6 animate-pulse">
        <div className="h-4 w-32 bg-[#16161B] rounded" />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
          <div className="md:col-span-4 h-44 md:h-auto md:aspect-[2/3] bg-[#16161B] rounded-xl" />
          <div className="md:col-span-8 space-y-4">
            <div className="h-8 w-3/4 bg-[#16161B] rounded" />
            <div className="h-4 w-1/2 bg-[#16161B] rounded" />
            <div className="h-28 w-full bg-[#16161B] rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-5 font-sans text-sm text-red-200">
          {error || 'Komik tidak ditemukan.'}
        </div>
      </div>
    );
  }

  const allChapters = Array.isArray(detail.chapter) ? detail.chapter : [];
  const firstChapter = allChapters[allChapters.length - 1];
  const resumeEndpoint =
    mangaHistory?.last_chapter_endpoint ||
    (firstChapter ? cleanSlug(firstChapter.chapter_endpoint) : '');

  const otherLang = lang === 'id' ? 'en' : 'id';
  const synopsisParagraphs = detail.synopsis
    ? detail.synopsis.split(/\n\s*\n/).filter(Boolean)
    : [];
  const isLongSynopsis = detail.synopsis && detail.synopsis.length > 340;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <div className="mb-4 sm:mb-6">
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('#/');
          }}
          className="inline-flex items-center gap-1.5 font-sans text-xs text-[#8E8E98] hover:text-white transition-colors"
        >
          ← Kembali ke Katalog
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-start">
        <aside className="md:col-span-4 lg:col-span-3 md:sticky md:top-20 space-y-3 sm:space-y-4">
          <div className="rounded-xl border border-white/10 bg-[#121216] overflow-hidden p-3.5 sm:p-4 md:p-0">
            <div className="flex md:block gap-3.5 sm:gap-4 items-start">
              <div className="w-24 sm:w-28 md:w-full aspect-[2/3] shrink-0 rounded-lg md:rounded-none overflow-hidden bg-[#19191F] border border-white/10 md:border-0">
                {detail.thumb ? (
                  <img
                    src={proxyImageUrl(detail.thumb)}
                    alt={detail.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-mono text-[10px] text-[#6E6E78]">
                    NO COVER
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 md:hidden space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <span className="px-1.5 py-0.5 rounded bg-white text-[#0A0A0B] font-semibold">
                    {detail.type}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/90">
                    {detail.status}
                  </span>
                  {detail.year && (
                    <span className="text-[#8E8E98]">{detail.year}</span>
                  )}
                </div>
                <h1 className="font-sans text-base sm:text-lg font-bold text-white leading-snug line-clamp-3">
                  {detail.title}
                </h1>
                <p className="font-sans text-xs text-[#8E8E98] truncate">
                  {detail.author}
                </p>
              </div>
            </div>

            <div className="mt-3.5 md:mt-0 md:p-4 space-y-2.5">
              {resumeEndpoint && (
                <a
                  href={`#/read/${encodeURIComponent(resumeEndpoint)}?manga=${encodeURIComponent(cleanedSlug)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(
                      `#/read/${encodeURIComponent(resumeEndpoint)}?manga=${encodeURIComponent(cleanedSlug)}`
                    );
                  }}
                  className="block w-full py-2.5 px-3 rounded-lg text-center bg-white text-[#0A0A0B] hover:bg-white/90 font-sans text-xs font-semibold transition-colors"
                >
                  {mangaHistory
                    ? `Lanjut: ${mangaHistory.last_chapter_title}`
                    : `Mulai Baca (${firstChapter?.chapter_title || 'Ch. 1'})`}
                </a>
              )}

              {currentBookmark ? (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <select
                      value={currentBookmark.status}
                      onChange={(e) => handleBookmarkAction(e.target.value)}
                      disabled={!user}
                      title={
                        user
                          ? 'Ubah status baca'
                          : 'Login untuk mengatur kategori status baca'
                      }
                      className="flex-1 rounded-lg bg-[#0A0A0B] border border-white/15 px-2.5 py-2 font-sans text-xs text-white"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeBookmark(cleanedSlug)}
                      className="px-3 py-2 rounded-lg border border-white/15 bg-[#0A0A0B] hover:border-red-400/50 hover:text-red-300 font-sans text-xs text-[#8E8E98] transition-colors"
                    >
                      Hapus
                    </button>
                  </div>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="w-full text-left font-sans text-[11px] text-[#8E8E98] hover:text-white underline"
                    >
                      Login untuk ubah status & cloud sync
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleBookmarkAction('reading')}
                  className="w-full py-2.5 px-3 rounded-lg bg-[#19191F] hover:bg-white/10 border border-white/15 font-sans text-xs font-medium text-white transition-colors"
                >
                  + Simpan ke Library
                </button>
              )}

              {/* Superior Admin Control: Pin/Unpin to Featured */}
              {isAdmin && (
                <button
                  type="button"
                  disabled={pinBusy}
                  onClick={handleToggleFeatured}
                  className={`w-full py-2 px-3 rounded-lg border font-mono text-[11px] font-semibold transition-colors ${
                    isPinnedFeatured
                      ? 'border-white bg-white/15 text-white'
                      : 'border-white/20 bg-[#0A0A0B] text-[#8E8E98] hover:text-white hover:border-white/40'
                  }`}
                >
                  {isPinnedFeatured
                    ? '★ Terpasang di Pilihan Admin'
                    : '☆ Pin ke Pilihan Admin'}
                </button>
              )}

              {bookmarkNotice && (
                <div className="rounded-md font-sans text-[11px] text-white/90 bg-white/10 px-2.5 py-1.5 border border-white/15">
                  {bookmarkNotice}
                </div>
              )}
            </div>
          </div>

          <div className="hidden md:block rounded-xl border border-white/10 bg-[#121216] p-4 font-sans text-xs space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-[#8E8E98]">Format</span>
              <span className="font-medium text-white">{detail.type || '-'}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#8E8E98]">Status</span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white/10 text-white">
                {detail.status || '-'}
              </span>
            </div>
            {detail.year && (
              <div className="flex justify-between items-center">
                <span className="text-[#8E8E98]">Tahun Rilis</span>
                <span className="font-mono text-white">{detail.year}</span>
              </div>
            )}
            <div className="flex justify-between items-start gap-4 pt-1 border-t border-white/[0.06]">
              <span className="text-[#8E8E98] shrink-0">Author</span>
              <span className="font-medium text-white text-right">
                {detail.author || '-'}
              </span>
            </div>
          </div>
        </aside>

        <main className="md:col-span-8 lg:col-span-9 space-y-5 sm:space-y-7">
          <section className="rounded-xl border border-white/10 bg-[#121216] p-4 sm:p-6 space-y-4">
            <div className="hidden md:block">
              <h1 className="font-sans text-2xl lg:text-3xl font-bold tracking-tight text-white leading-snug">
                {detail.title}
              </h1>
              {detail.alt_title && (
                <p className="font-sans text-xs sm:text-sm text-[#8E8E98] mt-1">
                  {detail.alt_title}
                </p>
              )}
            </div>

            {Array.isArray(detail.genre_list) && detail.genre_list.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {detail.genre_list.map((g, i) => (
                  <span
                    key={`${g.genre_name}-${i}`}
                    className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md border border-white/10 bg-[#19191F] font-sans text-[11px] sm:text-xs text-white/85"
                  >
                    {g.genre_name}
                  </span>
                ))}
              </div>
            )}

            <div className="md:pt-3 md:border-t md:border-white/[0.08]">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#8E8E98] mb-2">
                Sinopsis
              </h2>
              {synopsisParagraphs.length > 0 ? (
                <div className="space-y-2.5">
                  <div
                    className={`font-sans text-xs sm:text-sm text-white/85 leading-relaxed space-y-2.5 ${
                      !synopsisExpanded && isLongSynopsis ? 'line-clamp-4' : ''
                    }`}
                  >
                    {synopsisParagraphs.map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>
                  {isLongSynopsis && (
                    <button
                      type="button"
                      onClick={() => setSynopsisExpanded((v) => !v)}
                      className="font-sans text-xs font-medium text-white/90 hover:text-white underline underline-offset-4"
                    >
                      {synopsisExpanded ? 'Tampilkan lebih ringkas' : 'Baca sinopsis lengkap'}
                    </button>
                  )}
                </div>
              ) : (
                <p className="font-sans text-xs sm:text-sm text-[#6E6E78] italic">
                  Sinopsis belum tersedia untuk judul ini.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-white/10 bg-[#121216] overflow-hidden">
            <div className="p-3.5 sm:p-5 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onLangChange(lang)}
                  className="px-3 py-1.5 rounded-md bg-white text-[#0A0A0B] font-sans text-xs font-semibold"
                >
                  {lang === 'id' ? 'Indonesia' : 'English'} ({allChapters.length})
                </button>

                <button
                  type="button"
                  onClick={() => onLangChange(otherLang)}
                  className="px-3 py-1.5 rounded-md bg-[#19191F] hover:bg-white/10 border border-white/10 text-[#8E8E98] hover:text-white font-sans text-xs font-medium transition-colors"
                >
                  {otherLang === 'id' ? 'Indonesia' : 'English'} (
                  {detail.alt_chapters_count ?? 0})
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={chapterFilter}
                  onChange={(e) => setChapterFilter(e.target.value)}
                  placeholder="Cari chapter..."
                  className="flex-1 sm:w-40 bg-[#0A0A0B] border border-white/10 focus:border-white/30 rounded-md px-3 py-1.5 font-sans text-xs text-white placeholder:text-[#6E6E78] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setDedupeChapters((d) => !d)}
                  title="Sembunyikan grup scanlation duplikat"
                  className={`px-2.5 py-1.5 rounded-md border font-mono text-xs shrink-0 transition-colors ${
                    dedupeChapters
                      ? 'bg-white text-[#0A0A0B] border-white font-semibold'
                      : 'border-white/10 bg-[#19191F] text-[#8E8E98] hover:text-white'
                  }`}
                >
                  1/Ch
                </button>
                <button
                  type="button"
                  onClick={() => setSortAsc((s) => !s)}
                  className="px-2.5 py-1.5 rounded-md border border-white/10 bg-[#19191F] hover:border-white/25 font-mono text-xs text-white/90 shrink-0"
                >
                  {sortAsc ? 'Ch. 1 ↑' : 'Terbaru ↓'}
                </button>
              </div>
            </div>

            <div className="max-h-[600px] overflow-y-auto divide-y divide-white/[0.06]">
              {allChapters.length === 0 ? (
                <div className="p-8 sm:p-10 text-center space-y-3">
                  <div className="font-sans text-xs sm:text-sm text-[#8E8E98]">
                    Belum ada chapter Bahasa{' '}
                    {lang === 'id' ? 'Indonesia' : 'Inggris'} yang dapat dibaca untuk judul ini.
                  </div>
                  {detail.alt_chapters_count > 0 && (
                    <button
                      type="button"
                      onClick={() => onLangChange(otherLang)}
                      className="px-4 py-2 rounded-lg bg-white text-[#0A0A0B] hover:bg-white/90 font-sans text-xs font-semibold transition-colors"
                    >
                      Buka {detail.alt_chapters_count} Chapter Bahasa{' '}
                      {otherLang === 'id' ? 'Indonesia' : 'Inggris'} →
                    </button>
                  )}
                </div>
              ) : filteredChapters.length === 0 ? (
                <div className="p-8 text-center font-sans text-xs text-[#8E8E98]">
                  Chapter tidak ditemukan.
                </div>
              ) : (
                filteredChapters.map((ch, idx) => {
                  const ep = cleanSlug(ch.chapter_endpoint);
                  const isRead = readChaptersSet.has(ep);
                  const isLastRead =
                    cleanSlug(mangaHistory?.last_chapter_endpoint) === ep;

                  return (
                    <a
                      key={`${ep}-${idx}`}
                      href={`#/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(cleanedSlug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(
                          `#/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(cleanedSlug)}`
                        );
                      }}
                      className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-3 hover:bg-white/[0.05] transition-colors ${
                        isRead ? 'text-[#6E6E78]' : 'text-white/95'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-sans text-xs sm:text-sm font-medium truncate">
                          {ch.chapter_title}
                        </div>
                        {(ch.group_name || ch.publish_date) && (
                          <div className="font-sans text-[11px] text-[#6E6E78] truncate mt-0.5">
                            {[ch.group_name, ch.publish_date]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-mono text-[10px] sm:text-[11px]">
                        {isLastRead && (
                          <span className="px-2 py-0.5 rounded bg-white text-[#0A0A0B] font-semibold">
                            TERAKHIR
                          </span>
                        )}
                        {isRead && !isLastRead && (
                          <span className="px-1.5 py-0.5 rounded bg-white/5 text-[#8E8E98]">
                            DIBACA
                          </span>
                        )}
                        <span className="text-[#8E8E98]">→</span>
                      </div>
                    </a>
                  );
                })
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
