import React, { FC } from 'react';
import { headers } from 'next/headers';
import { supportEmail } from '@gitroom/helpers/utils/brand';
import { headerName } from '@gitroom/react/translation/i18n.config';
import { LogoTextComponent } from '@gitroom/frontend/components/ui/logo-text.component';
import { LanguageToggle } from '@gitroom/frontend/components/auth/language.toggle';
import { SourceCode } from '@gitroom/frontend/components/layout/source.code';

export interface LegalText {
  title: string;
  updated: string;
  contact: string;
  sections: { title: string; items: string[] }[];
}

// Bangla for Bangla readers, English for every other language
export const LegalPage: FC<{ bn: LegalText; en: LegalText }> = async ({
  bn,
  en,
}) => {
  const text = (await headers()).get(headerName) === 'bn' ? bn : en;
  const link = /(https:\/\/[^\s)]+[^\s).,।])/;

  return (
    <div className="min-h-screen w-full bg-[#0E0E0E] text-white p-[20px]">
      <div className="mx-auto w-full max-w-[800px] bg-[#1A1919] rounded-[12px] p-[40px] mobile:p-[20px] flex flex-col gap-[28px]">
        <div className="flex items-center justify-between">
          <a href="/">
            <LogoTextComponent />
          </a>
          <LanguageToggle />
        </div>
        <div>
          <h1 className="text-[32px] font-[700]">{text.title}</h1>
          <div className="text-[14px] text-gray-400">{text.updated}</div>
        </div>
        {text.sections.map((section, index) => (
          <section key={section.title} className="flex flex-col gap-[8px]">
            <h2 className="text-[20px] font-[600]">
              {(index + 1).toLocaleString(text === bn ? 'bn-BD' : 'en-US')}.{' '}
              {section.title}
            </h2>
            {section.items.map((item) => (
              <p
                key={item}
                className="text-[15px] leading-[170%] text-gray-300"
              >
                {item.split(link).map((part, i) =>
                  link.test(part) ? (
                    <a
                      key={i}
                      href={part}
                      target="_blank"
                      rel="noreferrer"
                      className="underline break-all"
                    >
                      {part}
                    </a>
                  ) : (
                    part
                  )
                )}
              </p>
            ))}
          </section>
        ))}
        {!!supportEmail && (
          <p className="text-[15px] text-gray-300">
            {text.contact}{' '}
            <a href={`mailto:${supportEmail}`} className="underline">
              {supportEmail}
            </a>
          </p>
        )}
        <SourceCode />
      </div>
    </div>
  );
};
