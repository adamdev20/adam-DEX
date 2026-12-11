import React from 'react';

export default function RoleBadge({ role, compact = false }) {
  if (role === 'super_admin') {
    return (
      <span
        title="Super Administrator adamDEX"
        className={`inline-flex items-center font-mono font-bold tracking-wider uppercase rounded bg-white text-[#09090B] shrink-0 select-none ${
          compact ? 'text-[9px] px-1.5 py-[1px]' : 'text-[10px] px-2 py-0.5'
        }`}
      >
        SUPER ADMIN
      </span>
    );
  }

  if (role === 'admin') {
    return (
      <span
        title="Administrator adamDEX"
        className={`inline-flex items-center font-mono font-semibold tracking-wider uppercase rounded bg-white/15 text-white shrink-0 select-none ${
          compact ? 'text-[9px] px-1.5 py-[1px]' : 'text-[10px] px-2 py-0.5'
        }`}
      >
        ADMIN
      </span>
    );
  }

  return null;
}
