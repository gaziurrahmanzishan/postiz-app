'use client';

import useCookie from 'react-use-cookie';
import { cookieName, defaultLng } from '@gitroom/react/translation/i18n.config';
import i18next from 'i18next';
import { FC, useEffect } from 'react';

export const ChangeDir: FC = () => {
  const currentLanguage = i18next.resolvedLanguage || defaultLng;
  const [language] = useCookie(cookieName, currentLanguage || defaultLng);

  useEffect(() => {
    const rtlLanguages = ['he', 'ar'];
    const dir = rtlLanguages.includes(language) ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('dir', dir);
  }, []);

  return null;
};
