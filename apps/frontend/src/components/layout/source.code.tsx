'use client';

import React, { FC } from 'react';
import { sourceCodeUrl } from '@gitroom/helpers/utils/brand';
import { useT } from '@gitroom/react/translation/get.transation.service.client';

export const SourceCode: FC = () => {
  const t = useT();
  return (
    <div className="text-[12px] text-gray-400">
      {t('built_on_open_source', 'Built on open source (AGPL-3.0)')}
      {' · '}
      <a
        href={sourceCodeUrl}
        target="_blank"
        rel="noreferrer"
        className="underline"
      >
        {t('source_code', 'Source code')}
      </a>
    </div>
  );
};
