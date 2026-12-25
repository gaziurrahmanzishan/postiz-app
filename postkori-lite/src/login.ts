import { Platform } from './lib';

export type LoginPlatform = Extract<Platform, 'youtube' | 'tiktok'>;
type Back = { platform: LoginPlatform; code: string };

// Must be the address saved in the Google and TikTok apps, letter by letter
export const redirectUri = `${location.origin}/`;

// Google and TikTok send the user back with these in the address. They are taken out
// before the database client starts, it would read them as a login of its own.
const query = new URLSearchParams(location.search);
const saved = localStorage.getItem('postkori-login') || '';
let back: Back | null = null;
export let loginRefused = false;
if (query.has('state')) {
  if (saved && query.get('state') === saved && query.get('code')) {
    back = { platform: saved.split('-')[0] as LoginPlatform, code: query.get('code')! };
  } else {
    loginRefused = true;
  }
  localStorage.removeItem('postkori-login');
  history.replaceState(null, '', location.pathname);
}
export const cameFromLogin = !!back || loginRefused;
export const loginPlatform = (saved.split('-')[0] || 'youtube') as LoginPlatform;

// A code works once
export const takeLogin = () => {
  const login = back;
  back = null;
  return login;
};

export const goToLogin = (platform: LoginPlatform, clientId: string) => {
  const state = `${platform}-${crypto.randomUUID()}`;
  localStorage.setItem('postkori-login', state);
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
        })}`;
};
