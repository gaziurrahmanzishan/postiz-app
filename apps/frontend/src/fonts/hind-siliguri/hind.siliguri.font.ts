import localFont from 'next/font/local';

// Bangla letters, Plus Jakarta Sans has none
export const hindSiliguri = localFont({
  src: [
    {
      path: './hind-siliguri-bengali-500-normal.woff2',
      weight: '500',
      style: 'normal',
    },
    {
      path: './hind-siliguri-bengali-600-normal.woff2',
      weight: '600',
      style: 'normal',
    },
    {
      path: './hind-siliguri-bengali-700-normal.woff2',
      weight: '700',
      style: 'normal',
    },
  ],
  adjustFontFallback: false,
});
