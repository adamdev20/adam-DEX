import React from 'react';

export default function AdminBadge({ compact = false }) {
  return (
    <span
      title="Administrator adamDEX"
      className={`inline-flex items-center font-mono font-bold tracking-wider uppercase rounded bg-white text-[#0A0A0B] shrink-0 select-none ${
        compact ? 'text-[9px] px-1 py-0.2' : 'text-[10px] px-1.5 py-0.5'
      }`}
    >
      ADMIN
    </span>
  );
}
