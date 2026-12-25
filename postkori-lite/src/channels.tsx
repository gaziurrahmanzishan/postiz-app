import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Avatar } from './avatar';
import { Channel, db, explainOr, Platform, platformName, rpc } from './lib';
import { cameFromLogin, goToLogin, LoginPlatform, loginPlatform, loginRefused, redirectUri, takeLogin } from './login';

type Page = { id: string; name: string };
const newCode = () => {
  const code = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  localStorage.setItem('postkori-code', code);
  return code;
};
// A phone may reload the page while the user is in Telegram, the code has to survive it
const currentCode = () => localStorage.getItem('postkori-code') || newCode();

export const Channels = ({ channels, reload }: { channels: Channel[]; reload: () => void }) => {
  const [error, setError] = useState('');
  const remove = async (c: Channel) => {
    if (!confirm(`"${c.name}" সরাবেন? এই চ্যানেলের অপেক্ষায় থাকা পোস্টগুলোও বাতিল হবে।`)) return;
    setError((await rpc('postkori_delete_channel', { p_id: c.id })) || '');
    reload();
  };
  return (
    <div className="split even">
      <section className="card">
        <h1>আপনার চ্যানেল</h1>
        {!channels.length && <p>এখনো কোনো চ্যানেল যোগ করা হয়নি।</p>}
        <ul className="targets">
          {channels.map((c) => (
            <li key={c.id} className="row between">
              <span className="who">
                <Avatar channel={c} size={36} />
                <span>{c.name} <small>{platformName[c.platform]}</small></span>
              </span>
              <button className="danger" onClick={() => remove(c)}>সরান</button>
            </li>
          ))}
        </ul>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
      <Connect channels={channels} reload={reload} />
    </div>
  );
};

const Connect = ({ channels, reload }: { channels: Channel[]; reload: () => void }) => {
  const [platform, setPlatform] = useState<Platform>(cameFromLogin ? loginPlatform : 'telegram');
  const [token, setToken] = useState('');
  const [code, setCode] = useState(currentCode);
  const [pages, setPages] = useState<Page[]>([]);
  const [error, setError] = useState('');
  const [added, setAdded] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (page_id?: string) => {
    setBusy(true);
    setError('');
    setAdded('');
    const { data, error } = await db.functions.invoke('postkori-connect', {
      body: { platform, token, code, page_id },
    });
    setBusy(false);
    if (error || data.error) return setError(explainOr(data?.error));
    if (data.pages) return setPages(data.pages);
    setAdded(data.connected);
    // With several Facebook pages the token stays until the last one is picked
    if (page_id && pages.length > 1) {
      setPages((l) => l.filter((p) => p.id !== page_id));
    } else {
      setPages([]);
      setToken('');
    }
    setCode(newCode());
    reload();
  };
  const pick = (next: Platform) => {
    setPlatform(next);
    setToken('');
    setPages([]);
    setError('');
    setAdded('');
  };

  const choice = (
    <>
      <h2>চ্যানেল যোগ করুন</h2>
      <div className="chips">
        {(['telegram', 'facebook', 'youtube', 'tiktok'] as const).map((p) => (
          <button type="button" key={p} aria-pressed={platform === p} onClick={() => pick(p)}>{platformName[p]}</button>
        ))}
      </div>
    </>
  );
  if (platform === 'youtube' || platform === 'tiktok') {
    return (
      <section className="card">
        {choice}
        <LoginConnect key={platform} platform={platform} reload={reload} />
      </section>
    );
  }
  return (
    <form
      className="card"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        send();
      }}
    >
      {choice}
      {platform === 'telegram' ? (
        <ol>
          <li>Telegram চ্যানেলের সেটিংসে গিয়ে আপনার বটকে অ্যাডমিন করুন। "Post Messages" চালু রাখুন।</li>
          <li>
            চ্যানেলে এই লেখাটা হুবহু পোস্ট করুন:
            <div className="row code">
              <code>/connect {code}</code>
              <button type="button" onClick={() => navigator.clipboard.writeText(`/connect ${code}`)}>কপি</button>
            </div>
          </li>
          <li>@BotFather থেকে পাওয়া বটের টোকেন নিচে দিয়ে "যোগ করুন" চাপুন।</li>
        </ol>
      ) : (
        <p>
          Meta ডেভেলপার অ্যাপ থেকে পাওয়া পেজের access token দিন। অ্যাপটা Live মোডে থাকতে হবে, আর টোকেনে
          <code> pages_manage_posts</code>, <code>pages_read_engagement</code> ও <code>pages_show_list</code> অনুমতি থাকতে হবে।
          দীর্ঘমেয়াদি (long-lived) টোকেন দিন, নাহলে কিছুক্ষণ পরে পোস্ট যাওয়া বন্ধ হবে।
        </p>
      )}
      <label>
        টোকেন
        <input type="password" autoComplete="off" required value={token} onChange={(e) => setToken(e.target.value)} />
      </label>
      {pages.length > 0 && (
        <div className="stack">
          <strong>কোন পেজ যোগ করবেন?</strong>
          {pages.map((p) => (
            <button type="button" key={p.id} className="who" disabled={busy} onClick={() => send(p.id)}>
              <Avatar channel={{ platform: 'facebook', name: p.name, external_id: p.id }} />
              <span>
                {p.name} {channels.some((c) => c.external_id === p.id) && <small>আগে যোগ করা, চাপলে টোকেন নতুন হবে</small>}
              </span>
            </button>
          ))}
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {added && <p className="success" role="status">"{added}" যোগ হয়েছে।</p>}
      {!pages.length && <button className="primary" disabled={busy}>{busy ? 'দেখছি…' : 'যোগ করুন'}</button>}
    </form>
  );
};

