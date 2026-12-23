import { getT } from '@gitroom/react/translation/get.translation.service.backend';

export const dynamic = 'force-dynamic';
import { ReactNode } from 'react';
import loadDynamic from 'next/dynamic';
import { LanguageToggle } from '@gitroom/frontend/components/auth/language.toggle';
import { SourceCode } from '@gitroom/frontend/components/layout/source.code';
import { AttributionComponent } from '@gitroom/frontend/components/auth/attribution.component';
import { LogoTextComponent } from '@gitroom/frontend/components/ui/logo-text.component';
import { MantineWrapper } from '@gitroom/react/helpers/mantine.wrapper';
import { Toaster } from '@gitroom/react/toaster/toaster';
const ReturnUrlComponent = loadDynamic(() => import('./return.url.component'));
export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const t = await getT();

  return (
    <MantineWrapper>
      <Toaster />
      <div className="bg-[#0E0E0E] flex flex-1 p-[12px] gap-[12px] min-h-screen w-screen text-white">
        {/*<style>{`html, body {overflow-x: hidden;}`}</style>*/}
        <ReturnUrlComponent />
        <AttributionComponent />
        <div className="flex flex-col py-[40px] px-[20px] flex-1 lg:w-[600px] lg:flex-none rounded-[12px] text-white p-[12px] bg-[#1A1919]">
          <div className="w-full max-w-[440px] mx-auto justify-center gap-[20px] h-full flex flex-col text-white">
            <div className="flex items-center justify-between">
              <LogoTextComponent />
              <LanguageToggle />
            </div>
            <div className="flex">{children}</div>
            <SourceCode />
          </div>
        </div>
        <div className="text-[36px] flex-1 justify-center p-[40px] hidden lg:flex flex-col items-center">
          <div className="text-center max-w-[640px] leading-[140%]">
            {t(
              'auth_tagline',
              'Write once, post to all your social media from one place'
            )}
          </div>
        </div>
      </div>
    </MantineWrapper>
  );
}
