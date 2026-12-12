import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const AuthContext = createContext(null);

const DEFAULT_PREFS = {
  reading_mode: 'long-strip',
  data_saver: false,
  auto_scroll_speed: 2,
  preferred_langs: ['id', 'en'],
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [preferences, setPreferences] = useState(DEFAULT_PREFS);
  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const loadUserData = useCallback(async (userId) => {
    if (!supabase || !userId) return;

    const [profileRes, prefsRes, bookmarksRes, historyRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
      supabase
        .from('user_bookmarks')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('reading_history')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false }),
    ]);

    if (profileRes.data) setProfile(profileRes.data);
    if (prefsRes.data) setPreferences({ ...DEFAULT_PREFS, ...prefsRes.data });
    if (bookmarksRes.data) setBookmarks(bookmarksRes.data);
    if (historyRes.data) setHistory(historyRes.data);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session: activeSession } }) => {
      setSession(activeSession);
      if (activeSession?.user) {
        loadUserData(activeSession.user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        loadUserData(nextSession.user.id);
      } else {
        setProfile(null);
        setBookmarks([]);
        setHistory([]);
        setPreferences(DEFAULT_PREFS);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadUserData]);

  const toggleBookmark = async (manga) => {
    if (!session?.user || !supabase) {
      setAuthModalOpen(true);
      return;
    }

    const exists = bookmarks.find((b) => b.manga_id === manga.id);
    if (exists) {
      await supabase
        .from('user_bookmarks')
        .delete()
        .eq('user_id', session.user.id)
        .eq('manga_id', manga.id);
      setBookmarks((prev) => prev.filter((b) => b.manga_id !== manga.id));
    } else {
      const payload = {
        user_id: session.user.id,
        manga_id: manga.id,
        manga_title: manga.title,
        cover_url: manga.coverUrl || '',
        status: 'reading',
        updated_at: new Date().toISOString(),
      };
      const { data } = await supabase
        .from('user_bookmarks')
        .upsert(payload, { onConflict: 'user_id,manga_id' })
        .select()
        .single();
      if (data) setBookmarks((prev) => [data, ...prev]);
    }
  };

  const saveReadingProgress = async ({
    mangaId,
    mangaTitle,
    coverUrl,
    chapterId,
    chapterNumber,
    lastPageNumber,
    totalPages,
    incrementStats = false,
  }) => {
    if (!session?.user || !supabase) return;

    const payload = {
      user_id: session.user.id,
      manga_id: mangaId,
      manga_title: mangaTitle,
      cover_url: coverUrl || '',
      chapter_id: chapterId,
      chapter_number: String(chapterNumber),
      last_page_number: lastPageNumber,
      total_pages: totalPages,
      updated_at: new Date().toISOString(),
    };

    const { data } = await supabase
      .from('reading_history')
      .upsert(payload, { onConflict: 'user_id,manga_id' })
      .select()
      .single();

    if (data) {
      setHistory((prev) => [data, ...prev.filter((h) => h.manga_id !== mangaId)]);
    }

    if (incrementStats && profile) {
      const nextChapters = (profile.chapters_read || 0) + 1;
      const nextPages = (profile.pages_read || 0) + (totalPages || 1);
      await supabase
        .from('profiles')
        .update({ chapters_read: nextChapters, pages_read: nextPages })
        .eq('id', session.user.id);
      setProfile((prev) =>
        prev ? { ...prev, chapters_read: nextChapters, pages_read: nextPages } : prev
      );
    }
  };

  const updatePreferences = async (patch) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);

    if (!session?.user || !supabase) return;
    await supabase.from('user_preferences').upsert({
      user_id: session.user.id,
      reading_mode: next.reading_mode,
      data_saver: next.data_saver,
      auto_scroll_speed: next.auto_scroll_speed,
      preferred_langs: next.preferred_langs,
      updated_at: new Date().toISOString(),
    });
  };

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
  };

  const isAdmin = profile?.role === 'admin' || profile?.role === 'super_admin';

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        profile,
        isAdmin,
        preferences,
        bookmarks,
        history,
        loading,
        authModalOpen,
        setAuthModalOpen,
        toggleBookmark,
        saveReadingProgress,
        updatePreferences,
        refreshUserData: () => session?.user && loadUserData(session.user.id),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
