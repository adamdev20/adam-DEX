import React, { useEffect, useState } from 'react';
import AvatarBox from '../components/AvatarBox';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export default function LeaderboardPage({ onNavigate }) {
  const { user, profile, setAuthModalOpen } = useAuth();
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
        .select('id, username, avatar_url, chapters_read_count')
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
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-[1.5px] border-[#111111] pb-4 mb-6">
        <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight">
          Leaderboard
        </h1>
        <span className="font-mono text-xs text-[#666666]">
          Top 50 Readers (Unique Chapters)
        </span>
      </div>

      {/* Personal Rank Card or Guest CTA */}
      {user && profile ? (
        <div className="border-[1.5px] border-[#111111] bg-[#FFE600] shadow-brutal p-4 mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <AvatarBox
              username={profile.username}
              avatarUrl={profile.avatar_url}
              sizeClass="w-11 h-11 text-sm"
            />
            <div className="min-w-0">
              <div className="font-mono text-xs uppercase text-[#111111]/75">
                Peringkat Kamu
              </div>
              <div className="font-mono text-base font-bold truncate">
                {userRankIndex !== -1 ? `#${userRankIndex + 1}` : 'Unranked'} — @
                {profile.username}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="font-mono text-xl font-bold">
              {profile.chapters_read_count || 0}
            </div>
            <div className="font-mono text-[11px] uppercase">Chapters</div>
          </div>
        </div>
      ) : (
        <div className="border-[1.5px] border-[#111111] bg-white p-4 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-sans text-sm">
            Login dan pasang @username untuk mencatat progres baca dan masuk papan peringkat.
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-4 py-2 bg-[#111111] text-[#F6F6F4] hover:bg-[#FFE600] hover:text-[#111111] border-[1.5px] border-[#111111] font-mono text-xs font-bold shrink-0"
          >
            Join Leaderboard →
          </button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="border-[1.5px] border-[#111111] bg-[#FFE600] p-4 mb-6 font-mono text-xs">
          {error}
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="font-mono text-xs text-[#666666] py-8">
          Memuat papan peringkat...
        </div>
      ) : leaders.length === 0 ? (
        <div className="border-[1.5px] border-[#111111] bg-white p-8 text-center font-mono text-xs text-[#666666]">
          Belum ada data pembaca yang tercatat.
        </div>
      ) : (
        <div className="border-[1.5px] border-[#111111] bg-white">
          <div className="grid grid-cols-12 px-4 py-2.5 border-b-[1.5px] border-[#111111] bg-[#F6F6F4] font-mono text-[11px] uppercase text-[#666666]">
            <div className="col-span-2">Rank</div>
            <div className="col-span-7">Reader</div>
            <div className="col-span-3 text-right">Read</div>
          </div>

          <ul>
            {leaders.map((entry, idx) => {
              const rank = idx + 1;
              const isTop3 = rank <= 3;
              const isSelf = user && entry.id === user.id;

              return (
                <li
                  key={entry.id}
                  className={`grid grid-cols-12 items-center px-4 py-3 border-b border-[#111111]/15 last:border-b-0 ${
                    isSelf ? 'bg-[#FFE600]/35' : ''
                  }`}
                >
                  <div className="col-span-2">
                    <span
                      className={`inline-block font-mono text-xs font-bold px-2 py-0.5 border ${
                        isTop3
                          ? 'bg-[#FFE600] border-[#111111] text-[#111111]'
                          : 'border-transparent text-[#666666]'
                      }`}
                    >
                      #{String(rank).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="col-span-7 flex items-center gap-3 min-w-0 pr-2">
                    <AvatarBox
                      username={entry.username}
                      avatarUrl={entry.avatar_url}
                      sizeClass="w-8 h-8 text-xs"
                    />
                    <span className="font-mono text-xs sm:text-sm font-medium truncate">
                      @{entry.username}
                    </span>
                  </div>

                  <div className="col-span-3 text-right font-mono text-xs sm:text-sm font-bold">
                    {entry.chapters_read_count} CH
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {user && (
        <div className="mt-6 text-right">
          <a
            href="#/profile"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/profile');
            }}
            className="font-mono text-xs underline underline-offset-4 hover:bg-[#FFE600] px-1"
          >
            Edit Username & Foto Profil →
          </a>
        </div>
      )}
    </div>
  );
}
