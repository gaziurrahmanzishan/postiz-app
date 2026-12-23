import React from 'react';
import { brandName } from '@gitroom/helpers/utils/brand';

export const LogoTextComponent = () => {
  return (
    <div className="flex items-center gap-[10px]">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="36"
        height="36"
        viewBox="0 0 64 64"
        fill="none"
      >
        <rect width="64" height="64" rx="16" fill="#612BD3" />
        <path d="M52 13 11 29.5l13.5 5.8L52 13Z" fill="white" />
        <path d="M52 13 24.5 35.3V50l8-9.6L43 45 52 13Z" fill="#DCCFFA" />
        <circle cx="50" cy="51" r="5" fill="#FC69FF" />
      </svg>
      <span className="text-[24px] font-[700] leading-none">{brandName}</span>
    </div>
  );
};
