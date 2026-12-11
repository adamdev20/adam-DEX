import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cleanSlug } from '../lib/mangaApi';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const LibraryContext = createContext(null);

const LOCAL_BOOKMARKS_KEY = 'adamdex_guest_bookmarks_v1';
const LOCAL_HISTORY_KEY = 'adamdex_guest_history_v1';
const LOCAL_PREFS_KEY = 'adamdex_prefs_v2';
const GUEST_BOOKMARK_LIMIT = 20;

function readLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function LibraryProvider({ children }) {
  const { user, isStaff, refreshProfile } = useAuth();

  const [bookmarks, setBookmarks] = useState([]);
  const [historyMap, setHistoryMap] = useState({});
  const [announcement, setAnnouncement] = useState({
    announcement_text: '',
    announcement_active: false,
  });
  const [featuredManga, setFeaturedManga] = useState([]);
  const [preferences, setPreferences] = useState(() =>
    readLocalJson(LOCAL_PREFS_KEY, {
      reader_width: '800px',
      reader_theme: 'dark',
      reader_mode: 'strip',
      data_saver: false,
      preload_all: false,
    })
  );
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  const loadGlobalSiteData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;

    const [annRes, featRes] = await Promise.all([
      supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      supabase
        .from('featured_manga')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

    if (annRes.data) {
      setAnnouncement({
        announcement_text: annRes.data.announcement_text || '',
        announcement_active: Boolean(annRes.data.announcement_active),
      });
    }
    if (Array.isArray(featRes.data)) {
      setFeaturedManga(featRes.data);
    }
  }, []);

  useEffect(() => {
    loadGlobalSiteData();
  }, [loadGlobalSiteData]);

  const syncGuestDataToCloud = useCallback(async (userId) => {
    if (!supabase || !userId) return;

    const guestBookmarks = readLocalJson(LOCAL_BOOKMARKS_KEY, []);
    if (guestBookmarks.length > 0) {
      const payload = guestBookmarks.map((b) => ({
        user_id: userId,
        manga_slug: cleanSlug(b.manga_slug),
        manga_title: b.manga_title,
        manga_thumb: b.manga_thumb || '',
        manga_type: b.manga_type || 'Manga',
        status: b.status || 'reading',
        updated_at: b.updated_at || new Date().toISOString(),
      }));

      await supabase
        .from('user_bookmarks')
        .upsert(payload, { onConflict: 'user_id,manga_slug', ignoreDuplicates: true });

      localStorage.removeItem(LOCAL_BOOKMARKS_KEY);
    }

    const guestHistory = readLocalJson(LOCAL_HISTORY_KEY, {});
    const historyEntries = Object.values(guestHistory);
    if (historyEntries.length > 0) {
      const historyPayload = historyEntries.map((h) => ({
        user_id: userId,
        manga_slug: cleanSlug(h.manga_slug),
        manga_title: h.manga_title,
        manga_thumb: h.manga_thumb || '',
        last_chapter_endpoint: cleanSlug(h.last_chapter_endpoint),
        last_chapter_title: h.last_chapter_title,
        last_page_number: h.last_page_number || 1,
        scroll_percent: h.scroll_percent || 0,
        read_chapters: h.read_chapters || [],
        updated_at: h.updated_at || new Date().toISOString(),
      }));

      await supabase
        .from('reading_history')
        .upsert(historyPayload, { onConflict: 'user_id,manga_slug', ignoreDuplicates: true });

      localStorage.removeItem(LOCAL_HISTORY_KEY);
    }
  }, []);

  const loadLibraryData = useCallback(async () => {
    if (!user || !supabase) {
      setBookmarks(readLocalJson(LOCAL_BOOKMARKS_KEY, []));
      setHistoryMap(readLocalJson(LOCAL_HISTORY_KEY, {}));
      setPreferences((prev) => ({
        ...prev,
        ...readLocalJson(LOCAL_PREFS_KEY, {
          reader_width: '800px',
          reader_theme: 'dark',
          reader_mode: 'strip',
          data_saver: false,
          preload_all: false,
        }),
      }));
      return;
    }

    setLoadingLibrary(true);
    try {
      await syncGuestDataToCloud(user.id);

      const [bmRes, histRes, prefRes] = await Promise.all([
        supabase
          .from('user_bookmarks')
          .select('*')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false }),
        supabase
          .from('reading_history')
          .select('*')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false }),
        supabase
          .from('user_preferences')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);

      if (bmRes.data) setBookmarks(bmRes.data);

      if (histRes.data) {
        const map = {};
        for (const item of histRes.data) {
          map[cleanSlug(item.manga_slug)] = item;
        }
        setHistoryMap(map);
      }

      if (prefRes.data) {
        setPreferences((prev) => ({
          ...prev,
          reader_width: prefRes.data.reader_width,
          reader_theme: prefRes.data.reader_theme,
        }));
      }
    } finally {
      setLoadingLibrary(false);
    }
  }, [user, syncGuestDataToCloud]);

  useEffect(() => {
    loadLibraryData();
  }, [loadLibraryData]);

  const saveBookmark = async (manga, status = 'reading') => {
    const slug = cleanSlug(manga.slug || manga.manga_slug);
    const entry = {
      manga_slug: slug,
      manga_title: manga.title || manga.manga_title,
      manga_thumb: manga.thumb || manga.manga_thumb || '',
      manga_type: manga.type || manga.manga_type || 'Manga',
      status,
      updated_at: new Date().toISOString(),
    };

    if (!user || !supabase) {
      const current = readLocalJson(LOCAL_BOOKMARKS_KEY, []);
      const exists = current.some((b) => cleanSlug(b.manga_slug) === slug);
      if (!exists && current.length >= GUEST_BOOKMARK_LIMIT) {
        throw new Error(
          `Batas Guest maksimal ${GUEST_BOOKMARK_LIMIT} bookmark. Login gratis untuk simpan tanpa batas & sync cloud.`
        );
      }
      const filtered = current.filter((b) => cleanSlug(b.manga_slug) !== slug);
      const next = [entry, ...filtered];
      localStorage.setItem(LOCAL_BOOKMARKS_KEY, JSON.stringify(next));
      setBookmarks(next);
      return;
    }

    const { data, error } = await supabase
      .from('user_bookmarks')
      .upsert({ user_id: user.id, ...entry }, { onConflict: 'user_id,manga_slug' })
      .select()
      .single();

    if (error) throw error;

    setBookmarks((prev) => [
      data,
      ...prev.filter((b) => cleanSlug(b.manga_slug) !== slug),
    ]);
  };

  const removeBookmark = async (rawSlug) => {
    const slug = cleanSlug(rawSlug);
    if (!user || !supabase) {
      const next = bookmarks.filter((b) => cleanSlug(b.manga_slug) !== slug);
      localStorage.setItem(LOCAL_BOOKMARKS_KEY, JSON.stringify(next));
      setBookmarks(next);
      return;
    }

    await supabase
      .from('user_bookmarks')
      .delete()
      .eq('user_id', user.id)
      .eq('manga_slug', slug);

    setBookmarks((prev) => prev.filter((b) => cleanSlug(b.manga_slug) !== slug));
  };

  const removeHistoryItem = async (rawSlug) => {
    const slug = cleanSlug(rawSlug);
    setHistoryMap((prev) => {
      const next = { ...prev };
      delete next[slug];
      if (!user || !supabase) {
        localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(next));
      }
      return next;
    });

    if (user && supabase) {
      await supabase
        .from('reading_history')
        .delete()
        .eq('user_id', user.id)
        .eq('manga_slug', slug);
    }
  };

  const updateReadingProgress = useCallback(
    async ({
      mangaSlug,
      mangaTitle,
      mangaThumb,
      chapterEndpoint,
      chapterTitle,
      pageNumber = 1,
      scrollPercent = 0,
    }) => {
      const slug = cleanSlug(mangaSlug);
      const ep = cleanSlug(chapterEndpoint);
      if (!slug || !ep) return;

      const prevRecord = historyMap[slug];
      const existingChapters = Array.isArray(prevRecord?.read_chapters)
        ? prevRecord.read_chapters
        : [];
      const mergedChapters = existingChapters.includes(ep)
        ? existingChapters
        : [...existingChapters, ep];

      const record = {
        manga_slug: slug,
        manga_title: mangaTitle || prevRecord?.manga_title || slug,
        manga_thumb: mangaThumb || prevRecord?.manga_thumb || '',
        last_chapter_endpoint: ep,
        last_chapter_title: chapterTitle || prevRecord?.last_chapter_title || ep,
        last_page_number: Math.max(1, Math.round(pageNumber || 1)),
        scroll_percent: Math.max(0, Math.min(100, Math.round(scrollPercent))),
        read_chapters: mergedChapters,
        updated_at: new Date().toISOString(),
      };

      setHistoryMap((prev) => {
        const next = { ...prev, [slug]: record };
        if (!user || !supabase) {
          localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(next));
        }
        return next;
      });

      if (user && supabase) {
        await supabase
          .from('reading_history')
          .upsert(
            { user_id: user.id, ...record },
            { onConflict: 'user_id,manga_slug' }
          );
      }
    },
    [historyMap, user]
  );

  const markChapterCompleted = useCallback(
    async ({ mangaSlug, mangaTitle, mangaThumb, chapterEndpoint, chapterTitle }) => {
      const slug = cleanSlug(mangaSlug);
      const ep = cleanSlug(chapterEndpoint);
      if (!user || !supabase || !slug || !ep) return;

      const { error } = await supabase.rpc('record_chapter_completion', {
        p_manga_slug: slug,
        p_manga_title: mangaTitle || slug,
        p_manga_thumb: mangaThumb || '',
        p_chapter_endpoint: ep,
        p_chapter_title: chapterTitle || ep,
      });

      if (!error) {
        await refreshProfile();
      }
    },
    [user, refreshProfile]
  );

  const updatePreferences = async (patch) => {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(next));

    if (user && supabase && ('reader_width' in patch || 'reader_theme' in patch)) {
      await supabase.from('user_preferences').upsert({
        user_id: user.id,
        reader_width: next.reader_width,
        reader_theme: next.reader_theme,
        updated_at: new Date().toISOString(),
      });
    }
  };

  // Export & Import JSON Backup
  const exportLibraryJson = () => {
    const payload = {
      app: 'adamDEX',
      version: '2.0',
      exported_at: new Date().toISOString(),
      bookmarks,
      history: Object.values(historyMap),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `adamdex-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importLibraryJson = async (file) => {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const importedBookmarks = Array.isArray(parsed?.bookmarks) ? parsed.bookmarks : [];
    const importedHistory = Array.isArray(parsed?.history) ? parsed.history : [];

    for (const bm of importedBookmarks.slice(0, 100)) {
      if (bm.manga_slug && bm.manga_title) {
        await saveBookmark(bm, bm.status || 'reading').catch(() => {});
      }
    }

    for (const h of importedHistory.slice(0, 100)) {
      if (h.manga_slug && h.last_chapter_endpoint) {
        await updateReadingProgress({
          mangaSlug: h.manga_slug,
          mangaTitle: h.manga_title,
          mangaThumb: h.manga_thumb,
          chapterEndpoint: h.last_chapter_endpoint,
          chapterTitle: h.last_chapter_title,
          pageNumber: h.last_page_number || 1,
          scrollPercent: h.scroll_percent || 0,
        }).catch(() => {});
      }
    }
  };

  // --- STAFF ACTIONS (SUPER ADMIN & ADMIN) ---
  const saveAnnouncement = async ({ text, active }) => {
    if (!supabase || !isStaff) throw new Error('Akses khusus Staff/Admin.');
    const payload = {
      id: 1,
      announcement_text: text.trim(),
      announcement_active: Boolean(active),
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from('site_settings')
      .upsert(payload)
      .select()
      .single();
    if (error) throw error;
    setAnnouncement({
      announcement_text: data.announcement_text,
      announcement_active: data.announcement_active,
    });
  };

  const pinFeaturedManga = async ({ slug, title, thumb, type, note = '' }) => {
    if (!supabase || !isStaff) throw new Error('Akses khusus Staff/Admin.');
    const clean = cleanSlug(slug);
    const { error } = await supabase.from('featured_manga').upsert({
      manga_slug: clean,
      manga_title: title,
      manga_thumb: thumb || '',
      manga_type: type || 'Manga',
      note: note.trim(),
      created_at: new Date().toISOString(),
    });
    if (error) throw error;
    await loadGlobalSiteData();
  };

  const unpinFeaturedManga = async (rawSlug) => {
    if (!supabase || !isStaff) throw new Error('Akses khusus Staff/Admin.');
    const clean = cleanSlug(rawSlug);
    const { error } = await supabase
      .from('featured_manga')
      .delete()
      .eq('manga_slug', clean);
    if (error) throw error;
    setFeaturedManga((prev) =>
      prev.filter((item) => cleanSlug(item.manga_slug) !== clean)
    );
  };

  const recentHistory = Object.values(historyMap).sort(
    (a, b) => new Date(b.updated_at) - new Date(a.updated_at)
  );

  return (
    <LibraryContext.Provider
      value={{
        bookmarks,
        historyMap,
        recentHistory,
        preferences,
        loadingLibrary,
        guestLimit: GUEST_BOOKMARK_LIMIT,
        announcement,
        featuredManga,
        saveBookmark,
        removeBookmark,
        removeHistoryItem,
        updateReadingProgress,
        markChapterCompleted,
        updatePreferences,
        exportLibraryJson,
        importLibraryJson,
        saveAnnouncement,
        pinFeaturedManga,
        unpinFeaturedManga,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  return useContext(LibraryContext);
}
