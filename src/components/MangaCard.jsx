import React from 'react';
import { cleanSlug, proxyImageUrl } from '../lib/mangaApi';

export default function MangaCard({ item, onNavigate, badgeText }) {
  const slug = cleanSlug(item.endpoint || item.manga_slug || item.slug);
  const title = item.title || item.manga_title || 'Untitled';
  const thumb = proxyImageUrl(item.thumb || item.manga_thumb || '');
  const type = (item.type || item.manga_type || 'Manga').toUpperCase();
  const meta = item.chapter || item.newest_chapter || badgeText || item.status || '';

  return (
    <a
      href={`/manga/${encodeURIComponent(slug)}`}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(`/manga/${encodeURIComponent(slug)}`);
      }}
      className="group flex flex-col gap-2.5"
    >
      <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-[#111114]">
        {thumb ? (
          <img
            src={thumb}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-mono text-[11px] text-[#6E6E78]">
            NO COVER
          </div>
        )}

        <span className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm text-white/95 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wide">
          {type}
        </span>
      </div>

      <div className="space-y-1 px-0.5">
        <h3 className="font-sans text-[13px] sm:text-sm font-medium text-white/90 group-hover:text-white leading-snug line-clamp-2 transition-colors">
          {title}
        </h3>
        {meta && (
          <div className="font-mono text-[11px] text-[#7E7E8A] truncate">
            {meta}
          </div>
        )}
      </div>
    </a>
  );
}
