import type { Platform } from './lib';

const lines = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z',
  calendar: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  plus: 'M12 5v14M5 12h14',
  brands: 'M4 9l2-5h12l2 5M5 9v11h14V9M4 9h16M10 20v-6h4v6',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  media: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
  close: 'M6 6l12 12M18 6L6 18',
};
export type IconName = keyof typeof lines;
export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={lines[name]} />
  </svg>
);

const marks: Record<Platform, [string, string]> = {
  facebook: ['#0866ff', 'M13.4 20v-7h2.4l.4-2.9h-2.8V8.300c0-.8.3-1.400 1.500-1.400h1.400V4.300C16 4.200 15.200 4.200 14.300 4.200c-2.200 0-3.700 1.300-3.700 3.700v2.200H8.200V13h2.400v7z'],
  youtube: ['#e60000', 'M9.500 7.500v9l7.500-4.500z'],
  tiktok: ['#111', 'M12.500 4h2.700c.2 1.900 1.400 3.200 3.300 3.400v2.700c-1.200 0-2.300-.4-3.300-1v5.700a4.900 4.900 0 1 1-4.200-4.800v2.800a2.200 2.200 0 1 0 1.500 2z'],
  telegram: ['#1c8adb', 'M4.500 11.600l14.200-5.500c.7-.2 1.200.2 1 1.100l-2.400 11.200c-.2.8-.7 1-1.300.6l-3.700-2.700-1.700 1.700c-.4.400-.6.300-.7-.2l-.9-4-3.900-1.200c-.8-.3-.8-.8-.6-1z'],
};
export const PlatformIcon = ({ platform, size = 28 }: { platform: Platform; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="mark">
    <circle cx="12" cy="12" r="12" fill={marks[platform][0]} />
    <path d={marks[platform][1]} fill="#fff" transform="translate(2.400 2.400) scale(.8)" />
  </svg>
);
