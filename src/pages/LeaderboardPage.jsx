import React, { useEffect, useState } from 'react';
import AvatarBox from '../components/AvatarBox';
import RoleBadge from '../components/RoleBadge';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export default function LeaderboardPage({ onNavigate }) {
  const { user, profile, isStaff, setAuthModalOpen } = useAuth();
  const [activeTab, setActiveTab] = useState('readers'); // 'readers' | 'staff'
  const [readersList, setReadersList] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchLeaderboard() {
      if (!isSupabaseConfigured || !supabase) {
        setLoading(false);
        setError('Supabase belum dikonfigurasi.');
        return;
      }

      setLoading(true);
      const [readersRes, staffRes] = await Promise.all([
        // Papan Peringkat Pembaca: Hanya role 'user' + 'super_admin' (@adam). Admin biasa dikecualikan!
        supabase
          .from('profiles')
          .select('id, username, avatar_url, role, chapters_read_count')
          .in('role', ['user', 'super_admin'])
          .order('chapters_read_count', { ascending: false })
          .order('updated_at', { ascending: true })
          .limit(50),
        // Menu Admin Tersendiri: Menampilkan Super Admin (@adam) + seluruh Admin
        supabase
          .from('profiles')
          .select('id, username, avatar_url, role, chapters_read_count')
          .in('role', ['super_admin', 'admin'])
          .order('chapters_read_count', { ascending: false }),
      ]);

      if (!active) return;

      if (readersRes.error) {
        setError(readersRes.error.message);
      } else {
        setReadersList(readersRes.data || []);
        const sortedStaff = [...(staffRes.data || [])].sort((a, b) => {
          if (a.role === 'super_admin' && b.role !== 'super_admin') return -1;
          if (b.role === 'super_admin' && a.role !== 'super_admin') return 1;
          return (b.chapters_read_count || 0) - (a.chapters_read_count || 0);
        });
        setStaffList(sortedStaff);
      }
      setLoading(false);
    }

    fetchLeaderboard();
    return () => {
      active = false;
    };
  }, [profile?.chapters_read_count]);

  const userRankIndex = user
    ? readersList.findIndex((item) => item.id === user.id)
    : -1;

  const displayedList = activeTab === 'readers' ? readersList : staffList;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-white/[0.06]">
        <div>
          <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Leaderboard
          </h1>
          <p className="font-sans text-xs text-[#7E7E8A] mt-0.5">
            {activeTab === 'readers'
              ? 'Top 50 Pembaca Aktif adamDEX'
              : 'Jajaran Super Admin & Pengelola adamDEX'}
          </p>
        </div>

        {/* Switcher: Pembaca vs Menu Admin Tersendiri */}
        <div className="inline-flex items-center p-1 rounded-xl bg-[#111114] font-sans text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('readers')}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === 'readers'
                ? 'bg-white text-[#09090B] font-semibold'
                : 'text-[#8E8E98] hover:text-white'
            }`}
          >
            Top Readers
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('staff')}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
              activeTab === 'staff'
                ? 'bg-white text-[#09090B] font-semibold'
                : 'text-[#8E8E98] hover:text-white'
            }`}
          >
            Admin & Staff ({staffList.length})
          </button>
        </div>
      </div>

      {user && profile ? (
        <div className="rounded-2xl bg-[#111114] p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <AvatarBox
              username={profile.username}
              avatarUrl={profile.avatar_url}
              sizeClass="w-11 h-11 text-sm"
            />
            <div className="min-w-0">
              <div className="font-sans text-xs text-[#8E8E98]">
                {profile.role === 'admin'
                  ? 'Terdaftar di Papan Admin & Staff'
                  : 'Peringkat Kamu'}
              </div>
              <div className="flex items-center gap-2 font-mono text-sm sm:text-base font-bold text-white truncate">
                <span className="truncate">
                  {profile.role === 'admin'
                    ? `@${profile.username}`
                    : `${userRankIndex !== -1 ? `#${userRankIndex + 1}` : 'Unranked'} · @${profile.username}`}
                </span>
                <RoleBadge role={profile.role} compact />
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="font-mono text-xl font-bold text-white">
              {profile.chapters_read_count || 0}
            </div>
            <div className="font-sans text-[11px] text-[#7E7E8A]">Chapters</div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111114] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-sans text-xs sm:text-sm text-[#8E8E98]">
            Login dan pasang @username untuk mencatat progres baca dan masuk papan peringkat.
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-white text-[#09090B] font-sans text-xs font-semibold shrink-0"
          >
            Join Leaderboard →
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-500/10 p-4 font-sans text-xs text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="font-sans text-xs text-[#8E8E98] py-8">
          Memuat papan peringkat...
        </div>
      ) : displayedList.length === 0 ? (
        <div className="rounded-2xl bg-[#111114] p-10 text-center font-sans text-xs text-[#8E8E98]">
          Belum ada data tercatat di daftar ini.
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111114] overflow-hidden">
          <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-[#151519] font-sans text-xs font-medium text-[#7E7E8A]">
            <div className="flex items-center gap-3">
              <span className="w-10">{activeTab === 'readers' ? 'Rank' : 'Tier'}</span>
              <span>{activeTab === 'readers' ? 'Reader' : 'Pengelola'}</span>
            </div>
            <span>Dibaca</span>
          </div>

          <ul className="divide-y divide-white/[0.05]">
            {displayedList.map((entry, idx) => {
              const rank = idx + 1;
              const isTop3 = activeTab === 'readers' && rank <= 3;
              const isSelf = user && entry.id === user.id;

              return (
                <li
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 ${
                    isSelf ? 'bg-white/[0.06]' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`w-10 text-center shrink-0 font-mono text-xs font-semibold py-0.5 rounded ${
                        isTop3
                          ? 'bg-white text-[#09090B]'
                          : 'text-[#7E7E8A]'
                      }`}
                    >
                      {activeTab === 'readers'
                        ? `#${String(rank).padStart(2, '0')}`
                        : entry.role === 'super_admin'
                        ? 'ROOT'
                        : 'MOD'}
                    </span>

                    <AvatarBox
                      username={entry.username}
                      avatarUrl={entry.avatar_url}
                      sizeClass="w-8 h-8 text-xs"
                    />
                    <span className="font-mono text-xs sm:text-sm font-medium text-white truncate">
                      @{entry.username}
                    </span>
                    <RoleBadge role={entry.role} compact />
                  </div>

                  <div className="shrink-0 font-mono text-xs sm:text-sm font-semibold text-white">
                    {entry.chapters_read_count} CH
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {user && (
        <div className="flex items-center justify-between pt-1">
          {isStaff ? (
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/admin');
              }}
              className="font-mono text-xs text-white/90 hover:text-white underline underline-offset-4"
            >
              ⚡ Buka Console Pengelola
            </a>
          ) : (
            <span />
          )}

          <a
            href="/profile"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/profile');
            }}
            className="font-sans text-xs text-[#8E8E98] hover:text-white underline underline-offset-4"
          >
            Edit Profil →
          </a>
        </div>
      )}
    </div>
  );
}
