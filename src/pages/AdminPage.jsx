import { useEffect, useState } from 'react';
import { Check, Loader2, Plus, Search, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { searchManga } from '../lib/mangaApi';

export function AdminPage({ broadcast, onBroadcastUpdated }) {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState('broadcast');

  // Broadcast form state
  const [active, setActive] = useState(Boolean(broadcast?.broadcast_active));
  const [tag, setTag] = useState(broadcast?.broadcast_tag || 'SYSTEM');
  const [message, setMessage] = useState(broadcast?.broadcast_message || '');
  const [savingBroadcast, setSavingBroadcast] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Featured manga state
  const [featured, setFeatured] = useState([]);
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [pickNote, setPickNote] = useState('');

  // Profiles moderation state
  const [users, setUsers] = useState([]);

  useEffect(() => {
    if (broadcast) {
      setActive(Boolean(broadcast.broadcast_active));
      setTag(broadcast.broadcast_tag || 'SYSTEM');
      setMessage(broadcast.broadcast_message || '');
    }
  }, [broadcast]);

  useEffect(() => {
    if (!isAdmin || !supabase) return;
    supabase
      .from('featured_manga')
      .select('*')
      .order('sort_order', { ascending: true })
      .then(({ data }) => data && setFeatured(data));

    supabase
      .from('profiles')
      .select('id, username, role, chapters_read, pages_read')
      .order('chapters_read', { ascending: false })
      .limit(30)
      .then(({ data }) => data && setUsers(data));
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="rounded-md border border-zinc-800 bg-[#111113] p-8 text-center text-xs text-zinc-400">
        Akses ditolak. Halaman ini khusus untuk role Admin / Super Admin.
      </div>
    );
  }

  const handleSaveBroadcast = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setSavingBroadcast(true);
    setSavedNotice(false);

    const payload = {
      id: 1,
      broadcast_active: active,
      broadcast_tag: tag.trim().toUpperCase() || 'SYSTEM',
      broadcast_message: message.trim(),
      broadcast_updated_at: new Date().toISOString(),
    };

    const { data } = await supabase
      .from('site_settings')
      .upsert(payload)
      .select()
      .single();

    if (data && onBroadcastUpdated) {
      onBroadcastUpdated(data);
    }
    setSavingBroadcast(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleSearchFeatured = async (e) => {
    e.preventDefault();
    if (!searchQ.trim()) return;
    const res = await searchManga(searchQ, 6);
    setSearchResults(res);
  };

  const addFeatured = async (manga) => {
    if (!supabase) return;
    const { data } = await supabase
      .from('featured_manga')
      .upsert(
        {
          manga_id: manga.id,
          title: manga.title,
          cover_url: manga.coverUrl,
          note: pickNote.trim() || 'Pilihan editor adamDEX.',
          sort_order: featured.length,
        },
        { onConflict: 'manga_id' }
      )
      .select()
      .single();

    if (data) {
      setFeatured((prev) => [...prev.filter((f) => f.manga_id !== manga.id), data]);
      setPickNote('');
      setSearchResults([]);
      setSearchQ('');
    }
  };

  const removeFeatured = async (id) => {
    if (!supabase) return;
    await supabase.from('featured_manga').delete().eq('id', id);
    setFeatured((prev) => prev.filter((f) => f.id !== id));
  };

  const resetUserScore = async (userId) => {
    if (!supabase) return;
    await supabase
      .from('profiles')
      .update({ chapters_read: 0, pages_read: 0 })
      .eq('id', userId);
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, chapters_read: 0, pages_read: 0 } : u))
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-zinc-300" strokeWidth={1.75} />
          <h1 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-100">
            Admin Console
          </h1>
        </div>

        <div className="flex gap-1">
          {[
            { id: 'broadcast', label: 'Broadcast' },
            { id: 'featured', label: 'Featured' },
            { id: 'moderation', label: 'Scores' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                tab === t.id
                  ? 'bg-zinc-900 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: GLOBAL BROADCAST */}
      {tab === 'broadcast' && (
        <form
          onSubmit={handleSaveBroadcast}
          className="space-y-4 rounded-md border border-zinc-800 bg-[#111113] p-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-zinc-100">Global Announcement Bar</p>
              <p className="text-[11px] text-zinc-500">
                Tampil di bagian paling atas seluruh halaman secara real-time.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActive((p) => !p)}
              className={`rounded-md border px-3 py-1 font-mono text-[10px] uppercase ${
                active
                  ? 'border-zinc-500 bg-zinc-100 font-semibold text-zinc-950'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              }`}
            >
              {active ? 'Active' : 'Off'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Tag
              </label>
              <input
                type="text"
                maxLength={14}
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="SYSTEM"
                className="mt-1 h-9 w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 font-mono text-xs uppercase text-zinc-100 focus:border-zinc-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Pesan Pengumuman
              </label>
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Maintenance server selesai, semua chapter kembali normal."
                className="mt-1 h-9 w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:border-zinc-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Live Editorial Preview */}
          <div className="space-y-1.5">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Live Preview
            </span>
            <div className="flex items-center gap-2.5 rounded border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-100" />
              <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                {tag || 'SYSTEM'}
              </span>
              <span className="truncate text-zinc-200">
                {message || 'Isi pengumuman akan muncul di sini...'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs text-zinc-300">
                <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Tersimpan</span>
              </span>
            )}
            <button
              type="submit"
              disabled={savingBroadcast}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-100 px-4 text-xs font-medium text-zinc-950 hover:bg-white"
            >
              {savingBroadcast && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Simpan Broadcast</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: FEATURED MANGA */}
      {tab === 'featured' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSearchFeatured}
            className="space-y-3 rounded-md border border-zinc-800 bg-[#111113] p-4"
          >
            <p className="text-xs font-medium text-zinc-100">Tambah Pilihan Editor</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Cari judul manga..."
                className="h-9 flex-1 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:outline-none"
              />
              <input
                type="text"
                value={pickNote}
                onChange={(e) => setPickNote(e.target.value)}
                placeholder="Catatan singkat editor..."
                className="h-9 flex-1 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-zinc-100 px-3.5 text-xs font-medium text-zinc-950"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Cari</span>
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="divide-y divide-zinc-800 rounded border border-zinc-800 bg-zinc-950">
                {searchResults.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <span className="truncate text-xs text-zinc-200">{m.title}</span>
                    <button
                      type="button"
                      onClick={() => addFeatured(m)}
                      className="inline-flex shrink-0 items-center gap-1 rounded bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-100 hover:bg-zinc-700"
                    >
                      <Plus className="h-3 w-3" strokeWidth={1.75} />
                      <span>Tambah</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          <div className="divide-y divide-zinc-800 rounded-md border border-zinc-800 bg-[#111113]">
            {featured.length === 0 ? (
              <p className="p-6 text-center text-xs text-zinc-500">
                Belum ada manga pilihan editor.
              </p>
            ) : (
              featured.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-3 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-zinc-100">
                      {f.title}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500">{f.note}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFeatured(f.id)}
                    className="rounded p-1.5 text-zinc-500 hover:bg-zinc-900 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SCORE MODERATION */}
      {tab === 'moderation' && (
        <div className="divide-y divide-zinc-800 rounded-md border border-zinc-800 bg-[#111113]">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
            >
              <div>
                <span className="font-medium text-zinc-100">@{u.username}</span>
                <span className="ml-2 font-mono text-[11px] text-zinc-500">
                  {u.chapters_read} ch · {u.pages_read} hal
                </span>
              </div>
              <button
                type="button"
                onClick={() => resetUserScore(u.id)}
                className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-mono text-[10px] uppercase text-zinc-400 hover:border-zinc-700 hover:text-zinc-100"
              >
                Reset
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
