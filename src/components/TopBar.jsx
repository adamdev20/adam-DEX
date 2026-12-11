import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import AdminBadge from './AdminBadge';
import AvatarBox from './AvatarBox';

export default function TopBar({
  currentRoute,
  searchQuery,
  onSearchChange,
  onNavigate,
  lang,
  onLangChange,
}) {
  const { user, profile, isAdmin, setAuthModalOpen } = useAuth();
  const { bookmarks, announcement } = useLibrary();

  const navItems = [
    { label: 'Jelajah', path: '#/' },
    { label: `Library${bookmarks.length ? ` (${bookmarks.length})` : ''}`, path: '#/library' },
    { label: 'Leaderboard', path: '#/leaderboard' },
    ...(isAdmin ? [{ label: 'Admin', path: '#/admin' }] : []),
  ];

  const isActive = (path) => {
    if (path === '#/') return currentRoute === '#/' || currentRoute === '';
    return currentRoute.startsWith(path);
  };

  const mobileItems = [
    { label: 'Jelajah', path: '#/', icon: '⌕' },
    {
      label: bookmarks.length ? `Library (${bookmarks.length})` : 'Library',
      path: '#/library',
      icon: '▤',
    },
    { label: 'Rank', path: '#/leaderboard', icon: '★' },
    ...(isAdmin ? [{ label: 'Admin', path: '#/admin', icon: '⚡' }] : []),
    { label: user ? 'Profil' : 'Akun', path: '#/profile', icon: '◉' },
  ];

  return (
    <>
      {announcement?.announcement_active && announcement?.announcement_text && (
        <div className="w-full bg-white text-[#0A0A0B] px-4 py-1.5 text-center font-sans text-xs font-medium border-b border-black/10">
          <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#0A0A0B] text-white mr-2">
            INFO
          </span>
          <span>{announcement.announcement_text}</span>
        </div>
      )}

      <header className="sticky top-0 z-40 w-full bg-[#0A0A0B]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex flex-wrap md:flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
          {/* Left: Back to Hub + Brand adamDEX + Language Switch */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <a
              href="https://adamsnyder.my.id"
              className="font-mono text-[11px] text-[#8E8E98] hover:text-white border border-white/10 hover:border-white/25 rounded-md px-2 py-1 transition-colors"
              title="Kembali ke adamHub"
            >
              ← hub
            </a>

            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/');
              }}
              className="inline-flex items-center gap-1 font-sans text-lg sm:text-xl font-bold tracking-tight text-white"
            >
              <span>adam</span>
              <span className="font-mono text-xs sm:text-sm font-bold px-1.5 py-0.5 rounded bg-white text-[#0A0A0B] tracking-normal">
                DEX
              </span>
            </a>

            {/* Segmented Language Switch [ ID | EN ] */}
            <div
              role="group"
              aria-label="Bahasa Chapter"
              className="inline-flex items-center p-0.5 rounded-md bg-[#141418] border border-white/10 font-mono text-[11px] font-medium"
            >
              <button
                type="button"
                onClick={() => onLangChange('id')}
                className={`px-2 py-0.5 rounded-[4px] transition-all cursor-pointer ${
                  lang === 'id'
                    ? 'bg-white text-[#0A0A0B] font-semibold'
                    : 'text-[#8E8E98] hover:text-white'
                }`}
                title="Bahasa Indonesia"
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => onLangChange('en')}
                className={`px-2 py-0.5 rounded-[4px] transition-all cursor-pointer ${
                  lang === 'en'
                    ? 'bg-white text-[#0A0A0B] font-semibold'
                    : 'text-[#8E8E98] hover:text-white'
                }`}
                title="English"
              >
                EN
              </button>
            </div>
          </div>

          {/* Center: Search Input */}
          <div className="order-3 md:order-2 w-full md:max-w-xs lg:max-w-sm">
            <div className="relative flex items-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="w-4 h-4 text-[#6E6E78] absolute left-3 pointer-events-none"
              >
                <path
                  d="M9 15.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM14 14l3.5 3.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (currentRoute !== '#/' && e.target.value.trim()) {
                    onNavigate('#/');
                  }
                }}
                placeholder="Cari judul manga atau manhwa..."
                className="w-full bg-[#141418] border border-white/10 focus:border-white/35 rounded-lg pl-9 pr-12 py-1.5 font-sans text-sm text-white placeholder:text-[#6E6E78] focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 font-mono text-[10px] text-[#8E8E98] hover:text-white bg-white/5 px-1.5 py-0.5 rounded"
                >
                  ESC
                </button>
              )}
            </div>
          </div>

          {/* Right: Desktop Nav + Account Button */}
          <div className="order-2 md:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.path);
                  }}
                  className={`px-2.5 py-1.5 rounded-md font-sans text-xs font-medium transition-colors ${
                    isActive(item.path)
                      ? 'bg-white/10 text-white'
                      : 'text-[#8E8E98] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="h-4 w-[1px] bg-white/10 mx-0.5 hidden md:block" />

            {user ? (
              <a
                href="#/profile"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#/profile');
                }}
                className={`flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full border transition-colors ${
                  currentRoute === '#/profile'
                    ? 'border-white/40 bg-white/10'
                    : 'border-white/10 bg-[#141418] hover:border-white/30'
                }`}
              >
                <AvatarBox
                  username={profile?.username}
                  avatarUrl={profile?.avatar_url}
                  sizeClass="w-6 h-6 text-[10px]"
                />
                <span className="font-mono text-xs text-white/90 max-w-[80px] sm:max-w-none truncate">
                  @{profile?.username || 'user'}
                </span>
                {isAdmin && <AdminBadge compact />}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-3 py-1.5 rounded-md bg-white text-[#0A0A0B] hover:bg-white/90 font-sans text-xs font-semibold transition-colors cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (< 768px) */}
      <nav
        aria-label="Navigasi Utama"
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0A0A0B]/95 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom)] grid ${
          isAdmin ? 'grid-cols-5' : 'grid-cols-4'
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
                active ? 'text-white font-semibold' : 'text-[#8E8E98]'
              }`}
            >
              <span className="font-mono text-sm leading-none">{item.icon}</span>
              <span className="truncate max-w-[70px]">{item.label}</span>
            </a>
          );
        })}
      </nav>
    </>
  );
}
