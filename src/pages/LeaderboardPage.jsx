import React, { useEffect, useState } from 'react';
import AdminBadge from '../components/AdminBadge';
import AvatarBox from '../components/AvatarBox';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export default function LeaderboardPage({ onNavigate }) {
  const { user, profile, isAdmin, setAuthModalOpen } = useAuth();
  const [leaders, setLeaders] = useState([]);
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
      const { data, error: fetchError } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, role, chapters_read_count')
        .order('chapters_read_count', { ascending: false })
        .order('updated_at', { ascending: true })
        .limit(50);

      if (!active) return;

      if (fetchError) {
        setError(fetchError.message);
      } else {
        setLeaders(data || []);
      }
      setLoading(false);
    }

    fetchLeaderboard();
    return () => {
      active = false;
    };
  }, [profile?.chapters_read_count]);

  const userRankIndex = user
    ? leaders.findIndex((item) => item.id === user.id)
    : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] pb-4 mb-6">
        <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Leaderboard
        </h1>
        <span className="font-mono text-xs text-[#8E8E98]">
          Top 50 adamDEX Readers
        </span>
      </div>

      {user && profile ? (
        <div className="rounded-xl border border-white/20 bg-[#141418] p-4 mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AvatarBox
              username={profile.username}
              avatarUrl={profile.avatar_url}
              sizeClass="w-10 h-10 sm:w-11 sm:h-11 text-sm"
            />
            <div className="min-w-0">
              <div className="font-sans text-xs text-[#8E8E98]">
                Peringkat Kamu
              </div>
              <div className="flex items-center gap-2 font-mono text-sm sm:text-base font-bold text-white truncate">
                <span className="truncate">
                  {userRankIndex !== -1 ? `#${userRankIndex + 1}` : 'Unranked'} · @
                  {profile.username}
                </span>
                {isAdmin && <AdminBadge compact />}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="font-mono text-lg sm:text-xl font-bold text-white">
              {profile.chapters_read_count || 0}
            </div>
            <div className="font-sans text-[11px] text-[#8E8E98]">Chapters</div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-[#121216] p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-sans text-xs sm:text-sm text-[#8E8E98]">
            Login dan pasang @username untuk mencatat progres baca dan masuk papan peringkat.
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-4 py-2 rounded-lg bg-white text-[#0A0A0B] font-sans text-xs font-semibold shrink-0"
          >
            Join Leaderboard →
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 mb-6 font-sans text-xs text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="font-sans text-xs text-[#8E8E98] py-8">
          Memuat papan peringkat...
        </div>
      ) : leaders.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-8 text-center font-sans text-xs text-[#8E8E98]">
          Belum ada data pembaca yang tercatat.
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-[#121216] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] bg-[#16161B] font-sans text-xs font-medium text-[#8E8E98]">
            <div className="flex items-center gap-3">
              <span className="w-10">Rank</span>
              <span>Reader</span>
            </div>
            <span>Dibaca</span>
          </div>

          <ul className="divide-y divide-white/[0.06]">
            {leaders.map((entry, idx) => {
              const rank = idx + 1;
              const isTop3 = rank <= 3;
              const isSelf = user && entry.id === user.id;
              const entryAdmin = entry.role === 'admin';

              return (
                <li
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 px-4 py-3 ${
                    isSelf
                      ? 'bg-white/[0.07]'
                      : entryAdmin
                      ? 'bg-white/[0.03]'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <span
                      className={`w-10 text-center shrink-0 font-mono text-xs font-semibold py-0.5 rounded ${
                        isTop3
                          ? 'bg-white text-[#0A0A0B]'
                          : 'text-[#8E8E98]'
                      }`}
                    >
                      #{String(rank).padStart(2, '0')}
                    </span>

                    <AvatarBox
                      username={entry.username}
                      avatarUrl={entry.avatar_url}
                      sizeClass="w-8 h-8 text-xs"
                    />
                    <span className="font-mono text-xs sm:text-sm font-medium text-white truncate">
                      @{entry.username}
                    </span>
                    {entryAdmin && <AdminBadge compact />}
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
        <div className="mt-5 flex items-center justify-between">
          {isAdmin ? (
            <a
              href="#/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/admin');
              }}
              className="font-mono text-xs text-white/90 hover:text-white underline underline-offset-4"
            >
              ⚡ Kelola Leaderboard di Admin Console
            </a>
          ) : (
            <span />
          )}

          <a
            href="#/profile"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/profile');
            }}
            className="font-sans text-xs text-[#8E8E98] hover:text-white underline underline-offset-4"
          >
            Edit Username & Foto Profil →
          </a>
        </div>
      )}
    </div>
  );
}
