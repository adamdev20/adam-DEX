import { LogOut, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, profile, preferences, updatePreferences, signOut, setAuthModalOpen } =
    useAuth();

  if (!user) {
    return (
      <div className="rounded-md border border-zinc-800 bg-[#111113] p-8 text-center">
        <User className="mx-auto h-5 w-5 text-zinc-500" strokeWidth={1.75} />
        <p className="mt-2 text-xs text-zinc-300">Belum masuk ke akun.</p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="mt-4 h-8 rounded-md bg-zinc-100 px-4 text-xs font-medium text-zinc-950"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-[#111113] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-zinc-700 bg-zinc-950 font-mono text-sm font-semibold uppercase text-zinc-100">
            {(profile?.username || user.email || 'A')[0]}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-zinc-100">
                @{profile?.username || 'reader'}
              </p>
              {profile?.role && profile.role !== 'user' && (
                <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                  {profile.role}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={signOut}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-300 hover:border-zinc-700 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Reading Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-md border border-zinc-800 bg-[#111113] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Chapters Read
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-zinc-100">
            {profile?.chapters_read || 0}
          </p>
        </div>

        <div className="rounded-md border border-zinc-800 bg-[#111113] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Pages Read
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-zinc-100">
            {profile?.pages_read || 0}
          </p>
        </div>
      </div>

      {/* Synced Preferences */}
      <div className="space-y-3 rounded-md border border-zinc-800 bg-[#111113] p-4">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-200">
          Reader Preferences
        </h2>

        <div className="flex items-center justify-between pt-1 text-xs">
          <span className="text-zinc-400">Default Mode</span>
          <select
            value={preferences.reading_mode}
            onChange={(e) => updatePreferences({ reading_mode: e.target.value })}
            className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none"
          >
            <option value="long-strip">Long-Strip</option>
            <option value="rtl">Paged RTL</option>
            <option value="ltr">Paged LTR</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-400">Data Saver</span>
          <button
            type="button"
            onClick={() => updatePreferences({ data_saver: !preferences.data_saver })}
            className={`rounded-md border px-3 py-1 font-mono text-[10px] uppercase ${
              preferences.data_saver
                ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                : 'border-zinc-800 bg-zinc-950 text-zinc-500'
            }`}
          >
            {preferences.data_saver ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </div>
    </div>
  );
}
