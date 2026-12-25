// Checks a token with the platform and saves the channel. The token is never sent back.
const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const telegramApi = Deno.env.get('POSTKORI_TELEGRAM_API') || 'https://api.telegram.org';
const facebookApi = Deno.env.get('POSTKORI_FACEBOOK_API') || 'https://graph.facebook.com/v24.0';
const googleLogin = Deno.env.get('POSTKORI_GOOGLE_LOGIN') || 'https://oauth2.googleapis.com';
const googleApi = Deno.env.get('POSTKORI_GOOGLE_API') || 'https://www.googleapis.com';
const tiktokApi = Deno.env.get('POSTKORI_TIKTOK_API') || 'https://open.tiktokapis.com';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
};
const reply = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } });

async function rpc(name: string, args: Record<string, unknown>) {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || `rpc ${name} ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function connectTelegram(user: string, brand: string | null, token: string, code: string) {
  if (!/^\d+:[\w-]{30,}$/.test(token)) return { error: 'bad_token' };
  if (!/^[a-z0-9]{8,20}$/.test(code)) return { error: 'bad_code' };
  const call = async (method: string, body: unknown = {}) =>
    (
      await fetch(`${telegramApi}/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      })
    ).json();

  const me = await call('getMe');
  if (!me.ok) return { error: 'bad_token' };
  const updates = await call('getUpdates', { allowed_updates: ['message', 'channel_post'] });
  if (!updates.ok) return { error: updates.error_code === 409 ? 'bot_busy' : 'try_again' };
  const post = updates.result
    .map((u: any) => u.channel_post || u.message)
    .find((m: any) => m?.chat?.type !== 'private' && m?.text?.trim() === `/connect ${code}`);
  if (!post) return { error: 'code_not_found', bot: me.result.username };

  const member = await call('getChatMember', { chat_id: post.chat.id, user_id: me.result.id });
  const status = member.result?.status;
  if (post.chat.type === 'channel' && !(status === 'administrator' && member.result.can_post_messages)) {
    return { error: 'bot_cannot_post' };
  }
  await rpc('postkori_add_channel', {
    p_user: user,
    p_platform: 'telegram',
    p_external_id: String(post.chat.id),
    p_name: post.chat.title,
    p_username: post.chat.username || null,
    p_token: token,
    p_brand: brand,
  });
  // Tidy up, it is fine when the bot may not delete
  await call('deleteMessage', { chat_id: post.chat.id, message_id: post.message_id }).catch(() => null);
  return { connected: post.chat.title };
}

async function connectFacebook(user: string, brand: string | null, token: string, pageId?: string) {
  const call = async (path: string) =>
    (
      await fetch(`${facebookApi}/${path}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(20000),
      })
    ).json();
  const save = async (page: { id: string; name: string }, pageToken: string) => {
    await rpc('postkori_add_channel', {
      p_user: user,
      p_platform: 'facebook',
      p_external_id: page.id,
      p_name: page.name,
      p_username: null,
      p_token: pageToken,
      p_brand: brand,
    });
    return { connected: page.name };
  };

  // Only a page has a category, so this tells a page token from a personal one
  const page = await call('me?fields=id,name,category');
  if (page.category) return save(page, token);
  const accounts = await call('me/accounts?fields=id,name,access_token&limit=100');
  if (accounts.error) return { error: 'bad_token' };
  const pages = (accounts.data || []).filter((p: any) => p.access_token);
  if (!pages.length) return { error: 'no_pages' };
  const chosen = pages.find((p: any) => p.id === pageId);
  if (chosen) return save(chosen, chosen.access_token);
  return { pages: pages.map((p: any) => ({ id: p.id, name: p.name })) };
}

async function saveApp(user: string, platform: string, id: string, secret: string) {
  if (!/^[\w.-]{10,200}$/.test(id) || !/^[\w.-]{10,200}$/.test(secret)) return { error: 'bad_app' };
  await rpc('postkori_save_app', { p_user: user, p_platform: platform, p_client_id: id, p_secret: secret });
  return { saved: true };
}

// The user came back from the login page of Google or TikTok with a one-time code
async function connectLogin(
  user: string,
  brand: string | null,
  platform: 'youtube' | 'tiktok',
  code: string,
  redirect_uri: string
) {
  const [app] = await rpc('postkori_get_app', { p_user: user, p_platform: platform });
  if (!app) return { error: 'bad_app' };
  const google = platform === 'youtube';
  const get = async (address: string, init: RequestInit) =>
    (await fetch(address, { ...init, signal: AbortSignal.timeout(20000) })).json();
  const token = await get(google ? `${googleLogin}/token` : `${tiktokApi}/v2/oauth/token/`, {
    method: 'POST',
    body: new URLSearchParams({
      [google ? 'client_id' : 'client_key']: app.client_id,
      client_secret: app.client_secret,
      code,
      redirect_uri,
      grant_type: 'authorization_code',
    }),
  });
  if (token.error === 'invalid_client') return { error: 'bad_app' };
  if (!token.access_token || !token.refresh_token) return { error: 'login_failed' };
  // Both let the user untick a permission
  if (!String(token.scope).includes(google ? 'youtube.upload' : 'video.upload')) return { error: 'permission_missing' };

  const headers = { Authorization: `Bearer ${token.access_token}` };
  let channel: { id: string; name: string; username: string | null };
  if (google) {
    const { items, error } = await get(`${googleApi}/youtube/v3/channels?part=snippet&mine=true`, { headers });
    if (error) return { error: error.errors?.[0]?.reason === 'accessNotConfigured' ? 'youtube_api_off' : 'permission_missing' };
    if (!items?.length) return { error: 'no_youtube_channel' };
    channel = { id: items[0].id, name: items[0].snippet.title, username: items[0].snippet.customUrl || null };
  } else {
    const { data } = await get(`${tiktokApi}/v2/user/info/?fields=open_id,display_name`, { headers });
    if (!data?.user?.open_id) return { error: 'permission_missing' };
    channel = { id: data.user.open_id, name: data.user.display_name, username: null };
  }
  await rpc('postkori_add_channel', {
    p_user: user,
    p_platform: platform,
    p_external_id: channel.id,
    p_name: channel.name,
    p_username: channel.username,
    p_token: token.refresh_token,
    p_brand: brand,
  });
  return { connected: channel.name };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: req.headers.get('Authorization') || '' },
    });
    const user = auth.ok ? (await auth.json()).id : null;
    if (!user || !(await rpc('postkori_member_check', { p_user: user }))) return reply({ error: 'not_allowed' });
    const { platform, token, code, page_id, client_id, client_secret, redirect_uri, brand_id } = await req.json();
    const brand = brand_id || null;
    if (platform === 'youtube' || platform === 'tiktok') {
      return reply(
        client_id
          ? await saveApp(user, platform, String(client_id).trim(), String(client_secret || '').trim())
          : await connectLogin(user, brand, platform, String(code || ''), String(redirect_uri || ''))
      );
    }
    const clean = String(token || '').trim();
    if (!clean) return reply({ error: 'bad_token' });
    return reply(
      platform === 'telegram'
        ? await connectTelegram(user, brand, clean, String(code || ''))
        : await connectFacebook(user, brand, clean, page_id)
    );
  } catch (err) {
    // Not logged on purpose, the error could hold a token
    return reply({ error: err instanceof Error && err.message === 'slot_taken' ? 'slot_taken' : 'try_again' });
  }
});
