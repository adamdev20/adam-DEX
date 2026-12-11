import React, { useCallback, useEffect, useState } from 'react';
import AvatarBox from '../components/AvatarBox';
import RoleBadge from '../components/RoleBadge';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { cleanSlug, proxyImageUrl } from '../lib/mangaApi';
import { supabase } from '../lib/supabase';

export default function AdminPage({ onNavigate }) {
  const { user, profile, isSuperAdmin, isStaff, loadingAuth } = useAuth();
  const { announcement, featuredManga, saveAnnouncement, unpinFeaturedManga } =
    useLibrary();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'comments' | 'users'
  const [annText, setAnnText] = useState('');
  const [annActive, setAnnActive] = useState(false);
  const [savingAnn, setSavingAnn] = useState(false);

  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [recentComments, setRecentComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(true);

  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    setAnnText(announcement?.announcement_text || '');
    setAnnActive(Boolean(announcement?.announcement_active));
  }, [announcement]);

  const loadConsoleData = useCallback(async () => {
    if (!supabase || !isStaff) return;
    setLoadingUsers(true);
    setLoadingComments(true);

    const [usersRes, commentsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, username, avatar_url, role, chapters_read_count')
        .order('chapters_read_count', { ascending: false })
        .limit(150),
      supabase
        .from('manga_comments')
        .select('id, manga_slug, manga_title, content, created_at, profiles(username, role)')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    if (!usersRes.error && Array.isArray(usersRes.data)) {
      const sorted = [...usersRes.data].sort((a, b) => {
        const weight = { super_admin: 0, admin: 1, user: 2 };
        const diff = (weight[a.role] ?? 2) - (weight[b.role] ?? 2);
        if (diff !== 0) return diff;
        return (b.chapters_read_count || 0) - (a.chapters_read_count || 0);
      });
      setUsers(sorted);
    }
    setLoadingUsers(false);

    if (!commentsRes.error && Array.isArray(commentsRes.data)) {
      setRecentComments(commentsRes.data);
    }
    setLoadingComments(false);
  }, [isStaff]);

  useEffect(() => {
    if (isStaff) {
      loadConsoleData();
    }
  }, [isStaff, loadConsoleData]);

  if (loadingAuth) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 font-sans text-xs text-[#8E8E98]">
        Memeriksa otorisasi...
      </div>
    );
  }

  if (!user || !isStaff) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-2xl bg-red-500/10 p-8 text-center space-y-3">
          <h1 className="font-sans text-lg font-bold text-white">
            403 — Khusus Pengelola adamDEX
          </h1>
          <p className="font-sans text-xs text-red-200/90">
            Halaman ini hanya dapat diakses oleh Super Admin atau Admin.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="px-4 py-2 rounded-xl bg-white text-[#09090B] font-sans text-xs font-semibold"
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

  // SUPER ADMIN ONLY: Angkat atau cabut admin
  const handleToggleAdminRole = async (targetUser) => {
    if (!isSuperAdmin) return;
    if (targetUser.role === 'super_admin' || targetUser.username === 'adam') return;
    setFeedback({ type: '', text: '' });

    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    const { error } = await supabase.rpc('super_admin_set_role', {
      p_target_user_id: targetUser.id,
      p_new_role: nextRole,
    });

    if (error) {
      setFeedback({ type: 'err', text: error.message });
      return;
    }

    setFeedback({
      type: 'ok',
      text:
        nextRole === 'admin'
          ? `@${targetUser.username} berhasil diangkat menjadi ADMIN.`
          : `Status ADMIN @${targetUser.username} telah dicabut.`,
    });
    await loadConsoleData();
  };

  // SUPER ADMIN ONLY: Reset skor user terindikasi cheater ke 0
  const handleResetUserScore = async (targetUser) => {
    if (!isSuperAdmin || targetUser.role === 'super_admin') return;
    setFeedback({ type: '', text: '' });

    const { error } = await supabase.rpc('super_admin_reset_chapters', {
      p_target_user_id: targetUser.id,
    });

    if (error) {
      setFeedback({ type: 'err', text: error.message });
      return;
    }

    setFeedback({
      type: 'ok',
      text: `Skor chapter @${targetUser.username} di-reset ke 0.`,
    });
    await loadConsoleData();
  };

  // STAFF: Hapus akun spam (database mengunci @adam agar tidak pernah bisa dihapus)
  const handleRemoveUser = async (targetUser) => {
    if (targetUser.role === 'super_admin' || targetUser.username === 'adam') return;
    setFeedback({ type: '', text: '' });

    const { error } = await supabase.rpc('staff_remove_profile', {
      p_target_user_id: targetUser.id,
    });

    if (error) {
      setFeedback({ type: 'err', text: error.message });
      return;
    }

    setFeedback({
      type: 'ok',
      text: `Akun @${targetUser.username} dihapus.`,
    });
    await loadConsoleData();
  };

  const handleDeleteComment = async (commentId) => {
    const { error } = await supabase
      .from('manga_comments')
      .delete()
      .eq('id', commentId);

    if (!error) {
      setRecentComments((prev) => prev.filter((c) => c.id !== commentId));
      setFeedback({ type: 'ok', text: 'Komentar dihapus.' });
    }
  };

  const totalChaptersPlatform = users.reduce(
    (sum, u) => sum + (u.chapters_read_count || 0),
    0
  );

  const filteredUsers = userSearch.trim()
    ? users.filter((u) =>
        u.username.toLowerCase().includes(userSearch.trim().toLowerCase())
      )
    : users;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Console
          </h1>
          <RoleBadge role={profile?.role} />
        </div>
        <span className="font-mono text-xs text-[#7E7E8A]">
          @{profile?.username}
        </span>
      </div>

      {feedback.text && (
        <div
          className={`p-3.5 rounded-xl font-sans text-xs ${
            feedback.type === 'err'
              ? 'bg-red-500/10 text-red-200'
              : 'bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium shrink-0 transition-colors ${
            activeTab === 'overview'
              ? 'bg-white text-[#09090B] font-semibold'
              : 'bg-[#111114] text-[#8E8E98] hover:text-white'
          }`}
        >
          Overview & Kurasi
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium shrink-0 transition-colors ${
            activeTab === 'users'
              ? 'bg-white text-[#09090B] font-semibold'
              : 'bg-[#111114] text-[#8E8E98] hover:text-white'
          }`}
        >
          {isSuperAdmin ? `Kelola Admin & User (${users.length})` : `Daftar User (${users.length})`}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('comments')}
          className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium shrink-0 transition-colors ${
            activeTab === 'comments'
              ? 'bg-white text-[#09090B] font-semibold'
              : 'bg-[#111114] text-[#8E8E98] hover:text-white'
          }`}
        >
          Moderasi Komentar ({recentComments.length})
        </button>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Platform Stats */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4 font-mono">
            <div className="rounded-2xl bg-[#111114] p-4 sm:p-5">
              <div className="text-xl sm:text-2xl font-bold text-white">
                {users.length}
              </div>
              <div className="font-sans text-xs text-[#7E7E8A] mt-1">
                Total Akun
              </div>
            </div>
            <div className="rounded-2xl bg-[#111114] p-4 sm:p-5">
              <div className="text-xl sm:text-2xl font-bold text-white">
                {totalChaptersPlatform}
              </div>
              <div className="font-sans text-xs text-[#7E7E8A] mt-1">
                Total Chapters
              </div>
            </div>
            <div className="rounded-2xl bg-[#111114] p-4 sm:p-5">
              <div className="text-xl sm:text-2xl font-bold text-white">
                {featuredManga.length}
              </div>
              <div className="font-sans text-xs text-[#7E7E8A] mt-1">
                Editor Picks
              </div>
            </div>
          </div>

          {/* 1. Broadcast Pengumuman Global */}
          <section className="rounded-2xl bg-[#111114] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-white">
                Banner Pengumuman Global
              </h2>
              <label className="inline-flex items-center gap-2 cursor-pointer font-sans text-xs text-white/90">
                <input
                  type="checkbox"
                  checked={annActive}
                  onChange={(e) => setAnnActive(e.target.checked)}
                  className="rounded accent-white"
                />
                <span>Aktifkan Banner</span>
              </label>
            </div>

            <form onSubmit={handleSaveAnnouncement} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={annText}
                onChange={(e) => setAnnText(e.target.value)}
                placeholder="Contoh: Selamat datang di adamDEX v2.0 — Bebas iklan & support mode Manga RTL!"
                className="flex-1 bg-[#09090B] rounded-xl px-3.5 py-2.5 font-sans text-xs sm:text-sm text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingAnn}
                className="px-5 py-2.5 rounded-xl bg-white text-[#09090B] hover:bg-white/90 font-sans text-xs font-semibold shrink-0"
              >
                {savingAnn ? 'Menyimpan...' : 'Simpan Banner'}
              </button>
            </form>
          </section>

          {/* 2. Kelola Pilihan Editor */}
          <section className="rounded-2xl bg-[#111114] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-white">
                Pilihan Editor ({featuredManga.length})
              </h2>
              <span className="font-sans text-xs text-[#7E7E8A]">
                Buka halaman detail komik lalu klik "☆ Pin Pick"
              </span>
            </div>

            {featuredManga.length === 0 ? (
              <div className="font-sans text-xs text-[#6E6E78] py-2">
                Belum ada komik yang di-pin ke beranda.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05] rounded-xl overflow-hidden bg-[#09090B]">
                {featuredManga.map((item) => {
                  const slug = cleanSlug(item.manga_slug);
                  return (
                    <div
                      key={slug}
                      className="p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.manga_thumb && (
                          <img
                            src={proxyImageUrl(item.manga_thumb)}
                            alt={item.manga_title}
                            className="w-9 h-12 rounded object-cover shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <a
                            href={`/manga/${encodeURIComponent(slug)}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate(`/manga/${encodeURIComponent(slug)}`);
                            }}
                            className="font-sans text-xs sm:text-sm font-semibold text-white truncate block hover:underline"
                          >
                            {item.manga_title}
                          </a>
                          <span className="font-mono text-[11px] text-[#7E7E8A]">
                            {item.manga_type}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => unpinFeaturedManga(slug)}
                        className="px-3 py-1.5 rounded-lg bg-[#111114] hover:text-red-300 font-sans text-xs text-[#8E8E98] shrink-0"
                      >
                        Unpin
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'users' && (
        <section className="rounded-2xl bg-[#111114] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-white">
                {isSuperAdmin
                  ? 'Otoritas Super Admin: Angkat / Cabut Admin'
                  : 'Daftar Pengguna Terdaftar'}
              </h2>
              <p className="font-sans text-[11px] text-[#7E7E8A] mt-0.5">
                {isSuperAdmin
                  ? 'Hanya @adam yang dapat mengangkat admin baru atau mencabutnya. Akun admin otomatis dipisahkan ke tab Admin & Staff di Leaderboard.'
                  : 'Admin hanya dapat menghapus akun spam user biasa dan tidak memiliki akses mengubah skor.'}
              </p>
            </div>

            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Cari @username..."
              className="bg-[#09090B] rounded-xl px-3.5 py-2 font-mono text-xs text-white placeholder:text-[#6E6E78] focus:outline-none sm:w-48"
            />
          </div>

          {loadingUsers ? (
            <div className="p-6 font-sans text-xs text-[#8E8E98]">
              Memuat daftar pengguna...
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {filteredUsers.map((u) => {
                const isRoot = u.role === 'super_admin' || u.username === 'adam';
                const canDeleteUser =
                  !isRoot && (isSuperAdmin || u.role === 'user');

                return (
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
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs sm:text-sm font-medium text-white truncate">
                            @{u.username}
                          </span>
                          <RoleBadge role={u.role} compact />
                        </div>
                        <div className="font-mono text-[11px] text-[#7E7E8A]">
                          {u.chapters_read_count || 0} chapters dibaca
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isRoot ? (
                        <span className="font-mono text-[10px] text-[#6E6E78] px-2.5 py-1 rounded-lg bg-[#09090B]">
                          IMMUTABLE ROOT
                        </span>
                      ) : (
                        <>
                          {isSuperAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleAdminRole(u)}
                                className={`px-3 py-1.5 rounded-lg font-sans text-xs font-semibold transition-colors ${
                                  u.role === 'admin'
                                    ? 'bg-white/15 text-white hover:bg-white/25'
                                    : 'bg-white text-[#09090B] hover:bg-white/90'
                                }`}
                              >
                                {u.role === 'admin'
                                  ? 'Cabut Admin'
                                  : 'Jadikan Admin'}
                              </button>

                              {u.chapters_read_count > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleResetUserScore(u)}
                                  title="Reset skor ke 0 jika terindikasi cheat"
                                  className="px-2.5 py-1.5 rounded-lg bg-[#09090B] hover:text-amber-300 font-mono text-[11px] text-[#8E8E98]"
                                >
                                  Reset 0
                                </button>
                              )}
                            </>
                          )}

                          {canDeleteUser && (
                            <button
                              type="button"
                              onClick={() => handleRemoveUser(u)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#09090B] hover:text-red-300 font-sans text-xs text-[#8E8E98]"
                            >
                              Hapus
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'comments' && (
        <section className="rounded-2xl bg-[#111114] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-white/[0.06]">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-white">
              Komentar Terbaru Lintas Judul
            </h2>
          </div>

          {loadingComments ? (
            <div className="p-6 font-sans text-xs text-[#8E8E98]">
              Memuat komentar...
            </div>
          ) : recentComments.length === 0 ? (
            <div className="p-8 text-center font-sans text-xs text-[#6E6E78]">
              Belum ada komentar masuk.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {recentComments.map((c) => (
                <div
                  key={c.id}
                  className="p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        @{c.profiles?.username || 'reader'}
                      </span>
                      <RoleBadge role={c.profiles?.role} compact />
                      <a
                        href={`/manga/${encodeURIComponent(cleanSlug(c.manga_slug))}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/manga/${encodeURIComponent(cleanSlug(c.manga_slug))}`);
                        }}
                        className="font-sans text-[11px] text-[#8E8E98] hover:text-white underline truncate max-w-[200px]"
                      >
                        {c.manga_title || c.manga_slug}
                      </a>
                    </div>
                    <p className="font-sans text-xs text-white/85 break-words">
                      {c.content}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteComment(c.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#09090B] hover:text-red-300 font-sans text-xs text-[#8E8E98] shrink-0"
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
