import React, { useCallback, useEffect, useState } from 'react';
import AuthModal from './components/AuthModal';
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

function parseHashRoute(hashStr) {
  const raw = (hashStr || '#/').replace(/^#/, '');
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  return {
    path: pathPart || '/',
    params,
  };
}

function RouterShell() {
  const [hash, setHash] = useState(() => window.location.hash || '#/');
  const [searchQuery, setSearchQuery] = useState('');
  const [lang, setLang] = useState(() => localStorage.getItem('adamdex_lang') || 'id');

  const handleLangChange = useCallback((nextLang) => {
    setLang(nextLang);
    localStorage.setItem('adamdex_lang', nextLang);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setHash(window.location.hash || '#/');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((targetHash) => {
    window.location.hash = targetHash;
    setHash(targetHash);
    window.scrollTo({ top: 0 });
  }, []);

  const { path, params } = parseHashRoute(hash);
  const isReadMode = path.startsWith('/read/');

  let pageContent = null;

  if (path.startsWith('/manga/')) {
    const slug = decodeURIComponent(path.slice('/manga/'.length));
    pageContent = (
      <DetailPage
        slug={slug}
        onNavigate={navigate}
        lang={lang}
        onLangChange={handleLangChange}
      />
    );
  } else if (path.startsWith('/read/')) {
    const endpoint = decodeURIComponent(path.slice('/read/'.length));
    const mangaSlug = params.get('manga') || '';
    pageContent = (
      <ReadPage
        chapterEndpoint={endpoint}
        mangaSlugParam={mangaSlug}
        onNavigate={navigate}
        lang={lang}
      />
    );
  } else if (path === '/library') {
    pageContent = <LibraryPage onNavigate={navigate} />;
  } else if (path === '/leaderboard') {
    pageContent = <LeaderboardPage onNavigate={navigate} />;
  } else if (path === '/profile') {
    pageContent = <ProfilePage onNavigate={navigate} />;
  } else if (path === '/admin') {
    pageContent = <AdminPage onNavigate={navigate} />;
  } else {
    pageContent = (
      <HomePage
        searchQuery={searchQuery}
        onNavigate={navigate}
        lang={lang}
      />
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col justify-between bg-[#0A0A0B] text-[#F4F4F6] ${
        !isReadMode ? 'pb-16 md:pb-0' : ''
      }`}
    >
      <div>
        {!isReadMode && (
          <TopBar
            currentRoute={hash}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onNavigate={navigate}
            lang={lang}
            onLangChange={handleLangChange}
          />
        )}
        {pageContent}
      </div>

      {!isReadMode && (
        <footer className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-12 sm:pt-16 pb-8">
          <div className="border-t border-white/[0.08] pt-5 flex items-center justify-between font-mono text-xs text-[#6E6E78]">
            <span>adamDEX · reader.adamsnyder.my.id</span>
            <a
              href="https://adamsnyder.my.id"
              className="hover:text-white transition-colors"
            >
              adamHub
            </a>
          </div>
        </footer>
      )}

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
