import { useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

export function BroadcastBanner({ broadcast }) {
  const [expanded, setExpanded] = useState(false);

  if (!broadcast?.broadcast_active || !broadcast?.broadcast_message?.trim()) {
    return null;
  }

  const fingerprint = `${broadcast.broadcast_tag}_${broadcast.broadcast_message.slice(0, 24)}`;
  const storageKey = `adamdex_notice_${fingerprint}`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const handleDismiss = (e) => {
    e.stopPropagation();
    try {
      sessionStorage.setItem(storageKey, '1');
    } catch {}
    setDismissed(true);
  };

  return (
    <div className="border-b border-zinc-800/90 bg-zinc-950 text-zinc-300">
      <div className="mx-auto flex max-w-6xl items-start justify-between gap-3 px-4 py-2 text-xs sm:items-center">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex min-w-0 flex-1 items-start gap-2.5 text-left sm:items-center"
        >
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-100 sm:mt-0" />
          <span className="shrink-0 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            {broadcast.broadcast_tag || 'SYSTEM'}
          </span>
          <span
            className={
              expanded
                ? 'leading-relaxed text-zinc-200'
                : 'truncate text-zinc-200'
            }
          >
            {broadcast.broadcast_message}
          </span>
          <span className="shrink-0 text-zinc-500 sm:hidden">
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup pengumuman"
          className="shrink-0 rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-900 hover:text-zinc-200"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
