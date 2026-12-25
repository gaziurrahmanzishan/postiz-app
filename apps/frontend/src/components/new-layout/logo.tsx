'use client';

export const Logo = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="48"
      height="48"
      viewBox="0 0 64 64"
      fill="none"
      className="mt-[8px] min-w-[48px] min-h-[48px]"
    >
      <defs>
        <linearGradient
          id="postkori-mark"
          x1="32"
          y1="0"
          x2="32"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#2AA5FF" />
          <stop offset="1" stopColor="#0A5BE8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#postkori-mark)" />
      <path
        d="M33 17H22a7 7 0 0 0-7 7v18a7 7 0 0 0 7 7h18a7 7 0 0 0 7-7V31"
        stroke="white"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M44.2 12.8a4.8 4.8 0 0 1 6.8 6.8L34.8 35.8 25.5 38.5l2.7-9.3L44.2 12.8Z"
        fill="white"
      />
    </svg>
  );
};
