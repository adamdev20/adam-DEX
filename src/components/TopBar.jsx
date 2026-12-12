import { BookOpen, Bookmark, Compass, Search, Shield, Trophy, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BroadcastBanner } from './BroadcastBanner';

export function TopBar({ route, onNavigate, onOpenSearch, broadcast }) {
  const { user, profile, isAdmin, setAuthModalOpen } = useAuth();

  const navItems = [
    { name: 'home', label: 'Explore', icon: Compass },
    { name: 'library', label: 'Library', icon: Bookmark },
    { name: 'leaderboard', label: 'Rank', icon: Trophy },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090B]/95 backdrop-blur-sm">
      <BroadcastBanner broadcast={broadcast} />

      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        {/* Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate({ name: 'home' })}
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-zinc-100"
        >
          <BookOpen className="h-4 w-4 text-zinc-400" strokeWidth={1.75} />
          <span>adamDEX</span>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route.name === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => onNavigate({ name: item.name })}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-zinc-900 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex h-8 items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Search</span>
            <kbd className="hidden rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 md:inline">
              /
            </kbd>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate({ name: 'admin' })}
              title="Admin Console"
              className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                route.name === 'admin'
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-100'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Shield className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Console</span>
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => onNavigate({ name: 'profile' })}
              className={`hidden h-8 items-center gap-2 rounded-md border px-2.5 text-xs font-medium transition-colors md:flex ${
                route.name === 'profile'
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-100'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <User className="h-3.5 w-3.5 text-zinc-400" strokeWidth={1.75} />
              <span className="max-w-[96px] truncate">
                @{profile?.username || 'reader'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="h-8 rounded-md bg-zinc-100 px-3 text-xs font-medium text-zinc-950 transition-colors hover:bg-white"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
