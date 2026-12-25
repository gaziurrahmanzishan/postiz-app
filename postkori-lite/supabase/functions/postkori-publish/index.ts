// Sends every due post. Called by cron each minute, and by the app for "post now".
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
  platform: 'telegram' | 'facebook' | 'youtube' | 'tiktok';
  external_id: string;
  username: string | null;
  token: string;
  content: string;
  media: string[];
  attempts: number;
  options: { title?: string; privacy?: string; kids?: boolean };
  client_id: string | null;
  client_secret: string | null;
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

const isVideo = (job: Job) => !!job.media[0]?.endsWith('.mp4');

async function videoFile(job: Job) {
  const res = await fetch(`${url}/storage/v1/object/postkori-media/${job.media[0]}`, { headers: service });
  if (!res.ok) throw new Rejected('media_missing');
  return new Blob([await res.arrayBuffer()], { type: 'video/mp4' });
}

async function telegram(token: string, method: string, body: Record<string, unknown> | FormData) {
  const res = await fetch(`${telegramApi}/bot${token}/${method}`, {
    method: 'POST',
    ...(body instanceof FormData
      ? { body, signal: AbortSignal.timeout(90000) }
      : {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(40000),
        }),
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

async function telegramVideo(job: Job) {
  // Sent as a file, Telegram takes no more than 20 MB from an address
  const form = new FormData();
  form.set('chat_id', job.external_id);
  form.set('caption', job.content);
  form.set('supports_streaming', 'true');
  form.set('video', await videoFile(job), 'video.mp4');
  return telegram(job.token, 'sendVideo', form);
}

async function toTelegram(job: Job) {
  const images = isVideo(job) ? [] : await signedUrls(job.media);
  const chat_id = job.external_id;
  const sent = isVideo(job)
    ? await telegramVideo(job)
    : !images.length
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

async function facebook(token: string, path: string, body: Record<string, unknown>, timeout = 40000) {
  const res = await fetch(`${facebookApi}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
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
  if (isVideo(job)) {
    const video = await facebook(
      job.token,
      `${job.external_id}/videos`,
      { file_url: images[0], description: job.content },
      90000
    );
    return `https://www.facebook.com/${job.external_id}/videos/${video.id}`;
  }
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

// Trades the saved refresh token for a short-lived one
async function login(address: string, fields: Record<string, string>) {
  const res = await fetch(address, {
    method: 'POST',
    body: new URLSearchParams({ ...fields, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (data.access_token) return data;
  // Nothing was sent yet, so a platform that is down is safe to ask again
  if (res.status === 429 || res.status >= 500) throw new Rejected('try_again', 120);
  throw new Rejected('reconnect');
}

async function toYoutube(job: Job) {
  const { access_token } = await login(`${googleLogin}/token`, {
    client_id: job.client_id || '',
    client_secret: job.client_secret || '',
    refresh_token: job.token,
  });
  const video = await videoFile(job);
  const start = await fetch(`${googleApi}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${access_token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': 'video/mp4',
      'X-Upload-Content-Length': String(video.size),
    },
    body: JSON.stringify({
      snippet: { title: job.options.title, description: job.content, categoryId: '22' },
      status: { privacyStatus: job.options.privacy || 'public', selfDeclaredMadeForKids: !!job.options.kids },
    }),
    signal: AbortSignal.timeout(20000),
  });
  const refuse = async (res: Response) => {
    const { error } = await res.json().catch(() => ({ error: null }));
    const reason = error?.errors?.[0]?.reason;
    if (['quotaExceeded', 'uploadLimitExceeded', 'rateLimitExceeded'].includes(reason)) {
      throw new Rejected('youtube_limit');
    }
    throw new Rejected(error?.message || `youtube ${res.status}`);
  };
  const address = start.headers.get('Location');
  if (!start.ok || !address) return refuse(start);
  const put = (body: Blob | null, range?: string) =>
    fetch(address, {
      method: 'PUT',
      headers: { 'Content-Type': 'video/mp4', ...(range ? { 'Content-Range': range } : {}) },
      body,
      signal: AbortSignal.timeout(body ? 90000 : 15000),
    });
  // After a cut connection YouTube can still tell whether the whole file arrived
  const res = await put(video).catch(() => put(null, `bytes */${video.size}`));
  if (res.status === 308) throw new Rejected('try_again', 60);
  if (res.status >= 500) throw new Error('unknown');
  if (!res.ok) return refuse(res);
  return `https://www.youtube.com/watch?v=${(await res.json()).id}`;
}

// Goes to the inbox of the TikTok app, where the owner adds the caption and posts it.
// TikTok does not let an app made for its owner's own accounts post by itself.
async function toTiktok(job: Job) {
  const { access_token, refresh_token } = await login(`${tiktokApi}/v2/oauth/token/`, {
    client_key: job.client_id || '',
    client_secret: job.client_secret || '',
    refresh_token: job.token,
  });
  if (refresh_token && refresh_token !== job.token) {
    await rpc('postkori_update_token', { p_target: job.target_id, p_token: refresh_token });
  }
  const call = async (path: string, body: unknown) => {
    const res = await fetch(`${tiktokApi}/v2/post/publish/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', Authorization: `Bearer ${access_token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    const { data, error } = await res.json();
    if (error?.code === 'spam_risk_too_many_pending_share') throw new Rejected('tiktok_pending');
    if (error?.code && error.code !== 'ok') {
      throw new Rejected(error.message || error.code, error.code === 'rate_limit_exceeded' ? 120 : undefined);
    }
    return data;
  };
  const video = await videoFile(job);
  // One piece is allowed up to 64 MB, more than the bucket takes
  const { publish_id, upload_url } = await call('inbox/video/init/', {
    source_info: { source: 'FILE_UPLOAD', video_size: video.size, chunk_size: video.size, total_chunk_count: 1 },
  });
  const sent = await fetch(upload_url, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/mp4', 'Content-Range': `bytes 0-${video.size - 1}/${video.size}` },
    body: video,
    signal: AbortSignal.timeout(60000),
  });
  if (!sent.ok) throw new Rejected(`tiktok ${sent.status}`);
  for (let i = 0; i < 10; i++) {
    await new Promise((done) => setTimeout(done, 3000));
    // The video is there already, a failed question must not send it again
    const { status, fail_reason } = await call('status/fetch/', { publish_id }).catch(() => ({}));
    if (status === 'SEND_TO_USER_INBOX' || status === 'PUBLISH_COMPLETE') return null;
    if (status === 'FAILED') throw new Rejected(fail_reason || 'tiktok');
  }
  throw new Error('unknown');
}

const senders = { telegram: toTelegram, facebook: toFacebook, youtube: toYoutube, tiktok: toTiktok };

async function publish(job: Job) {
  const finish = (p_status: string, p_url: string | null, p_error: string | null, p_retry_seconds = 0) =>
    rpc('postkori_finish', { p_target: job.target_id, p_status, p_url, p_error, p_retry_seconds });
  let link: string | null;
  try {
    link = await senders[job.platform](job);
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

async function tidy() {
  const prefixes: string[] = await rpc('postkori_old_videos', {});
  if (!prefixes.length) return;
  await fetch(`${url}/storage/v1/object/postkori-media`, {
    method: 'DELETE',
    headers: service,
    body: JSON.stringify({ prefixes }),
  });
}

async function run() {
  const started = Date.now();
  let count = 0;
  while (Date.now() - started < 45000) {
    const jobs: Job[] = await rpc('postkori_claim_due', { p_limit: 5 });
    if (!jobs.length) break;
    await Promise.all(jobs.map(publish));
    count += jobs.length;
  }
  // One video per run keeps the function within its memory and time, cron takes the next one
  if (Date.now() - started < 15000) {
    const [job]: Job[] = await rpc('postkori_claim_due', { p_limit: 1, p_uploads: true });
    if (job) {
      await publish(job);
      count++;
    } else {
      await tidy();
    }
  }
  return count;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!(await allowed(req))) return reply({ error: 'not_allowed' }, 401);
  const work = run();
  // Keeps going when the user closes the app meanwhile
  (globalThis as any).EdgeRuntime?.waitUntil(work);
  return reply({ count: await work });
});
