'use client';

import i18next from './i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { UseTranslationOptions } from 'react-i18next/index';

export function useT(ns?: string, options?: UseTranslationOptions<any>) {
  const { language } = useVariables();
  // the server shares one i18next instance between all the requests, it has to
  // render in the language of this one or the browser finds different texts
  const { t } = useTranslation(
    ns,
    typeof window === 'undefined' && language
      ? { ...options, lng: language }
      : options
  );
  return t;
}

export function useTranslationSettings() {
  const [savedI18next, setSavedI18next] = useState(i18next);

  return savedI18next;
}
