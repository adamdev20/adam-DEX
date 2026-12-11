import React, { useCallback, useEffect, useState } from 'react';
import AdminBadge from '../components/AdminBadge';
import AvatarBox from '../components/AvatarBox';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug, proxyImageUrl } from '../lib/mangaApi';
import { supabase } from '../lib/supabase';

export default function AdminPage({ onNavigate }) {
  const { user, profile, isAdmin, loadingAuth, refreshProfile } = useAuth();
  const { announcement, featuredManga, saveAnnouncement, unpinFeaturedManga } =
    useLibrary();

  const [annText, setAnnText] = useState('');
  const [annActive, setAnnActive] = useState(false);
  const [savingAnn, setSavingAnn] = useState(false);

  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [scoreDrafts, setScoreDrafts] = useState({});
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    setAnnText(announcement?.announcement_text || '');
    setAnnActive(Boolean(announcement?.announcement_active));
  }, [announcement]);

  const loadAllUsers = useCallback(async () => {
    if (!supabase || !isAdmin) return;
    setLoadingUsers(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, avatar_url, role, chapters_read_count')
      .order('chapters_read_count', { ascending: false })
      .limit(100);

    if (!error && Array.isArray(data)) {
      setUsers(data);
      const drafts = {};
      for (const u of data) {
        drafts[u.id] = u.chapters_read_count ?? 0;
      }
      setScoreDrafts(drafts);
    }
    setLoadingUsers(false);
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      loadAllUsers();
    }
  }, [isAdmin, loadAllUsers]);

  if (loadingAuth) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 font-sans text-xs text-[#8E8E98]">
        Memeriksa otorisasi admin...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 sm:p-8 text-center space-y-3">
          <h1 className="font-sans text-lg font-bold text-white">
            403 — Khusus Administrator
          </h1>
          <p className="font-sans text-xs text-red-200/90">
            Halaman ini hanya dapat diakses oleh akun dengan role admin.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('#/')}
            className="px-4 py-2 rounded-lg bg-white text-[#0A0A0B] font-sans text-xs font-semibold"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  const handleSaveAnnouncement = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSavingAnn(true);
    try {
      await saveAnnouncement({ text: annText, active: annActive });
      setFeedback({
        type: 'ok',
        text: 'Banner pengumuman global berhasil diperbarui.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSavingAnn(false);
    }
  };

  const handleUpdateScore = async (targetUserId) => {
    setFeedback({ type: '', text: '' });
    const newVal = parseInt(scoreDrafts[targetUserId], 10);
    if (Number.isNaN(newVal) || newVal < 0) {
      setFeedback({ type: 'err', text: 'Angka chapter tidak valid.' });
      return;
    }

    const { error } = await supabase.rpc('admin_set_user_chapters', {
      p_target_user_id: targetUserId,
      p_new_count: newVal,
    });

    if (error) {
      setFeedback({ type: 'err', text: error.message });
      return;
    }

    setFeedback({ type: 'ok', text: 'Skor chapter berhasil diperbarui.' });
    await loadAllUsers();
    if (targetUserId === user.id) {
      await refreshProfile();
    }
  };

  const handleRemoveUser = async (targetUser) => {
    if (targetUser.id === user.id) return;
    setFeedback({ type: '', text: '' });
    const { error } = await supabase.rpc('admin_remove_profile', {
      p_target_user_id: targetUser.id,
    });

    if (error) {
      setFeedback({ type: 'err', text: error.message });
      return;
    }

    setFeedback({
      type: 'ok',
      text: `Akun @${targetUser.username} dihapus dari Leaderboard.`,
    });
    await loadAllUsers();
  };

  const totalChaptersPlatform = users.reduce(
    (sum, u) => sum + (u.chapters_read_count || 0),
    0
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-2.5">
          <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Admin Console
          </h1>
          <AdminBadge />
        </div>
        <span className="font-mono text-xs text-[#8E8E98]">
          @{profile?.username}
        </span>
      </div>

      {feedback.text && (
        <div
          className={`p-3.5 rounded-lg border font-sans text-xs ${
            feedback.type === 'err'
              ? 'border-red-500/30 bg-red-500/10 text-red-200'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Platform Stats */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 font-mono">
        <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
          <div className="text-xl sm:text-2xl font-bold text-white">
            {users.length}
          </div>
          <div className="font-sans text-xs text-[#8E8E98] mt-1">
            Total Readers
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
          <div className="text-xl sm:text-2xl font-bold text-white">
            {totalChaptersPlatform}
          </div>
          <div className="font-sans text-xs text-[#8E8E98] mt-1">
            Total Chapters
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#121216] p-4">
          <div className="text-xl sm:text-2xl font-bold text-white">
            {featuredManga.length}
          </div>
          <div className="font-sans text-xs text-[#8E8E98] mt-1">
            Pilihan Admin
          </div>
        </div>
      </div>

      {/* 1. Broadcast Pengumuman Global */}
      <section className="rounded-xl border border-white/10 bg-[#121216] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-white">
            Broadcast Pengumuman Global
          </h2>
          <label className="inline-flex items-center gap-2 cursor-pointer font-sans text-xs text-white/90">
            <input
              type="checkbox"
              checked={annActive}
              onChange={(e) => setAnnActive(e.target.checked)}
              className="rounded accent-white"
            />
            <span>Tampilkan di Atas Web</span>
          </label>
        </div>

        <form onSubmit={handleSaveAnnouncement} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={annText}
            onChange={(e) => setAnnText(e.target.value)}
            placeholder="Contoh: Selamat datang di adamDEX v1.6 — Baca komik bebas iklan!"
            className="flex-1 bg-[#0A0A0B] border border-white/15 focus:border-white/40 rounded-lg px-3.5 py-2 font-sans text-xs sm:text-sm text-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={savingAnn}
            className="px-5 py-2.5 sm:py-2 rounded-lg bg-white text-[#0A0A0B] hover:bg-white/90 font-sans text-xs font-semibold shrink-0"
          >
            {savingAnn ? 'Menyimpan...' : 'Simpan Banner'}
          </button>
        </form>
      </section>

      {/* 2. Kelola Pilihan Admin (Featured Manga) */}
      <section className="rounded-xl border border-white/10 bg-[#121216] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-white">
            Pilihan Admin ({featuredManga.length})
          </h2>
          <span className="font-sans text-xs text-[#8E8E98]">
            Buka halaman detail komik mana pun lalu klik "Pin ke Pilihan Admin"
          </span>
        </div>

        {featuredManga.length === 0 ? (
          <div className="font-sans text-xs text-[#6E6E78] py-3">
            Belum ada komik yang di-pin ke beranda.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded-lg overflow-hidden">
            {featuredManga.map((item) => {
              const slug = cleanSlug(item.manga_slug);
              return (
                <div
                  key={slug}
                  className="p-3 flex items-center justify-between gap-3 bg-[#0E0E12]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.manga_thumb && (
                      <img
                        src={proxyImageUrl(item.manga_thumb)}
                        alt={item.manga_title}
                        className="w-9 h-12 rounded object-cover shrink-0 border border-white/10"
                      />
                    )}
                    <div className="min-w-0">
                      <a
                        href={`#/manga/${encodeURIComponent(slug)}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`#/manga/${encodeURIComponent(slug)}`);
                        }}
                        className="font-sans text-xs sm:text-sm font-semibold text-white truncate block hover:underline"
                      >
                        {item.manga_title}
                      </a>
                      <span className="font-mono text-[11px] text-[#8E8E98]">
                        {item.manga_type}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => unpinFeaturedManga(slug)}
                    className="px-3 py-1.5 rounded-md border border-white/15 hover:border-red-400/50 hover:text-red-300 font-sans text-xs text-[#8E8E98] shrink-0"
                  >
                    Unpin
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Moderasi Akun & Skor Leaderboard */}
      <section className="rounded-xl border border-white/10 bg-[#121216] overflow-hidden">
        <div className="p-5 border-b border-white/[0.08]">
          <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-white">
            Manajemen User & Skor Leaderboard
          </h2>
        </div>

        {loadingUsers ? (
          <div className="p-6 font-sans text-xs text-[#8E8E98]">
            Memuat daftar user...
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {users.map((u) => (
              <div
                key={u.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarBox
                    username={u.username}
                    avatarUrl={u.avatar_url}
                    sizeClass="w-8 h-8 text-xs"
                  />
                  <span className="font-mono text-xs sm:text-sm font-medium text-white truncate">
                    @{u.username}
                  </span>
                  {u.role === 'admin' && <AdminBadge compact />}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min="0"
                    value={scoreDrafts[u.id] ?? 0}
                    onChange={(e) =>
                      setScoreDrafts((prev) => ({
                        ...prev,
                        [u.id]: e.target.value,
                      }))
                    }
                    className="w-20 bg-[#0A0A0B] border border-white/15 rounded-md px-2.5 py-1 font-mono text-xs text-white text-right"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdateScore(u.id)}
                    className="px-2.5 py-1 rounded-md bg-white text-[#0A0A0B] font-sans text-xs font-semibold"
                  >
                    Set CH
                  </button>
                  {u.id !== user.id && (
                    <button
                      type="button"
                      onClick={() => handleRemoveUser(u)}
                      className="px-2.5 py-1 rounded-md border border-white/15 hover:border-red-400/50 hover:text-red-300 font-sans text-xs text-[#8E8E98]"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
