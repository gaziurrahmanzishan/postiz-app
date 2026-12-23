'use client';

import React, { FC, useCallback } from 'react';
import clsx from 'clsx';
import useCookie from 'react-use-cookie';
import { useRouter } from 'next/navigation';
import { cookieName } from '@gitroom/react/translation/i18n.config';
import { useTranslationSettings } from '@gitroom/react/translation/get.transation.service.client';
import { useVariables } from '@gitroom/react/helpers/variable.context';

const options = [
  { code: 'bn', name: 'বাংলা' },
  { code: 'en', name: 'English' },
];

// The pages before signing in have no top bar with the full language list
export const LanguageToggle: FC = () => {
  const { language } = useVariables();
  const [current, setCookie] = useCookie(cookieName, language);
  const settings = useTranslationSettings();
  const router = useRouter();

  const change = useCallback(
    (code: string) => () => {
      setCookie(code);
      settings.changeLanguage(code);
      router.refresh();
    },
    [setCookie, settings, router]
  );

  return (
    <div className="flex rounded-[8px] overflow-hidden border border-[#2A2929] text-[14px]">
      {options.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          onClick={change(code)}
          className={clsx(
            'px-[12px] py-[6px]',
            current === code ? 'bg-[#0866FF] text-white' : 'text-gray-400'
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
};
