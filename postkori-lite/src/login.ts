import type { Platform } from './lib';

export type LoginPlatform = Extract<Platform, 'youtube' | 'tiktok'>;
type Started = { state: string; platform: LoginPlatform; brand: string };

// Must be the address saved in the Google and TikTok apps, letter by letter
export const redirectUri = `${location.origin}/`;

// Google and TikTok send the user back with these in the address. They are taken out
// before the database client starts, it would read them as a login of its own.
const query = new URLSearchParams(location.search);
let code: string | null = null;
export let cameBack: (Started & { refused: boolean }) | null = null;
if (query.has('state')) {
  const started: Started | null = JSON.parse(localStorage.getItem('postkori-login') || 'null');
  if (started) {
    code = query.get('state') === started.state ? query.get('code') : null;
    cameBack = { ...started, refused: !code };
  }
  localStorage.removeItem('postkori-login');
  history.replaceState(null, '', location.pathname);
}

export const forgetLogin = () => {
  cameBack = null;
};

// A code works once
export const takeCode = () => {
  const once = code;
  code = null;
  return once;
};

export const goToLogin = (platform: LoginPlatform, clientId: string, brand: string) => {
  const state = crypto.randomUUID();
  localStorage.setItem('postkori-login', JSON.stringify({ state, platform, brand }));
  const common = { redirect_uri: redirectUri, response_type: 'code', state };
  location.href =
    platform === 'youtube'
      ? `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
          ...common,
          client_id: clientId,
          scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
          // Without these two Google gives no lasting token
          access_type: 'offline',
          prompt: 'consent select_account',
        })}`
      : `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({
          ...common,
          client_key: clientId,
          scope: 'user.info.basic,video.upload',
          // Always ask, each brand has an account of its own
          disable_auto_auth: '1',
        })}`;
};