const guide: Record<LoginPlatform, { id: string; button: string; steps: string[] }> = {
  youtube: {
    id: 'Client ID',
    button: 'Google দিয়ে যুক্ত করুন',
    steps: [
      'console.cloud.google.com-এ একটা প্রজেক্ট খুলে "YouTube Data API v3" চালু করুন।',
      'Google Auth Platform-এ অ্যাপের নাম দিন, Audience-এ "External" বেছে "Publish app" চাপুন।',
      'Clients-এ "Web application" ধরনের একটা client বানান, আর নিচের ঠিকানাটা "Authorized redirect URIs"-এ দিন।',
    ],
  },
  tiktok: {
    id: 'Client key',
    button: 'TikTok দিয়ে যুক্ত করুন',
    steps: [
      'developers.tiktok.com-এ একটা অ্যাপ খুলে তার ভেতরে একটা Sandbox বানান।',
      'Sandbox-এ "Login Kit" আর "Content Posting API" যোগ করুন, scope-এ "video.upload" রাখুন, আর নিচের ঠিকানাটা "Redirect URI"-তে দিন।',
      'Sandbox settings-এর "Target users"-এ আপনার TikTok অ্যাকাউন্টটা যোগ করুন।',
    ],
  },
};

const LoginConnect = ({ platform, reload }: { platform: LoginPlatform; reload: () => void }) => {
  const { id, button, steps } = guide[platform];
  // undefined until it is known whether the app details are saved
  const [clientId, setClientId] = useState<string | null | undefined>(undefined);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState(loginRefused && platform === loginPlatform ? explainOr('login_failed') : '');
  const [added, setAdded] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await db.from('postkori_apps').select('client_id').eq('platform', platform);
    if (error) return setError(explainOr('try_again'));
    setClientId(data[0]?.client_id || null);
  }, [platform]);
  const call = useCallback(
    async (body: Record<string, string>) => {
      setBusy(true);
      setError('');
      const { data, error } = await db.functions.invoke('postkori-connect', { body: { platform, ...body } });
      setBusy(false);
      if (!error && !data.error) return data;
      setError(explainOr(data?.error));
      return null;
    },
    [platform]
  );
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const login = takeLogin();
    if (!login) return;
    call({ code: login.code, redirect_uri: redirectUri }).then((data) => {
      if (!data) return;
      setAdded(data.connected);
      reload();
    });
  }, [call, reload]);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const saved = await call({
      client_id: String(form.get('client_id')),
      client_secret: String(form.get('client_secret')),
    });
    if (!saved) return;
    setChanging(false);
    load();
  };

  return (
    <>
      {platform === 'tiktok' && (
        <p>
          TikTok নিজের টিমের জন্য বানানো অ্যাপকে সরাসরি পোস্ট করতে দেয় না। তাই ভিডিও আপনার TikTok অ্যাপে ড্রাফট হয়ে যাবে,
          সেখান থেকে আপনি পোস্ট করবেন।
        </p>
      )}
      {(clientId === null || changing) && (
        <form className="stack" onSubmit={save}>
          <ol>
            {steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <div className="row code">
            <code>{redirectUri}</code>
            <button type="button" onClick={() => navigator.clipboard.writeText(redirectUri)}>কপি</button>
          </div>
          <label>
            {id}
            <input name="client_id" autoComplete="off" required />
          </label>
          <label>
            Client secret
            <input name="client_secret" type="password" autoComplete="off" required />
          </label>
          <button className="primary" disabled={busy}>{busy ? 'রাখছি…' : 'সেভ করুন'}</button>
        </form>
      )}
      {clientId && !changing && (
        <div className="row">
          <button className="primary" disabled={busy} onClick={() => goToLogin(platform, clientId)}>
            {busy ? 'যুক্ত করছি…' : button}
          </button>
          <button className="quiet" disabled={busy} onClick={() => setChanging(true)}>অ্যাপের তথ্য বদলান</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {added && <p className="success" role="status">"{added}" যোগ হয়েছে।</p>}
    </>
  );
};
