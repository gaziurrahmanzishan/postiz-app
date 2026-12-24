// Sends every due post. Called by cron each minute, and by the app for "post now".
const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const telegramApi = Deno.env.get('POSTKORI_TELEGRAM_API') || 'https://api.telegram.org';
const facebookApi = Deno.env.get('POSTKORI_FACEBOOK_API') || 'https://graph.facebook.com/v24.0';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const service = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' };

async function rpc(name: string, args: Record<string, unknown>) {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, { method: 'POST', headers: service, body: JSON.stringify(args) });
  if (!res.ok) throw new Error(`rpc ${name} ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function allowed(req: Request) {
  const secret = req.headers.get('x-postkori-cron');
  if (secret) return rpc('postkori_cron_check', { p_secret: secret });
  const res = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: serviceKey, Authorization: req.headers.get('Authorization') || '' },
  });
  return res.ok && rpc('postkori_member_check', { p_user: (await res.json()).id });
}

type Job = {
  target_id: string;
  platform: 'telegram' | 'facebook';
  external_id: string;
  username: string | null;
  token: string;
  content: string;
  media: string[];
  attempts: number;
};

// The platform answered and said no, so nothing was posted
class Rejected extends Error {
  constructor(message: string, public retryAfter?: number) {
    super(message);
  }
}

async function signedUrls(paths: string[]): Promise<string[]> {
  if (!paths.length) return [];
  const res = await fetch(`${url}/storage/v1/object/sign/postkori-media`, {
    method: 'POST',
    headers: service,
    body: JSON.stringify({ expiresIn: 3600, paths }),
  });
  const list = res.ok ? await res.json() : [];
  if (list.length !== paths.length || list.some((p: { signedURL?: string }) => !p.signedURL)) {
    throw new Rejected('media_missing');
  }
  return list.map((p: { signedURL: string }) => `${url}/storage/v1${p.signedURL}`);
}

async function telegram(token: string, method: string, body: unknown) {
  const res = await fetch(`${telegramApi}/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(40000),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Rejected(
      data.description || `telegram ${res.status}`,
      res.status === 429 ? data.parameters?.retry_after || 60 : undefined
    );
  }
  return data.result;
}

async function toTelegram(job: Job) {
  const images = await signedUrls(job.media);
  const chat_id = job.external_id;
  const sent = !images.length
    ? await telegram(job.token, 'sendMessage', { chat_id, text: job.content })
    : images.length === 1
    ? await telegram(job.token, 'sendPhoto', { chat_id, photo: images[0], caption: job.content })
    : (
        await telegram(job.token, 'sendMediaGroup', {
          chat_id,
          media: images.map((media, i) => ({ type: 'photo', media, ...(i ? {} : { caption: job.content }) })),
        })
      )[0];
  return `https://t.me/${job.username || `c/${job.external_id.replace(/^-100/, '')}`}/${sent.message_id}`;
}

async function facebook(token: string, path: string, body: Record<string, unknown>) {
  const res = await fetch(`${facebookApi}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(40000),
  });
  const data = await res.json();
  if (data.error) {
    // 4, 17, 32 and 613 are Facebook's rate limits
    throw new Rejected(data.error.message, [4, 17, 32, 613].includes(data.error.code) ? 300 : undefined);
  }
  return data;
}

async function toFacebook(job: Job) {
  const images = await signedUrls(job.media);
  const attached = await Promise.all(
    images.map(async (image) => ({
      media_fbid: (await facebook(job.token, `${job.external_id}/photos`, { url: image, published: false })).id,
    }))
  );
  const post = await facebook(job.token, `${job.external_id}/feed`, {
    message: job.content,
    ...(attached.length ? { attached_media: attached } : {}),
  });
  return `https://www.facebook.com/${post.id}`;
}

async function publish(job: Job) {
  const finish = (p_status: string, p_url: string | null, p_error: string | null, p_retry_seconds = 0) =>
    rpc('postkori_finish', { p_target: job.target_id, p_status, p_url, p_error, p_retry_seconds });
  let link: string;
  try {
    link = await (job.platform === 'telegram' ? toTelegram(job) : toFacebook(job));
  } catch (err) {
    if (!(err instanceof Rejected)) {
      // Timeout or a cut connection: it may have been posted, a resend could post it twice.
      // Never log err itself, a Telegram address holds the token.
      return finish('failed', null, 'unknown_result');
    }
    return err.retryAfter && job.attempts < 3
      ? finish('pending', null, err.message, err.retryAfter)
      : finish('failed', null, err.message.replaceAll(job.token, '***').slice(0, 500));
  }
  return finish('published', link, null);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!(await allowed(req))) return reply({ error: 'not_allowed' }, 401);
  const started = Date.now();
  let count = 0;
  while (Date.now() - started < 45000) {
    const jobs: Job[] = await rpc('postkori_claim_due', { p_limit: 5 });
    if (!jobs.length) break;
    await Promise.all(jobs.map(publish));
    count += jobs.length;
  }
  return reply({ count });
});
