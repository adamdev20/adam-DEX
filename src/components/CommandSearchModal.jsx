import React, { useEffect, useRef, useState } from 'react';
import { useDebounce } from '../hooks/useDebounce';
import { cleanSlug, proxyImageUrl, searchManga } from '../lib/mangaApi';

export default function CommandSearchModal({ open, onClose, onNavigate, lang }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const debouncedQuery = useDebounce(query, 320);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    if (!debouncedQuery.trim()) {
      setResults([]);
      return;
    }

    let active = true;
    setLoading(true);
    searchManga(debouncedQuery, lang)
      .then((res) => {
        if (!active) return;
        setResults(Array.isArray(res?.manga_list) ? res.manga_list : []);
      })
      .catch(() => {
        if (active) setResults([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, lang, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center pt-14 sm:pt-24 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#111114] rounded-2xl shadow-2xl overflow-hidden border border-white/[0.08]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.06]">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="w-4 h-4 text-[#7E7E8A] shrink-0"
          >
            <path
              d="M9 15.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM14 14l3.5 3.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik judul manga, manhwa, atau manhua..."
            className="w-full bg-transparent font-sans text-sm text-white placeholder:text-[#6E6E78] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-[10px] text-[#8E8E98] hover:text-white bg-white/[0.06] px-2 py-1 rounded"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto">
          {!query.trim() ? (
            <div className="p-8 text-center font-sans text-xs text-[#6E6E78]">
              Mulai mengetik untuk mencari katalog MangaDex secara instan.
            </div>
          ) : loading ? (
            <div className="p-8 text-center font-sans text-xs text-[#8E8E98]">
              Mencari "{query}"...
            </div>
          ) : results.length === 0 ? (
            <div className="p-8 text-center font-sans text-xs text-[#8E8E98]">
              Tidak ditemukan judul yang cocok untuk "{query}".
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {results.map((item) => {
                const slug = cleanSlug(item.endpoint);
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate(`/manga/${encodeURIComponent(slug)}`);
                    }}
                    className="w-full text-left px-4 py-3 flex items-center gap-3.5 hover:bg-white/[0.05] transition-colors"
                  >
                    <div className="w-10 h-14 rounded bg-[#18181D] overflow-hidden shrink-0">
                      {item.thumb && (
                        <img
                          src={proxyImageUrl(item.thumb)}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-sans text-sm font-medium text-white truncate">
                        {item.title}
                      </div>
                      <div className="font-mono text-[11px] text-[#8E8E98] mt-0.5">
                        {item.type} · {item.chapter || item.status}
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#6E6E78]">→</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
