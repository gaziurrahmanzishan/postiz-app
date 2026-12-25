import localFont from 'next/font/local';

// Bangla letters, Plus Jakarta Sans has none
export const anekBangla = localFont({
  src: './anek-bangla-bengali-wght-normal.woff2',
  weight: '100 800',
  style: 'normal',
  variable: '--font-bangla',
  adjustFontFallback: false,
});
