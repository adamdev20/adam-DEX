import { useEffect, useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { TopBar } from './components/TopBar';
import { MobileNav } from './components/MobileNav';
import { CommandSearch } from './components/CommandSearch';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { DetailPage } from './pages/DetailPage';
import { ReadPage } from './pages/ReadPage';
import { LibraryPage } from './pages/LibraryPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';

function AppContent() {
  const [route, setRoute] = useState({ name: 'home' });
  const [searchOpen, setSearchOpen] = useState(false);
  const [broadcast, setBroadcast] = useState(null);

  // Fetch initial global broadcast & subscribe to real-time updates
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase
      .from('site_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setBroadcast(data);
      });

    const channel = supabase
      .channel('site_settings_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'site_settings', filter: 'id=eq.1' },
        (payload) => {
          if (payload.new) setBroadcast(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Global '/' or Cmd+K shortcut for Command Search
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navigateToManga = (mangaId) => {
    window.scrollTo({ top: 0 });
    setRoute({ name: 'detail', mangaId });
  };

  const navigateToReader = ({ mangaId, chapterId, initialPage = 1 }) => {
    window.scrollTo({ top: 0 });
    setRoute({ name: 'read', mangaId, chapterId, initialPage });
  };

  if (route.name === 'read') {
    return (
      <ReadPage
        mangaId={route.mangaId}
        chapterId={route.chapterId}
        initialPage={route.initialPage}
        onBack={() => navigateToManga(route.mangaId)}
        onSwitchChapter={(nextChapterId, page = 1) =>
          navigateToReader({
            mangaId: route.mangaId,
            chapterId: nextChapterId,
            initialPage: page,
          })
        }
      />
    );
  }

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#09090B] text-zinc-100 selection:bg-zinc-100 selection:text-zinc-950">
      <TopBar
        route={route}
        onNavigate={(next) => {
          window.scrollTo({ top: 0 });
          setRoute(next);
        }}
        onOpenSearch={() => setSearchOpen(true)}
        broadcast={broadcast}
      />

      <main className="mx-auto max-w-6xl px-4 pt-5 pb-24 md:pb-12">
        {route.name === 'home' && (
          <HomePage
            onSelectManga={navigateToManga}
            onReadChapter={navigateToReader}
          />
        )}

        {route.name === 'detail' && (
          <DetailPage
            mangaId={route.mangaId}
            onBack={() => setRoute({ name: 'home' })}
            onReadChapter={navigateToReader}
          />
        )}

        {route.name === 'library' && (
          <LibraryPage
            onSelectManga={navigateToManga}
            onReadChapter={navigateToReader}
          />
        )}

        {route.name === 'leaderboard' && <LeaderboardPage />}

        {route.name === 'profile' && <ProfilePage />}

        {route.name === 'admin' && (
          <AdminPage
            broadcast={broadcast}
            onBroadcastUpdated={(next) => setBroadcast(next)}
          />
        )}
      </main>

      <MobileNav
        route={route}
        onNavigate={(next) => {
          window.scrollTo({ top: 0 });
          setRoute(next);
        }}
      />

      <CommandSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectManga={navigateToManga}
      />

      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
