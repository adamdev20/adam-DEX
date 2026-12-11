import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import AvatarBox from './AvatarBox';

export default function TopBar({
  currentRoute,
  searchQuery,
  onSearchChange,
  onNavigate,
  lang,
  onLangChange,
}) {
  const { user, profile, setAuthModalOpen } = useAuth();
  const { bookmarks } = useLibrary();

  const navItems = [
    { label: 'Browse', path: '#/' },
    { label: `Library (${bookmarks.length})`, path: '#/library' },
    { label: 'Leaderboard', path: '#/leaderboard' },
  ];

  const isActive = (path) => {
    if (path === '#/') return currentRoute === '#/' || currentRoute === '';
    return currentRoute.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#F6F6F4] border-b-[1.5px] border-[#111111]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Back to adamHub + Brand + Simple Language Switch */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <a
            href="https://adamsnyder.my.id"
            className="font-mono text-xs text-[#666666] hover:text-[#111111] border border-[#111111]/30 hover:border-[#111111] px-2 py-1 transition-colors"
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
            className="font-sans text-xl sm:text-2xl font-bold tracking-tight"
          >
            reader
          </a>

          {/* Simple Language Toggle [ ID | EN ] */}
          <div
            role="group"
            aria-label="Bahasa Chapter"
            className="flex items-center border-[1.5px] border-[#111111] bg-white font-mono text-[11px] font-bold"
          >
            <button
              type="button"
              onClick={() => onLangChange('id')}
              className={`px-2 py-0.5 transition-colors cursor-pointer ${
                lang === 'id'
                  ? 'bg-[#FFE600] text-[#111111]'
                  : 'text-[#666666] hover:text-[#111111]'
              }`}
              title="Tampilkan Komik & Chapter Bahasa Indonesia"
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => onLangChange('en')}
              className={`px-2 py-0.5 border-l-[1.5px] border-[#111111] transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#FFE600] text-[#111111]'
                  : 'text-[#666666] hover:text-[#111111]'
              }`}
              title="Show English Manga & Chapters"
            >
              EN
            </button>
          </div>
        </div>

        {/* Center: Search Box */}
        <div className="order-3 md:order-2 w-full md:w-60 lg:w-72">
          <div className="relative flex items-center">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (currentRoute !== '#/' && e.target.value.trim()) {
                  onNavigate('#/');
                }
              }}
              placeholder="Cari judul komik..."
              className="w-full bg-white border-[1.5px] border-[#111111] px-3 py-1.5 font-sans text-sm placeholder:text-[#666666] focus:outline-none focus:bg-[#FFE600]/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 font-mono text-xs text-[#666666] hover:text-[#111111] px-1"
              >
                ESC
              </button>
            )}
          </div>
        </div>

        {/* Right: Navigation & Profile */}
        <div className="order-2 md:order-3 flex items-center gap-1.5 sm:gap-2.5">
          <nav className="flex items-center gap-1 sm:gap-1.5">
            {navItems.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.path);
                }}
                className={`px-2 sm:px-2.5 py-1.5 font-mono text-xs font-medium border-[1.5px] transition-colors ${
                  isActive(item.path)
                    ? 'bg-[#FFE600] border-[#111111] text-[#111111]'
                    : 'border-transparent text-[#666666] hover:text-[#111111] hover:border-[#111111]/40'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {user ? (
            <a
              href="#/profile"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/profile');
              }}
              className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1 border-[1.5px] border-[#111111] transition-colors ${
                currentRoute === '#/profile'
                  ? 'bg-[#FFE600]'
                  : 'bg-white hover:bg-[#FFE600]'
              }`}
            >
              <AvatarBox
                username={profile?.username}
                avatarUrl={profile?.avatar_url}
                sizeClass="w-6 h-6 text-[10px]"
              />
              <span className="font-mono text-xs font-medium hidden sm:inline">
                @{profile?.username || 'user'}
              </span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3 py-1.5 bg-[#111111] text-[#F6F6F4] hover:bg-[#FFE600] hover:text-[#111111] border-[1.5px] border-[#111111] font-mono text-xs font-medium transition-colors cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
