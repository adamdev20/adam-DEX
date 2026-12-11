import React, { useCallback, useEffect, useState } from 'react';
import AuthModal from './components/AuthModal';
import CommandSearchModal from './components/CommandSearchModal';
import TopBar from './components/TopBar';
import { AuthProvider } from './context/AuthContext';
import { LibraryProvider } from './context/LibraryContext';
import AdminPage from './pages/AdminPage';
import DetailPage from './pages/DetailPage';
import HomePage from './pages/HomePage';
import LeaderboardPage from './pages/LeaderboardPage';
import LibraryPage from './pages/LibraryPage';
import ProfilePage from './pages/ProfilePage';
import ReadPage from './pages/ReadPage';

function getNormalizedRoute() {
  // Backward compatibility jika ada link lama memakai #/...
  if (window.location.hash && window.location.hash.startsWith('#/')) {
    const clean = window.location.hash.slice(1);
    window.history.replaceState(null, '', clean);
  }
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

function RouterShell() {
  const [route, setRoute] = useState(getNormalizedRoute);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [lang, setLang] = useState(() => localStorage.getItem('adamdex_lang') || 'id');

  const handleLangChange = useCallback((nextLang) => {
    setLang(nextLang);
    localStorage.setItem('adamdex_lang', nextLang);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(getNormalizedRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((targetPath) => {
    const normalized = targetPath.startsWith('#')
      ? targetPath.slice(1)
      : targetPath;
    window.history.pushState(null, '', normalized);
    setRoute(getNormalizedRoute());
    window.scrollTo({ top: 0 });
  }, []);

  const { pathname, search } = route;
  const params = new URLSearchParams(search);
  const isReadMode = pathname.startsWith('/read/');

  let pageContent = null;

  if (pathname.startsWith('/manga/')) {
    const slug = decodeURIComponent(pathname.slice('/manga/'.length));
    pageContent = (
      <DetailPage
        slug={slug}
        onNavigate={navigate}
        lang={lang}
        onLangChange={handleLangChange}
      />
    );
  } else if (pathname.startsWith('/read/')) {
    const endpoint = decodeURIComponent(pathname.slice('/read/'.length));
    const mangaSlug = params.get('manga') || '';
    pageContent = (
      <ReadPage
        chapterEndpoint={endpoint}
        mangaSlugParam={mangaSlug}
        onNavigate={navigate}
        lang={lang}
      />
    );
  } else if (pathname === '/library') {
    pageContent = <LibraryPage onNavigate={navigate} />;
  } else if (pathname === '/leaderboard') {
    pageContent = <LeaderboardPage onNavigate={navigate} />;
  } else if (pathname === '/profile') {
    pageContent = <ProfilePage onNavigate={navigate} />;
  } else if (pathname === '/admin') {
    pageContent = <AdminPage onNavigate={navigate} />;
  } else {
    pageContent = <HomePage onNavigate={navigate} lang={lang} />;
  }

  return (
    <div
      className={`min-h-screen flex flex-col justify-between bg-[#09090B] text-[#F4F4F6] ${
        !isReadMode ? 'pb-16 md:pb-0' : ''
      }`}
    >
      <div>
        {!isReadMode && (
          <TopBar
            currentPath={pathname}
            onOpenSearch={() => setSearchModalOpen(true)}
            onNavigate={navigate}
            lang={lang}
            onLangChange={handleLangChange}
          />
        )}
        {pageContent}
      </div>

      {!isReadMode && (
        <footer className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-14 pb-8">
          <div className="border-t border-white/[0.06] pt-5 flex items-center justify-between font-mono text-xs text-[#6E6E78]">
            <span>adamDEX v2.0 · reader.adamsnyder.my.id</span>
            <a
              href="https://adamsnyder.my.id"
              className="hover:text-white transition-colors"
            >
              adamHub
            </a>
          </div>
        </footer>
      )}

      <CommandSearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onNavigate={navigate}
        lang={lang}
      />
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LibraryProvider>
        <RouterShell />
      </LibraryProvider>
    </AuthProvider>
  );
}
