import { useEffect, useState } from 'react';
import { Loader2, Trophy } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export function LeaderboardPage() {
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    supabase
      .from('profiles')
      .select('id, username, display_name, role, chapters_read, pages_read')
      .order('chapters_read', { ascending: false })
      .order('pages_read', { ascending: false })
      .limit(25)
      .then(({ data }) => {
        if (data) setLeaders(data);
        setLoading(false);
      });
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-zinc-400" strokeWidth={1.75} />
          <h1 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Community Leaderboard
          </h1>
        </div>
        <span className="font-mono text-[10px] uppercase text-zinc-500">
          Top 25 Readers
        </span>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
        </div>
      ) : leaders.length === 0 ? (
        <p className="py-12 text-center text-xs text-zinc-500">
          Belum ada data peringkat pembaca.
        </p>
      ) : (
        <div className="divide-y divide-zinc-800/80 rounded-md border border-zinc-800 bg-[#111113]">
          {leaders.map((row, index) => (
            <div
              key={row.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-6 shrink-0 font-mono text-xs text-zinc-500">
                  {String(index + 1).padStart(2, '0')}
                </span>

                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-zinc-800 bg-zinc-950 font-mono text-[11px] font-semibold uppercase text-zinc-200">
                  {(row.username || 'R')[0]}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-medium text-zinc-100">
                      @{row.username}
                    </span>
                    {row.role !== 'user' && (
                      <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                        {row.role}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right font-mono text-[11px]">
                <span className="font-semibold text-zinc-100">
                  {row.chapters_read} ch
                </span>
                <span className="ml-2 text-zinc-500">({row.pages_read} hal)</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
