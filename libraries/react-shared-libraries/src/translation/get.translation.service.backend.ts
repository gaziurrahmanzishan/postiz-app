import { headers } from 'next/headers';
import i18next from './i18next';
import { defaultLng, headerName } from './i18n.config';
export async function getT(ns?: string, options?: any) {
  if (ns && !i18next.hasLoadedNamespace(ns)) {
    await i18next.loadNamespaces(ns);
  }
  // the i18next instance is shared by all the requests of the server, the
  // language of this one is set by proxy.ts
  return i18next.getFixedT(
    (await headers()).get(headerName) || defaultLng,
    Array.isArray(ns) ? ns[0] : ns,
    options?.keyPrefix
  );
}
