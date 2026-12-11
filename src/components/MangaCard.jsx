import React from 'react';
import { cleanSlug, proxyImageUrl } from '../lib/mangaApi';

export default function MangaCard({ item, onNavigate, badgeText }) {
  const slug = cleanSlug(item.endpoint || item.manga_slug || item.slug);
  const title = item.title || item.manga_title || 'Untitled';
  const thumb = proxyImageUrl(item.thumb || item.manga_thumb || '');
  const type = (item.type || item.manga_type || 'Manga').toUpperCase();
  const latestChapter = item.chapter || item.newest_chapter || badgeText || '';

  return (
    <a
      href={`#/manga/${encodeURIComponent(slug)}`}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(`#/manga/${encodeURIComponent(slug)}`);
      }}
      className="group flex flex-col rounded-lg border border-white/[0.08] bg-[#121216] hover:border-white/25 hover:bg-[#16161B] overflow-hidden transition-all duration-150"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#19191F]">
        {thumb ? (
          <img
            src={thumb}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-mono text-xs text-[#6E6E78]">
            NO COVER
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />

        <span className="absolute top-2 left-2 bg-black/75 backdrop-blur-sm text-white/90 border border-white/15 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide">
          {type}
        </span>
      </div>

      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-2">
        <h3 className="font-sans text-[13px] sm:text-sm font-semibold text-white/95 leading-snug line-clamp-2 min-h-[2.3rem] group-hover:text-white">
          {title}
        </h3>

        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-1 font-mono text-[11px] text-[#8E8E98] group-hover:text-white/90">
          <span className="truncate">{latestChapter || 'Baca sekarang'}</span>
          <span className="shrink-0 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
            →
          </span>
        </div>
      </div>
    </a>
  );
}
