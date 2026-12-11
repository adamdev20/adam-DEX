import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AvatarBox from '../components/AvatarBox';
import RoleBadge from '../components/RoleBadge';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug, getMangaDetail, proxyImageUrl } from '../lib/mangaApi';
import { supabase } from '../lib/supabase';

const STATUS_OPTIONS = [
  { value: 'reading', label: 'Reading' },
  { value: 'plan', label: 'Plan to Read' },
  { value: 'completed', label: 'Completed' },
  { value: 'dropped', label: 'Dropped' },
];

export default function DetailPage({ slug, onNavigate, lang, onLangChange }) {
  const { user, isStaff, setAuthModalOpen } = useAuth();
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

  // Community Ratings & Comments
  const [avgRating, setAvgRating] = useState(null);
  const [ratingCount, setRatingCount] = useState(0);
  const [myRating, setMyRating] = useState(0);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const cleanedSlug = cleanSlug(slug);

  const loadCommunityData = useCallback(async () => {
    if (!supabase || !cleanedSlug) return;

    const [ratingsRes, commentsRes] = await Promise.all([
      supabase
        .from('manga_ratings')
        .select('user_id, score')
        .eq('manga_slug', cleanedSlug),
      supabase
        .from('manga_comments')
        .select('id, user_id, content, created_at, profiles(username, avatar_url, role)')
        .eq('manga_slug', cleanedSlug)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    if (Array.isArray(ratingsRes.data)) {
      const list = ratingsRes.data;
      setRatingCount(list.length);
      if (list.length > 0) {
        const sum = list.reduce((acc, r) => acc + r.score, 0);
        setAvgRating((sum / list.length).toFixed(1));
      } else {
        setAvgRating(null);
      }
      if (user) {
        const mine = list.find((r) => r.user_id === user.id);
        setMyRating(mine ? mine.score : 0);
      } else {
        setMyRating(0);
      }
    }

    if (Array.isArray(commentsRes.data)) {
      setComments(commentsRes.data);
    }
  }, [cleanedSlug, user]);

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

    loadCommunityData();

    return () => {
      active = false;
    };
  }, [cleanedSlug, lang, loadCommunityData]);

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
    if (!detail || !isStaff) return;
    setPinBusy(true);
    setBookmarkNotice('');
    try {
      if (isPinnedFeatured) {
        await unpinFeaturedManga(cleanedSlug);
        setBookmarkNotice('Dihapus dari Pilihan Editor.');
      } else {
        await pinFeaturedManga({
          slug: cleanedSlug,
          title: detail.title,
          thumb: detail.thumb,
          type: detail.type,
          note: 'PILIHAN EDITOR',
        });
        setBookmarkNotice('Disematkan ke Pilihan Editor di Beranda.');
      }
    } catch (err) {
      setBookmarkNotice(err.message);
    } finally {
      setPinBusy(false);
    }
  };

  const handleRateManga = async (scoreVal) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!supabase) return;
    const score = Number(scoreVal);
    if (!score) return;

    await supabase.from('manga_ratings').upsert({
      user_id: user.id,
      manga_slug: cleanedSlug,
      score,
      updated_at: new Date().toISOString(),
    });
    await loadCommunityData();
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!supabase || !commentText.trim()) return;
    setPostingComment(true);
    try {
      await supabase.from('manga_comments').insert({
        user_id: user.id,
        manga_slug: cleanedSlug,
        manga_title: detail?.title || cleanedSlug,
        content: commentText.trim(),
      });
      setCommentText('');
      await loadCommunityData();
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!supabase) return;
    await supabase.from('manga_comments').delete().eq('id', commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-pulse">
        <div className="h-64 rounded-2xl bg-[#111114]" />
        <div className="h-96 rounded-2xl bg-[#111114]" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="rounded-xl bg-red-500/10 p-5 font-sans text-sm text-red-200">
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
    <div>
      {/* Editorial Blurred Hero Header */}
      <div className="relative overflow-hidden border-b border-white/[0.06]">
        {detail.thumb && (
          <img
            src={proxyImageUrl(detail.thumb)}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-20 blur-2xl scale-110 pointer-events-none"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/80 to-[#09090B]/60 pointer-events-none" />

        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-8 sm:pt-7 sm:pb-10">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-1.5 font-sans text-xs text-[#8E8E98] hover:text-white mb-5 transition-colors"
          >
            ← Kembali ke Jelajah
          </a>

          <div className="flex flex-col sm:flex-row gap-5 sm:gap-7 items-start">
            {/* Poster */}
            <div className="w-28 sm:w-44 aspect-[2/3] shrink-0 rounded-xl overflow-hidden bg-[#111114] shadow-2xl">
              {detail.thumb ? (
                <img
                  src={proxyImageUrl(detail.thumb)}
                  alt={detail.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-mono text-xs text-[#6E6E78]">
                  NO COVER
                </div>
              )}
            </div>

            {/* Metadata & Primary Actions */}
            <div className="flex-1 min-w-0 space-y-3.5">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-white text-[#09090B] font-bold">
                  {detail.type}
                </span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-white/90">
                  {detail.status}
                </span>
                {detail.year && <span className="text-[#8E8E98]">{detail.year}</span>}
                <span className="text-white/90">
                  ★ {avgRating ? `${avgRating}/10 (${ratingCount})` : 'Belum ada rating'}
                </span>
              </div>

              <div>
                <h1 className="font-sans text-xl sm:text-3xl font-bold tracking-tight text-white leading-snug">
                  {detail.title}
                </h1>
                {detail.alt_title && (
                  <p className="font-sans text-xs sm:text-sm text-[#8E8E98] mt-1">
                    {detail.alt_title}
                  </p>
                )}
              </div>

              <div className="font-sans text-xs text-[#8E8E98]">
                Author: <span className="text-white/90">{detail.author}</span>
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {resumeEndpoint && (
                  <a
                    href={`/read/${encodeURIComponent(resumeEndpoint)}?manga=${encodeURIComponent(cleanedSlug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(
                        `/read/${encodeURIComponent(resumeEndpoint)}?manga=${encodeURIComponent(cleanedSlug)}`
                      );
                    }}
                    className="px-5 py-2.5 rounded-xl bg-white text-[#09090B] hover:bg-white/90 font-sans text-xs font-semibold transition-colors"
                  >
                    {mangaHistory
                      ? `Lanjut: ${mangaHistory.last_chapter_title}`
                      : `Mulai Baca (${firstChapter?.chapter_title || 'Ch. 1'})`}
                  </a>
                )}

                {currentBookmark ? (
                  <div className="inline-flex items-center gap-1.5">
                    <select
                      value={currentBookmark.status}
                      onChange={(e) => handleBookmarkAction(e.target.value)}
                      disabled={!user}
                      className="rounded-xl bg-[#111114] px-3 py-2.5 font-sans text-xs text-white focus:outline-none"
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
                      className="px-3 py-2.5 rounded-xl bg-[#111114] hover:text-red-300 font-sans text-xs text-[#8E8E98] transition-colors"
                    >
                      Hapus
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleBookmarkAction('reading')}
                    className="px-4 py-2.5 rounded-xl bg-[#111114] hover:bg-[#18181D] font-sans text-xs font-medium text-white transition-colors"
                  >
                    + Library
                  </button>
                )}

                <select
                  aria-label="Beri Skor"
                  value={myRating || ''}
                  onChange={(e) => handleRateManga(e.target.value)}
                  className="rounded-xl bg-[#111114] hover:bg-[#18181D] px-3 py-2.5 font-mono text-xs text-white focus:outline-none"
                >
                  <option value="">{myRating ? `Skor Kamu: ${myRating}/10` : '★ Beri Rating'}</option>
                  {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      ★ {n} / 10
                    </option>
                  ))}
                </select>

                {isStaff && (
                  <button
                    type="button"
                    disabled={pinBusy}
                    onClick={handleToggleFeatured}
                    className={`px-3.5 py-2.5 rounded-xl font-mono text-[11px] font-semibold transition-colors ${
                      isPinnedFeatured
                        ? 'bg-white/20 text-white'
                        : 'bg-[#111114] text-[#8E8E98] hover:text-white'
                    }`}
                  >
                    {isPinnedFeatured ? '★ Editor Pick' : '☆ Pin Pick'}
                  </button>
                )}
              </div>

              {bookmarkNotice && (
                <div className="inline-block rounded-lg font-sans text-xs text-white bg-white/10 px-3 py-1.5">
                  {bookmarkNotice}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 space-y-8">
        {/* Sinopsis & Genre */}
        <section className="space-y-4">
          {Array.isArray(detail.genre_list) && detail.genre_list.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {detail.genre_list.map((g, i) => (
                <span
                  key={`${g.genre_name}-${i}`}
                  className="px-2.5 py-1 rounded-md bg-[#111114] font-sans text-xs text-white/80"
                >
                  {g.genre_name}
                </span>
              ))}
            </div>
          )}

          {synopsisParagraphs.length > 0 && (
            <div className="space-y-2 max-w-3xl">
              <div
                className={`font-sans text-xs sm:text-sm text-white/80 leading-relaxed space-y-2.5 ${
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
                  className="font-sans text-xs font-medium text-white hover:underline underline-offset-4"
                >
                  {synopsisExpanded ? 'Tampilkan lebih ringkas' : 'Baca sinopsis lengkap'}
                </button>
              )}
            </div>
          )}
        </section>

        {/* Daftar Chapter Editorial */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onLangChange(lang)}
                className="px-3 py-1.5 rounded-lg bg-white text-[#09090B] font-sans text-xs font-semibold"
              >
                {lang === 'id' ? 'Indonesia' : 'English'} ({allChapters.length})
              </button>
              <button
                type="button"
                onClick={() => onLangChange(otherLang)}
                className="px-3 py-1.5 rounded-lg bg-[#111114] hover:bg-[#18181D] text-[#8E8E98] hover:text-white font-sans text-xs font-medium transition-colors"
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
                className="flex-1 sm:w-44 bg-[#111114] rounded-lg px-3 py-1.5 font-sans text-xs text-white placeholder:text-[#6E6E78] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setDedupeChapters((d) => !d)}
                title="Sembunyikan grup scanlation duplikat"
                className={`px-2.5 py-1.5 rounded-lg font-mono text-xs shrink-0 transition-colors ${
                  dedupeChapters
                    ? 'bg-white text-[#09090B] font-semibold'
                    : 'bg-[#111114] text-[#8E8E98] hover:text-white'
                }`}
              >
                1/Ch
              </button>
              <button
                type="button"
                onClick={() => setSortAsc((s) => !s)}
                className="px-2.5 py-1.5 rounded-lg bg-[#111114] hover:bg-[#18181D] font-mono text-xs text-white/90 shrink-0"
              >
                {sortAsc ? 'Ch. 1 ↑' : 'Terbaru ↓'}
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#111114] overflow-hidden max-h-[560px] overflow-y-auto divide-y divide-white/[0.05]">
            {allChapters.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="font-sans text-xs sm:text-sm text-[#8E8E98]">
                  Belum ada chapter Bahasa {lang === 'id' ? 'Indonesia' : 'Inggris'}.
                </div>
                {detail.alt_chapters_count > 0 && (
                  <button
                    type="button"
                    onClick={() => onLangChange(otherLang)}
                    className="px-4 py-2 rounded-lg bg-white text-[#09090B] font-sans text-xs font-semibold"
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
                    href={`/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(cleanedSlug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(
                        `/read/${encodeURIComponent(ep)}?manga=${encodeURIComponent(cleanedSlug)}`
                      );
                    }}
                    className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-3 hover:bg-white/[0.04] transition-colors ${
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

                    <div className="flex items-center gap-2 shrink-0 font-mono text-[10px]">
                      {isLastRead && (
                        <span className="px-2 py-0.5 rounded bg-white text-[#09090B] font-bold">
                          TERAKHIR
                        </span>
                      )}
                      {isRead && !isLastRead && (
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[#8E8E98]">
                          DIBACA
                        </span>
                      )}
                      <span className="text-[#6E6E78]">→</span>
                    </div>
                  </a>
                );
              })
            )}
          </div>
        </section>

        {/* Diskusi Komunitas */}
        <section className="space-y-4 pt-2">
          <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#8E8E98]">
            Diskusi Pembaca ({comments.length})
          </h2>

          <form onSubmit={handlePostComment} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              maxLength={1000}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                user
                  ? 'Tulis pendapatmu tentang komik ini...'
                  : 'Login untuk ikut berdiskusi...'
              }
              className="flex-1 bg-[#111114] rounded-xl px-4 py-2.5 font-sans text-xs sm:text-sm text-white placeholder:text-[#6E6E78] focus:outline-none focus:ring-1 focus:ring-white/25"
            />
            <button
              type="submit"
              disabled={postingComment || !commentText.trim()}
              className="px-5 py-2.5 rounded-xl bg-white text-[#09090B] hover:bg-white/90 font-sans text-xs font-semibold disabled:opacity-40 shrink-0"
            >
              {postingComment ? 'Mengirim...' : 'Kirim'}
            </button>
          </form>

          {comments.length === 0 ? (
            <div className="rounded-xl bg-[#111114] p-6 text-center font-sans text-xs text-[#6E6E78]">
              Belum ada komentar. Jadilah yang pertama berkomentar!
            </div>
          ) : (
            <div className="space-y-2.5">
              {comments.map((c) => {
                const author = c.profiles || {};
                const canDelete = isStaff || (user && c.user_id === user.id);
                return (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[#111114] p-4 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <AvatarBox
                        username={author.username}
                        avatarUrl={author.avatar_url}
                        sizeClass="w-8 h-8 text-xs"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-white">
                            @{author.username || 'reader'}
                          </span>
                          <RoleBadge role={author.role} compact />
                          <span className="font-mono text-[10px] text-[#6E6E78]">
                            {new Date(c.created_at).toLocaleDateString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                            })}
                          </span>
                        </div>
                        <p className="font-sans text-xs sm:text-sm text-white/85 whitespace-pre-line break-words">
                          {c.content}
                        </p>
                      </div>
                    </div>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(c.id)}
                        className="font-mono text-[10px] text-[#6E6E78] hover:text-red-300 shrink-0"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
