import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug, getMangaDetail } from '../lib/mangaApi';

const STATUS_OPTIONS = [
  { value: 'reading', label: 'Reading' },
  { value: 'plan', label: 'Plan to Read' },
  { value: 'completed', label: 'Completed' },
  { value: 'dropped', label: 'Dropped' },
];

export default function DetailPage({ slug, onNavigate, lang, onLangChange }) {
  const { user, setAuthModalOpen } = useAuth();
  const { bookmarks, historyMap, saveBookmark, removeBookmark } = useLibrary();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [chapterFilter, setChapterFilter] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [bookmarkNotice, setBookmarkNotice] = useState('');

  const cleanedSlug = cleanSlug(slug);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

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
  const mangaHistory = historyMap[cleanedSlug];
  const readChaptersSet = useMemo(
    () => new Set(mangaHistory?.read_chapters || []),
    [mangaHistory]
  );

  const filteredChapters = useMemo(() => {
    const rawList = Array.isArray(detail?.chapter) ? [...detail.chapter] : [];
    const ordered = sortAsc ? rawList.reverse() : rawList;
    if (!chapterFilter.trim()) return ordered;
    const q = chapterFilter.toLowerCase();
    return ordered.filter((ch) =>
      (ch.chapter_title || '').toLowerCase().includes(q)
    );
  }, [detail, sortAsc, chapterFilter]);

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

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 font-mono text-sm text-[#666666]">
        Memuat detail komik...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="border-[1.5px] border-[#111111] bg-[#FFE600] p-5 font-mono text-sm">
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

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('#/');
          }}
          className="font-mono text-xs text-[#666666] hover:text-[#111111] underline underline-offset-4"
        >
          ← Kembali ke Katalog
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <aside className="md:col-span-4 md:sticky md:top-20 space-y-4">
          <div className="border-[1.5px] border-[#111111] bg-white shadow-brutal">
            <div className="aspect-[2/3] w-full bg-[#EAE6DF] border-b-[1.5px] border-[#111111]">
              {detail.thumb && (
                <img
                  src={detail.thumb}
                  alt={detail.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            <div className="p-4 space-y-2.5">
              {resumeEndpoint && (
                <a
                  href={`#/read/${encodeURIComponent(resumeEndpoint)}?manga=${encodeURIComponent(cleanedSlug)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(
                      `#/read/${encodeURIComponent(resumeEndpoint)}?manga=${encodeURIComponent(cleanedSlug)}`
                    );
                  }}
                  className="block w-full py-2.5 px-3 text-center bg-[#FFE600] hover:bg-[#111111] hover:text-[#F6F6F4] border-[1.5px] border-[#111111] font-mono text-xs font-bold uppercase transition-colors"
                >
                  {mangaHistory
                    ? `Lanjut: ${mangaHistory.last_chapter_title} →`
                    : 'Mulai Baca Ch. 1 →'}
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
                      className="flex-1 bg-white border-[1.5px] border-[#111111] px-2.5 py-2 font-mono text-xs font-medium"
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
                      className="px-3 py-2 border-[1.5px] border-[#111111] bg-white hover:bg-[#111111] hover:text-[#F6F6F4] font-mono text-xs"
                    >
                      Hapus
                    </button>
                  </div>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="w-full text-left font-mono text-[11px] text-[#666666] hover:text-[#111111] underline"
                    >
                      Login untuk ubah status & cloud sync
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleBookmarkAction('reading')}
                  className="w-full py-2.5 px-3 bg-white hover:bg-[#111111] hover:text-[#F6F6F4] border-[1.5px] border-[#111111] font-mono text-xs font-medium uppercase transition-colors"
                >
                  + Simpan ke Library
                </button>
              )}

              {bookmarkNotice && (
                <div className="font-mono text-[11px] text-[#111111] bg-[#FFE600]/60 p-2 border border-[#111111]">
                  {bookmarkNotice}
                </div>
              )}
            </div>
          </div>

          <div className="border-[1.5px] border-[#111111] bg-white p-4 font-mono text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-[#666666]">Tipe</span>
              <span className="font-bold">{detail.type || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#666666]">Status</span>
              <span className="font-bold">{detail.status || '-'}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#666666]">Author</span>
              <span className="font-bold text-right truncate">
                {detail.author || '-'}
              </span>
            </div>
          </div>
        </aside>

        <main className="md:col-span-8 space-y-6">
          <div className="border-b-[1.5px] border-[#111111] pb-5">
            <h1 className="font-sans text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
              {detail.title}
            </h1>

            {Array.isArray(detail.genre_list) && detail.genre_list.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {detail.genre_list.map((g, i) => (
                  <span
                    key={`${g.genre_name}-${i}`}
                    className="px-2 py-0.5 border border-[#111111] bg-white font-mono text-[11px]"
                  >
                    {g.genre_name}
                  </span>
                ))}
              </div>
            )}

            {detail.synopsis && (
              <p className="font-sans text-sm text-[#111111]/85 leading-relaxed mt-4 whitespace-pre-line">
                {detail.synopsis}
              </p>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="font-mono text-xs uppercase tracking-widest text-[#666666]">
                Chapters [{lang.toUpperCase()}] ({allChapters.length})
              </h2>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={chapterFilter}
                  onChange={(e) => setChapterFilter(e.target.value)}
                  placeholder="Cari chapter..."
                  className="bg-white border-[1.5px] border-[#111111] px-2.5 py-1 font-mono text-xs w-36 sm:w-44 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSortAsc((s) => !s)}
                  className="px-2.5 py-1 border-[1.5px] border-[#111111] bg-white hover:bg-[#FFE600] font-mono text-xs"
                >
                  {sortAsc ? 'Terlama ↑' : 'Terbaru ↓'}
                </button>
              </div>
            </div>

            <div className="border-t-[1.5px] border-[#111111] max-h-[620px] overflow-y-auto bg-white border-x-[1.5px] border-b-[1.5px]">
              {allChapters.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <div className="font-mono text-xs text-[#666666]">
                    Belum ada chapter Bahasa {lang === 'id' ? 'Indonesia' : 'Inggris'} untuk judul ini.
                  </div>
                  <button
                    type="button"
                    onClick={() => onLangChange(otherLang)}
                    className="px-3.5 py-2 bg-[#FFE600] border-[1.5px] border-[#111111] font-mono text-xs font-bold hover:bg-[#111111] hover:text-[#F6F6F4] transition-colors"
                  >
                    Cek Chapter Bahasa {otherLang === 'id' ? 'Indonesia (ID)' : 'Inggris (EN)'} →
                  </button>
                </div>
              ) : filteredChapters.length === 0 ? (
                <div className="p-6 text-center font-mono text-xs text-[#666666]">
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
                      className={`flex items-center justify-between gap-4 px-4 py-3 border-b border-[#111111]/15 hover:bg-[#FFE600] transition-colors ${
                        isRead ? 'text-[#666666] bg-[#F6F6F4]/60' : 'text-[#111111]'
                      }`}
                    >
                      <span className="font-mono text-xs sm:text-sm font-medium truncate">
                        {ch.chapter_title}
                      </span>
                      <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                        {isLastRead && (
                          <span className="px-1.5 py-0.5 bg-[#FFE600] text-[#111111] border border-[#111111]">
                            TERAKHIR
                          </span>
                        )}
                        {isRead && !isLastRead && <span>READ</span>}
                        <span>→</span>
                      </div>
                    </a>
                  );
                })
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
