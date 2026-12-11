import React, { useEffect, useRef, useState } from 'react';
import AvatarBox from '../components/AvatarBox';
import RoleBadge from '../components/RoleBadge';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';

export default function ProfilePage({ onNavigate }) {
  const {
    user,
    profile,
    isSuperAdmin,
    isStaff,
    loadingAuth,
    setAuthModalOpen,
    updateUsername,
    uploadAvatar,
    signOut,
  } = useAuth();
  const { bookmarks, recentHistory, preferences, updatePreferences } = useLibrary();

  const [usernameInput, setUsernameInput] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (profile?.username) {
      setUsernameInput(profile.username);
    }
  }, [profile?.username]);

  if (loadingAuth) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 font-sans text-xs text-[#8E8E98]">
        Memuat profil...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-2xl bg-[#111114] p-8 text-center space-y-4">
          <h1 className="font-sans text-xl font-bold text-white">Login Diperlukan</h1>
          <p className="font-sans text-xs sm:text-sm text-[#8E8E98] max-w-md mx-auto">
            Login ke adamDEX untuk mengatur custom @username, memasang foto profil, menyinkronkan library, dan ikut berdiskusi.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-white text-[#09090B] font-sans text-xs font-semibold"
          >
            Sign In / Daftar →
          </button>
        </div>
      </div>
    );
  }

  const handleUsernameSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSavingUsername(true);
    try {
      await updateUsername(usernameInput);
      setFeedback({ type: 'ok', text: 'Username berhasil diperbarui.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSavingUsername(false);
    }
  };

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback({ type: '', text: '' });
    setUploadingAvatar(true);
    try {
      await uploadAvatar(file);
      setFeedback({ type: 'ok', text: 'Foto profil berhasil diperbarui.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleLogout = async () => {
    await signOut();
    onNavigate('/');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-white/[0.06]">
        <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Profil
        </h1>
        <span className="font-mono text-xs text-[#7E7E8A] truncate max-w-[220px]">
          {user.email}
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

      {isStaff && (
        <div className="rounded-2xl bg-[#111114] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <RoleBadge role={profile?.role} />
              <span className="font-sans text-xs font-semibold text-white">
                {isSuperAdmin
                  ? 'Otoritas Tertinggi & Manajemen Admin Aktif'
                  : 'Otoritas Moderator & Editor Aktif'}
              </span>
            </div>
            <p className="font-sans text-xs text-[#8E8E98]">
              {isSuperAdmin
                ? 'Angkat atau cabut admin, broadcast pengumuman, kurasi pilihan editor, & moderasi komunitas.'
                : 'Broadcast pengumuman, kurasi pilihan editor, & moderasi komentar.'}
            </p>
          </div>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/admin');
            }}
            className="px-4 py-2 rounded-xl bg-white text-[#09090B] font-sans text-xs font-semibold shrink-0 text-center"
          >
            Buka Console →
          </a>
        </div>
      )}

      <section className="rounded-2xl bg-[#111114] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <AvatarBox
            username={profile?.username}
            avatarUrl={profile?.avatar_url}
            sizeClass="w-16 h-16 sm:w-20 sm:h-20 text-xl"
          />
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono text-base sm:text-lg font-bold text-white">
              <span>@{profile?.username || 'reader'}</span>
              <RoleBadge role={profile?.role} />
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleAvatarFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-[#18181D] hover:bg-white/10 font-sans text-xs font-medium text-white transition-colors"
            >
              {uploadingAvatar ? 'Mengunggah...' : 'Ganti Foto Profil'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t sm:border-t-0 sm:border-l border-white/[0.06] pt-4 sm:pt-0 sm:pl-6 font-mono text-center">
          <div>
            <div className="text-lg font-bold text-white">
              {profile?.chapters_read_count || 0}
            </div>
            <div className="text-[11px] text-[#7E7E8A]">Chapters</div>
          </div>
          <div>
            <div className="text-lg font-bold text-white">{bookmarks.length}</div>
            <div className="text-[11px] text-[#7E7E8A]">Saved</div>
          </div>
          <div>
            <div className="text-lg font-bold text-white">{recentHistory.length}</div>
            <div className="text-[11px] text-[#7E7E8A]">Titles</div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-[#111114] p-5 sm:p-6">
        <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#8E8E98] mb-3.5">
          Username (Identitas Leaderboard)
        </h2>

        <form onSubmit={handleUsernameSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center rounded-xl bg-[#09090B] px-3.5">
            <span className="font-mono text-sm text-[#7E7E8A] select-none">@</span>
            <input
              type="text"
              required
              disabled={profile?.username === 'adam'}
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value.toLowerCase())}
              pattern="[a-z0-9_]{3,20}"
              className="w-full bg-transparent py-2.5 pl-1 font-mono text-sm text-white focus:outline-none disabled:opacity-60"
            />
          </div>
          {profile?.username !== 'adam' && (
            <button
              type="submit"
              disabled={savingUsername}
              className="px-5 py-2.5 rounded-xl bg-white text-[#09090B] hover:bg-white/90 font-sans text-xs font-semibold transition-colors"
            >
              {savingUsername ? 'Menyimpan...' : 'Simpan Username'}
            </button>
          )}
        </form>
        <p className="font-sans text-xs text-[#6E6E78] mt-2">
          {profile?.username === 'adam'
            ? 'Username @adam terkunci permanen sebagai identitas Super Admin.'
            : 'Gunakan 3–20 karakter huruf kecil (a-z), angka (0-9), atau underscore (_).'}
        </p>
      </section>

      <section className="rounded-2xl bg-[#111114] p-5 sm:p-6 space-y-4">
        <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#8E8E98]">
          Preferensi Reader Default
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-sans text-xs">
          <div>
            <label className="block mb-1.5 text-[#8E8E98]">Tema Halaman Baca</label>
            <select
              value={preferences.reader_theme}
              onChange={(e) =>
                updatePreferences({ reader_theme: e.target.value })
              }
              className="w-full rounded-xl bg-[#09090B] px-3.5 py-2.5 text-white focus:outline-none"
            >
              <option value="dark">Dark Noir (#09090B)</option>
              <option value="paper">Paper Light (#F4F4F2)</option>
            </select>
          </div>

          <div>
            <label className="block mb-1.5 text-[#8E8E98]">Lebar Gambar Komik (Desktop)</label>
            <select
              value={preferences.reader_width}
              onChange={(e) =>
                updatePreferences({ reader_width: e.target.value })
              }
              className="w-full rounded-xl bg-[#09090B] px-3.5 py-2.5 text-white focus:outline-none"
            >
              <option value="800px">Medium (760px)</option>
              <option value="1000px">Wide (960px)</option>
              <option value="fit">Full Screen Width</option>
            </select>
          </div>
        </div>
      </section>

      <div className="pt-1 flex justify-end">
        <button
          type="button"
          onClick={handleLogout}
          className="px-4 py-2 rounded-xl bg-[#111114] hover:text-red-300 font-sans text-xs font-medium text-[#8E8E98] transition-colors"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
