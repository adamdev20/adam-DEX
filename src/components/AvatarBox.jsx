import React from 'react';

export default function AvatarBox({ username = 'R', avatarUrl, sizeClass = 'w-9 h-9 text-xs' }) {
  const initial = (username || 'R').replace(/^@/, '').slice(0, 2).toUpperCase();

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={username}
        className={`${sizeClass} object-cover border-[1.5px] border-[#111111] bg-[#EAE6DF] shrink-0`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} border-[1.5px] border-[#111111] bg-[#FFE600] text-[#111111] font-mono font-bold flex items-center justify-center shrink-0 select-none`}
    >
      {initial}
    </div>
  );
}
