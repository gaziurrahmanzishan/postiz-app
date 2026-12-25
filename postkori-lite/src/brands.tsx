import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Avatar, BrandAvatar } from './avatar';
import { Icon, PlatformIcon } from './icons';
import { Brand, Channel, db, explainOr, Platform, platformName, platforms, rpc } from './lib';
import { cameBack, forgetLogin, goToLogin, LoginPlatform, redirectUri, takeCode } from './login';
import { AppForm, useClientId } from './settings';

type Page = { id: string; name: string };
type Connected = (name: string) => void;
const newCode = () => {
  const code = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  localStorage.setItem('postkori-code', code);
  return code;
};
// A phone may reload the page while the user is in Telegram, the code has to survive it
const currentCode = () => localStorage.getItem('postkori-code') || newCode();

const connect = async (body: Record<string, unknown>) => {
  const { data, error } = await db.functions.invoke('postkori-connect', { body });
  return error || data.error ? { problem: explainOr(data?.error) } : data;
};

export const Brands = ({
  brands,
  channels,
  openId,
  open,
  write,
  reload,
}: {
  brands: Brand[];
  channels: Channel[];
  openId: string;
  open: (id: string) => void;
  write: (id: string) => void;
  reload: () => Promise<void>;
}) => {
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState('');
  const brand = brands.find((b) => b.id === openId);
  if (brand) {
    return <BrandPage key={brand.id} brand={brand} channels={channels} back={() => open('')} write={() => write(brand.id)} reload={reload} />;
  }
  return (
    <div className="stack narrow">
      <div className="row between">
        <h1>ব্র্যান্ড</h1>
        <button className="primary" onClick={() => setAdding(!adding)}>{adding ? 'বন্ধ করুন' : 'ব্র্যান্ড যোগ করুন'}</button>
      </div>
      {adding && (
        <section className="card">
          <h2>নতুন ব্র্যান্ড</h2>
          <NewBrand
            made={async (id) => {
              await reload();
              open(id);
            }}
          />
          <details>
            <summary>অথবা Facebook পেজ থেকে সরাসরি আনুন</summary>
            <p className="hint">যে পেজ বাছবেন, তার নামেই ব্র্যান্ড তৈরি হবে।</p>
            <Facebook
              channels={channels}
              connected={(name) => {
                setAdded(name);
                reload();
              }}
            />
          </details>
        </section>
      )}
      {added && <p className="success" role="status">"{added}" যোগ হয়েছে।</p>}
      {!brands.length && !adding && <p className="hint">এখনো কোনো ব্র্যান্ড নেই।</p>}
      <div className="list">
        {brands.map((b) => (
          <button key={b.id} onClick={() => open(b.id)}>
            <BrandAvatar brand={b} channels={channels} size={48} />
            <span className="grow">
              <strong>{b.name}</strong>
              <span className="marks">
                {platforms.map((p) => {
                  const there = channels.some((c) => c.brand_id === b.id && c.platform === p);
                  if (!there && p === 'telegram') return null;
                  return (
                    <span key={p} className={there ? '' : 'absent'} title={`${platformName[p]}: ${there ? 'যুক্ত' : 'যুক্ত নেই'}`}>
                      <PlatformIcon platform={p} size={22} />
                    </span>
                  );
                })}
              </span>
            </span>
            <Icon name="next" />
          </button>
        ))}
      </div>
    </div>
  );
};

const NewBrand = ({ made }: { made: (id: string) => void }) => {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await db.rpc('postkori_save_brand', { p_id: null, p_name: new FormData(e.currentTarget).get('name') });
    setBusy(false);
    if (error) return setError(explainOr(error.message));
    made(data);
  };
  return (
    <form className="stack" onSubmit={save}>
      <label>
        ব্র্যান্ডের নাম
        <input name="name" maxLength={80} required autoFocus />
        <small>এর পরে Facebook, YouTube বা TikTok, যেটা দরকার সেটা যুক্ত করবেন।</small>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'বানাচ্ছি…' : 'ব্র্যান্ড বানান'}</button>
    </form>
  );
};

