import React from 'react';
import { cleanSlug } from '../lib/mangaApi';

export default function MangaCard({ item, onNavigate, badgeText }) {
  const slug = cleanSlug(item.endpoint || item.manga_slug || item.slug);
  const title = item.title || item.manga_title || 'Untitled';
  const thumb = item.thumb || item.manga_thumb || '';
  const type = (item.type || item.manga_type || 'Manga').toUpperCase();
  const latestChapter = item.chapter || item.newest_chapter || badgeText || '';

  return (
    <a
      href={`#/manga/${encodeURIComponent(slug)}`}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(`#/manga/${encodeURIComponent(slug)}`);
      }}
      className="group flex flex-col border-[1.5px] border-[#111111] bg-white hover:shadow-brutal hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all duration-100"
    >
      {/* 2:3 Cover Container */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#EAE6DF] border-b-[1.5px] border-[#111111]">
        {thumb ? (
          <img
            src={thumb}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-mono text-xs text-[#666666]">
            NO COVER
          </div>
        )}

        <span className="absolute top-0 left-0 bg-[#111111] text-[#F6F6F4] font-mono text-[10px] font-medium px-2 py-0.5 uppercase">
          {type}
        </span>
      </div>

      {/* Metadata */}
      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
        <h3 className="font-sans text-sm font-bold leading-snug line-clamp-2 group-hover:underline underline-offset-2">
          {title}
        </h3>

        {latestChapter && (
          <div className="pt-1.5 border-t border-[#111111]/15 flex items-center justify-between gap-1 font-mono text-[11px] text-[#666666] group-hover:text-[#111111]">
            <span className="truncate">{latestChapter}</span>
            <span>→</span>
          </div>
        )}
      </div>
    </a>
  );
}
