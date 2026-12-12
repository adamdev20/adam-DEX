import { BookmarkCheck } from 'lucide-react';

export function MangaCard({ manga, onSelect, isBookmarked = false, subtitle = null }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(manga.id)}
      className="group flex flex-col text-left focus:outline-none"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md border border-zinc-800/80 bg-zinc-900">
        {manga.coverUrl ? (
          <img
            src={manga.coverUrl}
            alt={manga.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-zinc-600">
            No Cover
          </div>
        )}

        {isBookmarked && (
          <span className="absolute top-2 right-2 rounded border border-zinc-700/80 bg-zinc-950/90 p-1 text-zinc-200">
            <BookmarkCheck className="h-3 w-3" strokeWidth={1.75} />
          </span>
        )}
      </div>

      <h3 className="mt-2 line-clamp-2 text-xs font-medium leading-snug text-zinc-200 transition-colors group-hover:text-white">
        {manga.title}
      </h3>

      <p className="mt-0.5 line-clamp-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
        {subtitle || manga.status}
      </p>
    </button>
  );
}