const BrandPage = ({
  brand,
  channels,
  back,
  write,
  reload,
}: {
  brand: Brand;
  channels: Channel[];
  back: () => void;
  write: () => void;
  reload: () => Promise<void>;
}) => {
  const [connecting, setConnecting] = useState<Platform | null>(cameBack?.brand === brand.id ? cameBack.platform : null);
  const [name, setName] = useState(brand.name);
  const [error, setError] = useState('');
  const [added, setAdded] = useState('');
  const mine = channels.filter((c) => c.brand_id === brand.id);
  // Only the first visit after the login page is about that login
  useEffect(forgetLogin, []);

  const act = async (fn: string, args: Record<string, unknown>) => {
    const problem = await rpc(fn, args);
    setError(problem || '');
    await reload();
    return !problem;
  };
  const remove = (c: Channel) =>
    confirm(`${platformName[c.platform]} থেকে "${c.name}" সরাবেন? এর অপেক্ষায় থাকা পোস্টগুলোও বাতিল হবে।`) &&
    act('postkori_delete_channel', { p_id: c.id });
  const connected: Connected = (channel) => {
    setAdded(channel);
    setConnecting(null);
    reload();
  };

  return (
    <div className="stack narrow">
      <div className="who">
        <button className="round" aria-label="ফিরে যান" onClick={back}><Icon name="back" /></button>
        <BrandAvatar brand={brand} channels={channels} size={48} />
        <h1 className="grow">{brand.name}</h1>
      </div>
      {mine.length > 0 && <button className="primary wide" onClick={write}>এই ব্র্যান্ডের পোস্ট বানান</button>}
      {!mine.length && <p className="hint">যেকোনো একটা প্ল্যাটফর্ম যুক্ত করলেই পোস্ট করা যাবে। বাকিগুলো পরে যুক্ত করতে পারেন, না করলেও চলবে।</p>}
      {added && <p className="success" role="status">"{added}" যুক্ত হয়েছে।</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {platforms.map((p) => {
        const channel = mine.find((c) => c.platform === p);
        const open = connecting === p;
        return (
          <section key={p} className="card">
            <div className="who connection">
              <PlatformIcon platform={p} size={40} />
              <span className="grow">
                <strong>{platformName[p]}</strong>
                <small>{channel ? channel.name : 'যুক্ত নেই'}</small>
              </span>
              <button
                className={channel || open ? '' : 'primary'}
                onClick={() => {
                  setAdded('');
                  setConnecting(open ? null : p);
                }}
              >
                {open ? 'বন্ধ করুন' : channel ? 'আবার যুক্ত করুন' : 'যুক্ত করুন'}
              </button>
              {channel && !open && (
                <button className="round danger" aria-label={`${platformName[p]} সরান`} onClick={() => remove(channel)}>
                  <Icon name="close" size={18} />
                </button>
              )}
            </div>
            {open && p === 'facebook' && <Facebook brand={brand.id} channels={channels} connected={connected} />}
            {open && p === 'telegram' && <Telegram brand={brand.id} connected={connected} />}
            {open && (p === 'youtube' || p === 'tiktok') && <LoginConnect platform={p} brand={brand.id} connected={connected} />}
          </section>
        );
      })}
      <details>
        <summary>নাম বদলান বা মুছুন</summary>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            act('postkori_save_brand', { p_id: brand.id, p_name: name });
          }}
        >
          <input aria-label="ব্র্যান্ডের নাম" value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
          <button>সেভ করুন</button>
          <button
            type="button"
            className="danger"
            onClick={async () => {
              if (confirm(`"${brand.name}" মুছবেন?`) && (await act('postkori_delete_brand', { p_id: brand.id }))) back();
            }}
          >
            ব্র্যান্ড মুছুন
          </button>
        </form>
      </details>
    </div>
  );
};

