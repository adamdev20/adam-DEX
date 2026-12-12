import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Loader2, Search, X } from 'lucide-react';
import { searchManga } from '../lib/mangaApi';

export function CommandSearch({ open, onClose, onSelectManga }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const items = await searchManga(query, 12);
        setResults(items);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 px-4 pt-14 backdrop-blur-xs sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-lg border border-zinc-800 bg-[#111113]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-zinc-800 px-3.5 py-3">
          <Search className="h-4 w-4 shrink-0 text-zinc-500" strokeWidth={1.75} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul manga atau manhwa..."
            className="w-full bg-transparent text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none"
          />
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-zinc-500" />
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="max-h-[65dvh] overflow-y-auto divide-y divide-zinc-800/60">
          {!query.trim() && (
            <div className="px-4 py-8 text-center text-xs text-zinc-500">
              Ketik judul manga untuk mencari langsung dari katalog.
            </div>
          )}

          {query.trim() && !loading && results.length === 0 && (
            <div className="px-4 py-8 text-center text-xs text-zinc-500">
              Tidak ditemukan hasil untuk "{query}".
            </div>
          )}

          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectManga(item.id);
                onClose();
              }}
              className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-zinc-900"
            >
              <img
                src={item.coverSmallUrl || item.coverUrl}
                alt={item.title}
                className="h-12 w-9 shrink-0 rounded border border-zinc-800 bg-zinc-900 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-zinc-100">
                  {item.title}
                </p>
                <p className="mt-0.5 truncate font-mono text-[10px] uppercase text-zinc-500">
                  {item.status} {item.year ? `· ${item.year}` : ''}
                </p>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-600" strokeWidth={1.75} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
