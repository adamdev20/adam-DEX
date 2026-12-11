import React, { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import AvatarBox from './AvatarBox';
import RoleBadge from './RoleBadge';

export default function TopBar({
  currentPath,
  onOpenSearch,
  onNavigate,
  lang,
  onLangChange,
}) {
  const { user, profile, isStaff, setAuthModalOpen } = useAuth();
  const { bookmarks, announcement } = useLibrary();

  useEffect(() => {
    const onShortcut = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenSearch();
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [onOpenSearch]);

  const navItems = [
    { label: 'Jelajah', path: '/' },
    { label: 'Library', path: '/library', count: bookmarks.length },
    { label: 'Leaderboard', path: '/leaderboard' },
    ...(isStaff ? [{ label: 'Console', path: '/admin' }] : []),
  ];

  const isActive = (path) => {
    if (path === '/') return currentPath === '/';
    return currentPath.startsWith(path);
  };

  const mobileItems = [
    { label: 'Jelajah', path: '/', icon: '⌕' },
    { label: 'Library', path: '/library', icon: '▤' },
    { label: 'Rank', path: '/leaderboard', icon: '★' },
    ...(isStaff ? [{ label: 'Console', path: '/admin', icon: '⚡' }] : []),
    { label: user ? 'Profil' : 'Akun', path: '/profile', icon: '◉' },
  ];

  return (
    <>
      {announcement?.announcement_active && announcement?.announcement_text && (
        <div className="w-full bg-white text-[#09090B] px-4 py-1.5 text-center font-sans text-xs font-medium">
          <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#09090B] text-white mr-2">
            INFO
          </span>
          <span>{announcement.announcement_text}</span>
        </div>
      )}

      <header className="sticky top-0 z-40 w-full bg-[#09090B]/90 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Zone 1 (Left): Hub link + Editorial Brand + Clean Text Nav */}
          <div className="flex items-center gap-5 sm:gap-7 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href="https://adamsnyder.my.id"
                className="font-mono text-[11px] text-[#7E7E8A] hover:text-white transition-colors"
                title="Kembali ke adamHub"
              >
                ← hub
              </a>

              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/');
                }}
                className="inline-flex items-center gap-1.5 font-sans text-lg font-bold tracking-tight text-white"
              >
                <span>adam</span>
                <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-white text-[#09090B]">
                  DEX
                </span>
              </a>
            </div>

            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.path);
                  }}
                  className={`px-3 py-1.5 rounded-lg font-sans text-xs font-medium transition-colors ${
                    isActive(item.path)
                      ? 'bg-white/[0.09] text-white'
                      : 'text-[#8E8E98] hover:text-white'
                  }`}
                >
                  {item.label}
                  {item.count > 0 && (
                    <span className="ml-1.5 font-mono text-[10px] opacity-70">
                      {item.count}
                    </span>
                  )}
                </a>
              ))}
            </nav>
          </div>

          {/* Zone 2 (Right): Command Search Trigger + Language Switch + Profile */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="flex items-center gap-2.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#111114] hover:bg-[#18181D] text-[#8E8E98] hover:text-white transition-colors"
              title="Cari Komik (Ctrl+K)"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="w-3.5 h-3.5"
              >
                <path
                  d="M9 15.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM14 14l3.5 3.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <span className="font-sans text-xs hidden sm:inline">Cari...</span>
              <kbd className="hidden lg:inline font-mono text-[10px] text-[#6E6E78] bg-white/[0.05] px-1.5 py-0.5 rounded">
                ⌘K
              </kbd>
            </button>

            <div
              role="group"
              aria-label="Bahasa Chapter"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#111114] font-mono text-[11px]"
            >
              <button
                type="button"
                onClick={() => onLangChange('id')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  lang === 'id'
                    ? 'bg-white text-[#09090B] font-semibold'
                    : 'text-[#8E8E98] hover:text-white'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => onLangChange('en')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  lang === 'en'
                    ? 'bg-white text-[#09090B] font-semibold'
                    : 'text-[#8E8E98] hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            {user ? (
              <a
                href="/profile"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/profile');
                }}
                className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full transition-colors ${
                  currentPath === '/profile'
                    ? 'bg-white/15'
                    : 'bg-[#111114] hover:bg-[#18181D]'
                }`}
              >
                <AvatarBox
                  username={profile?.username}
                  avatarUrl={profile?.avatar_url}
                  sizeClass="w-6 h-6 text-[10px]"
                />
                <span className="font-mono text-xs text-white/90 max-w-[76px] sm:max-w-none truncate">
                  @{profile?.username || 'user'}
                </span>
                <RoleBadge role={profile?.role} compact />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3.5 py-1.5 rounded-lg bg-white text-[#09090B] hover:bg-white/90 font-sans text-xs font-semibold transition-colors"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Utama"
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-t border-white/[0.06] pb-[env(safe-area-inset-bottom)] grid ${
          isStaff ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {mobileItems.map((item) => {
          const active = isActive(item.path);
          return (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.path);
              }}
              className={`flex flex-col items-center justify-center py-2.5 gap-0.5 font-sans text-[11px] transition-colors ${
                active ? 'text-white font-semibold' : 'text-[#7E7E8A]'
              }`}
            >
              <span className="font-mono text-sm leading-none">{item.icon}</span>
              <span className="truncate max-w-[68px]">{item.label}</span>
            </a>
          );
        })}
      </nav>
    </>
  );
}
