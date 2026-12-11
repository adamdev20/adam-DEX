import React, { useEffect, useRef, useState } from 'react';
import AvatarBox from '../components/AvatarBox';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';

export default function ProfilePage({ onNavigate }) {
  const {
    user,
    profile,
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
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 font-mono text-xs text-[#666666]">
        Memuat profil...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="border-[1.5px] border-[#111111] bg-white shadow-brutal p-8 text-center space-y-4">
          <h1 className="font-sans text-2xl font-bold">Account Required</h1>
          <p className="font-sans text-sm text-[#666666] max-w-md mx-auto">
            Login untuk mengatur custom @username, memasang foto profil, menyinkronkan library, dan tampil di Leaderboard.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-5 py-2.5 bg-[#FFE600] border-[1.5px] border-[#111111] font-mono text-xs font-bold uppercase"
          >
            Sign In / Register →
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
    onNavigate('#/');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex items-baseline justify-between border-b-[1.5px] border-[#111111] pb-4">
        <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight">
          Profile Settings
        </h1>
        <span className="font-mono text-xs text-[#666666] truncate max-w-[200px]">
          {user.email}
        </span>
      </div>

      {feedback.text && (
        <div
          className={`p-3.5 border-[1.5px] border-[#111111] font-mono text-xs ${
            feedback.type === 'err' ? 'bg-[#FFE600]' : 'bg-white'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Avatar & Stats Card */}
      <section className="border-[1.5px] border-[#111111] bg-white shadow-brutal p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <AvatarBox
            username={profile?.username}
            avatarUrl={profile?.avatar_url}
            sizeClass="w-20 h-20 text-xl"
          />
          <div className="space-y-2">
            <div className="font-mono text-lg font-bold">
              @{profile?.username || 'reader'}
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
              className="px-3 py-1.5 bg-[#FFE600] hover:bg-[#111111] hover:text-[#F6F6F4] border-[1.5px] border-[#111111] font-mono text-xs font-medium transition-colors"
            >
              {uploadingAvatar ? 'Uploading...' : 'Ganti Foto Profil'}
            </button>
          </div>
        </div>

        {/* Reading Stats */}
        <div className="grid grid-cols-3 gap-4 border-t sm:border-t-0 sm:border-l border-[#111111]/20 pt-4 sm:pt-0 sm:pl-6 font-mono text-center">
          <div>
            <div className="text-lg font-bold">
              {profile?.chapters_read_count || 0}
            </div>
            <div className="text-[11px] text-[#666666] uppercase">Chapters</div>
          </div>
          <div>
            <div className="text-lg font-bold">{bookmarks.length}</div>
            <div className="text-[11px] text-[#666666] uppercase">Saved</div>
          </div>
          <div>
            <div className="text-lg font-bold">{recentHistory.length}</div>
            <div className="text-[11px] text-[#666666] uppercase">Titles</div>
          </div>
        </div>
      </section>

      {/* Edit Username Form */}
      <section className="border-[1.5px] border-[#111111] bg-white p-6">
        <h2 className="font-mono text-xs uppercase tracking-widest text-[#666666] mb-4">
          Username (Leaderboard Identity)
        </h2>

        <form onSubmit={handleUsernameSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center border-[1.5px] border-[#111111] bg-[#F6F6F4] px-3">
            <span className="font-mono text-sm text-[#666666] select-none">@</span>
            <input
              type="text"
              required
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value.toLowerCase())}
              pattern="[a-z0-9_]{3,20}"
              className="w-full bg-transparent py-2 pl-1 font-mono text-sm focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingUsername}
            className="px-5 py-2 bg-[#111111] text-[#F6F6F4] hover:bg-[#FFE600] hover:text-[#111111] border-[1.5px] border-[#111111] font-mono text-xs font-bold uppercase transition-colors"
          >
            {savingUsername ? 'Saving...' : 'Simpan Username'}
          </button>
        </form>
        <p className="font-mono text-[11px] text-[#666666] mt-2">
          Gunakan 3–20 karakter huruf kecil (a-z), angka (0-9), atau underscore (_).
        </p>
      </section>

      {/* Default Reader Settings */}
      <section className="border-[1.5px] border-[#111111] bg-white p-6 space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-widest text-[#666666]">
          Preferensi Reader (Cloud Synced)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs">
          <div>
            <label className="block mb-1.5 text-[#666666]">Tema Halaman Baca</label>
            <select
              value={preferences.reader_theme}
              onChange={(e) =>
                updatePreferences({ reader_theme: e.target.value })
              }
              className="w-full border-[1.5px] border-[#111111] bg-white px-3 py-2"
            >
              <option value="dark">Dark (#0D0D0D)</option>
              <option value="paper">Paper (#F6F6F4)</option>
            </select>
          </div>

          <div>
            <label className="block mb-1.5 text-[#666666]">Lebar Gambar Komik</label>
            <select
              value={preferences.reader_width}
              onChange={(e) =>
                updatePreferences({ reader_width: e.target.value })
              }
              className="w-full border-[1.5px] border-[#111111] bg-white px-3 py-2"
            >
              <option value="800px">Medium (800px)</option>
              <option value="1000px">Wide (1000px)</option>
              <option value="fit">Full Screen Width</option>
            </select>
          </div>
        </div>
      </section>

      {/* Sign Out */}
      <div className="pt-2 flex justify-end">
        <button
          type="button"
          onClick={handleLogout}
          className="px-4 py-2 border-[1.5px] border-[#111111] bg-white hover:bg-[#111111] hover:text-[#F6F6F4] font-mono text-xs font-medium"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
