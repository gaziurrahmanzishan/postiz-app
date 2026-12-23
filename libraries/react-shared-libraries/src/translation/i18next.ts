import i18next from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next/initReactI18next';
import { defaultLng, fallbackLng, languages, defaultNS } from './i18n.config';
import { brandName, sourceCodeUrl } from '@gitroom/helpers/utils/brand';
const runsOnServerSide = typeof window === 'undefined';

// The texts come from Postiz and keep its name in the locale files (so updates
// merge cleanly), it is replaced when they are shown. These are about the
// original Postiz products
const originalNameKeys = ['connector_self_hosted_description'];
const brandProcessor = {
  type: 'postProcessor' as const,
  name: 'brand',
  process: (value: string, key: string | string[]) =>
    typeof value !== 'string' ||
    [key].flat().some((k) => originalNameKeys.includes(k))
      ? value
      : value
          .replace(
            /https:\/\/github\.com\/gitroomhq\/postiz-app/g,
            sourceCodeUrl
          )
          .replace(/(?:Postiz|পোস্টিজ)(?! (?:CLI|skill))/g, brandName),
};

i18next
  .use(brandProcessor)
  .use(initReactI18next)
  .use(LanguageDetector)
  .use(
    resourcesToBackend((language: any, namespace: any) => {
      return import(`./locales/${language}/${namespace}.json`);
    })
  )
  .init({
    supportedLngs: languages,
    // called without a code when no language was detected
    fallbackLng: (code?: string) => (code ? [fallbackLng] : [defaultLng]),
    postProcess: ['brand'],
    lng: undefined,
    fallbackNS: defaultNS,
    defaultNS,
    detection: {
      order: ['cookie', 'header'],
    },
    preload: runsOnServerSide ? languages : [],
  });

export default i18next;