const Facebook = ({ brand, channels, connected }: { brand?: string; channels: Channel[]; connected: Connected }) => {
  const [token, setToken] = useState('');
  const [pages, setPages] = useState<Page[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (page_id?: string) => {
    setBusy(true);
    setError('');
    const data = await connect({ platform: 'facebook', token, page_id, brand_id: brand });
    setBusy(false);
    if (data.problem) return setError(data.problem);
    if (data.pages) return setPages(data.pages);
    connected(data.connected);
    // Without a brand several pages can be added in a row, the token stays until the last one
    if (page_id && pages.length > 1) return setPages((l) => l.filter((p) => p.id !== page_id));
    setPages([]);
    setToken('');
  };
  return (
    <form
      className="stack"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        send();
      }}
    >
      <label>
        Facebook টোকেন
        <input type="password" autoComplete="off" required value={token} onChange={(e) => setToken(e.target.value)} />
        <small>Access Token Debugger থেকে "Extend" করা টোকেনটা দিন।</small>
      </label>
      {pages.length > 0 && (
        <div className="list">
          {pages.map((p) => (
            <button type="button" key={p.id} disabled={busy} onClick={() => send(p.id)}>
              <Avatar channel={{ platform: 'facebook', name: p.name, external_id: p.id }} size={40} />
              <span className="grow">
                <strong>{p.name}</strong>
                {channels.some((c) => c.external_id === p.id) && <small>আগে যোগ করা, চাপলে টোকেন নতুন হবে</small>}
              </span>
            </button>
          ))}
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {!pages.length && <button className="primary" disabled={busy}>{busy ? 'দেখছি…' : 'পেজের তালিকা দেখুন'}</button>}
    </form>
  );
};

const Telegram = ({ brand, connected }: { brand: string; connected: Connected }) => {
  const [token, setToken] = useState('');
  const [code] = useState(currentCode);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const data = await connect({ platform: 'telegram', token, code, brand_id: brand });
    setBusy(false);
    if (data.problem) return setError(data.problem);
    newCode();
    connected(data.connected);
  };
  return (
    <form className="stack" onSubmit={send}>
      <ol>
        <li>Telegram চ্যানেলের সেটিংসে গিয়ে আপনার বটকে অ্যাডমিন করুন। "Post Messages" চালু রাখুন।</li>
        <li>
          চ্যানেলে এই লেখাটা হুবহু পোস্ট করুন:
          <div className="row">
            <code>/connect {code}</code>
            <button type="button" onClick={() => navigator.clipboard.writeText(`/connect ${code}`)}>কপি</button>
          </div>
        </li>
        <li>@BotFather থেকে পাওয়া বটের টোকেন নিচে দিন।</li>
      </ol>
      <label>
        টোকেন
        <input type="password" autoComplete="off" required value={token} onChange={(e) => setToken(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'দেখছি…' : 'যুক্ত করুন'}</button>
    </form>
  );
};

const LoginConnect = ({ platform, brand, connected }: { platform: LoginPlatform; brand: string; connected: Connected }) => {
  const { clientId, load } = useClientId(platform);
  const [error, setError] = useState(cameBack?.refused && cameBack.platform === platform ? explainOr('login_failed') : '');
  const [busy, setBusy] = useState(false);
  const finish = useCallback(
    async (code: string) => {
      setBusy(true);
      const data = await connect({ platform, code, redirect_uri: redirectUri, brand_id: brand });
      setBusy(false);
      if (data.problem) return setError(data.problem);
      connected(data.connected);
    },
    [platform, brand, connected]
  );
  useEffect(() => {
    const code = takeCode();
    if (code) finish(code);
  }, [finish]);

  return (
    <div className="stack">
      {platform === 'tiktok' && (
        <p className="hint">ভিডিও আপনার TikTok অ্যাপে ড্রাফট হয়ে যাবে, সেখান থেকে আপনি পোস্ট করবেন।</p>
      )}
      {clientId === null && <AppForm platform={platform} saved={load} />}
      {clientId && (
        <button className="primary" disabled={busy} onClick={() => goToLogin(platform, clientId, brand)}>
          {busy ? 'যুক্ত করছি…' : platform === 'youtube' ? 'Google দিয়ে লগইন করুন' : 'TikTok দিয়ে লগইন করুন'}
        </button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
};
