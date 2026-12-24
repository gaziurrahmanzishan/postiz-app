// Checks a token with the platform and saves the channel. The token is never sent back.
const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const telegramApi = Deno.env.get('POSTKORI_TELEGRAM_API') || 'https://api.telegram.org';
const facebookApi = Deno.env.get('POSTKORI_FACEBOOK_API') || 'https://graph.facebook.com/v24.0';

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
  if (!res.ok) throw new Error(`rpc ${name} ${res.status}`);
  return res.json();
}

async function connectTelegram(user: string, token: string, code: string) {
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
  });
  // Tidy up, it is fine when the bot may not delete
  await call('deleteMessage', { chat_id: post.chat.id, message_id: post.message_id }).catch(() => null);
  return { connected: post.chat.title };
}

async function connectFacebook(user: string, token: string, pageId?: string) {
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: req.headers.get('Authorization') || '' },
    });
    const user = auth.ok ? (await auth.json()).id : null;
    if (!user || !(await rpc('postkori_member_check', { p_user: user }))) return reply({ error: 'not_allowed' });
    const { platform, token, code, page_id } = await req.json();
    const clean = String(token || '').trim();
    if (!clean) return reply({ error: 'bad_token' });
    return reply(
      platform === 'telegram'
        ? await connectTelegram(user, clean, String(code || ''))
        : await connectFacebook(user, clean, page_id)
    );
  } catch {
    // Not logged on purpose, a Telegram address holds the token
    return reply({ error: 'try_again' });
  }
});
