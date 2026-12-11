import React from 'react';

export default function AvatarBox({ username = 'D', avatarUrl, sizeClass = 'w-9 h-9 text-xs' }) {
  const initial = (username || 'D').replace(/^@/, '').slice(0, 2).toUpperCase();

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={username}
        className={`${sizeClass} rounded-full object-cover border border-white/20 bg-[#1A1A1F] shrink-0`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} rounded-full border border-white/20 bg-white text-[#0A0A0B] font-mono font-semibold flex items-center justify-center shrink-0 select-none`}
    >
      {initial}
    </div>
  );
}
