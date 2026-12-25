import { FormEvent, useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Brand, cameToReset, Channel, db, linkExpired, Post } from './lib';
import { cameBack } from './login';
import { Icon, IconName } from './icons';
import { Start } from './start';
import { Calendar } from './calendar';
import { Composer } from './composer';
import { Brands } from './brands';
import { Settings } from './settings';

export const Logo = () => (
  <div className="logo">
    <img src="/icon.svg" alt="" width={38} height={38} />
    <span>PostKori</span>
  </div>
);

export const App = () => {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [resetting, setResetting] = useState(cameToReset);
  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;
  if (session && resetting) return <NewPassword done={() => setResetting(false)} />;
  return session ? <Home key={session.user.id} userId={session.user.id} /> : <Login />;
};

const Login = () => {
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState(linkExpired ? 'লিংকটার মেয়াদ শেষ, অথবা আগেই ব্যবহার হয়েছে। নতুন লিংক নিন।' : '');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password'));
    setBusy(true);
    setError('');
    const { error } = forgot
      ? await db.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/` })
      : await db.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setError(
        error.code === 'invalid_credentials'
          ? 'ইমেইল বা পাসওয়ার্ড ঠিক নেই।'
          : error.status === 429
          ? 'অনেকবার চেষ্টা হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।'
          : 'এখন কাজটা করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।'
      );
    } else if (forgot) {
      setSent(true);
    }
  };
  const swap = () => {
    setForgot(!forgot);
    setSent(false);
    setError('');
  };
  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <Logo />
        {forgot && <h1>পাসওয়ার্ড ভুলে গেছেন?</h1>}
        {sent ? (
          <p className="success" role="status">
            এই ইমেইলে অ্যাকাউন্ট থাকলে একটা লিংক পাঠানো হয়েছে। ইনবক্স আর Spam দেখুন, তারপর লিংকে চাপ দিয়ে নতুন পাসওয়ার্ড দিন।
          </p>
        ) : (
          <>
            <label>
              ইমেইল
              <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {!forgot && (
              <label>
                পাসওয়ার্ড
                <input name="password" type="password" autoComplete="current-password" required />
              </label>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              {busy ? 'একটু অপেক্ষা করুন…' : forgot ? 'রিসেট লিংক পাঠান' : 'ঢুকুন'}
            </button>
          </>
        )}
        <button type="button" className="quiet" onClick={swap}>
          {forgot ? 'লগইনে ফিরে যান' : 'পাসওয়ার্ড ভুলে গেছেন?'}
        </button>
      </form>
    </main>
  );
};

const NewPassword = ({ done }: { done: () => void }) => {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get('password'));
    if (password !== form.get('again')) return setError('দুই ঘরের পাসওয়ার্ড এক নয়।');
    setBusy(true);
    const { error } = await db.auth.updateUser({ password });
    setBusy(false);
    if (!error) return done();
    setError(
      error.code === 'same_password'
        ? 'এটা আপনার আগের পাসওয়ার্ড। নতুন একটা দিন।'
        : error.code === 'weak_password'
        ? 'পাসওয়ার্ডটা সহজে অনুমান করা যায়। আরও শক্ত একটা দিন।'
        : 'পাসওয়ার্ড বদলানো যায়নি। আবার চেষ্টা করুন।'
    );
  };
  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <Logo />
        <h1>নতুন পাসওয়ার্ড দিন</h1>
        <label>
          নতুন পাসওয়ার্ড (অন্তত ৮ অক্ষর)
          <input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        <label>
          আবার লিখুন
          <input name="again" type="password" autoComplete="new-password" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'রাখছি…' : 'পাসওয়ার্ড বদলান'}</button>
      </form>
    </main>
  );
};

type Tab = 'home' | 'calendar' | 'compose' | 'brands' | 'settings';
const tabs: [Tab, IconName, string][] = [
  ['home', 'home', 'হোম'],
  ['calendar', 'calendar', 'ক্যালেন্ডার'],
  ['compose', 'plus', 'পোস্ট'],
  ['brands', 'brands', 'ব্র্যান্ড'],
  ['settings', 'settings', 'সেটিংস'],
];

const Home = ({ userId }: { userId: string }) => {
  const [tab, setTab] = useState<Tab>(cameBack ? 'brands' : 'home');
  const [day, setDay] = useState(() => new Date());
  const [editing, setEditing] = useState<Post | null>(null);
  // The brand a new post starts with, or the one that is open on the brands screen
  const [brandId, setBrandId] = useState(cameBack?.brand || '');
  const [member, setMember] = useState<boolean | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [failed, setFailed] = useState(false);

  const month = `${day.getFullYear()}-${day.getMonth()}`;
  const load = useCallback(async () => {
    const [year, m] = month.split('-').map(Number);
    const [mine, groups, list, items] = await Promise.all([
      db.from('postkori_members').select('user_id'),
      db.from('postkori_brands').select('id, name').order('created_at'),
      db.from('postkori_channels').select('id, platform, name, username, external_id, brand_id').order('created_at'),
      db
        .from('postkori_posts')
        .select('id, content, media, options, scheduled_at, postkori_targets (id, channel_id, channel_name, platform, status, attempts, url, error)')
        // a week on both sides, the grid shows the edges of the other months
        .gte('scheduled_at', new Date(year, m, -6).toISOString())
        .lt('scheduled_at', new Date(year, m + 1, 8).toISOString())
        .order('scheduled_at'),
    ]);
    const broken = !!(mine.error || groups.error || list.error || items.error);
    setFailed(broken);
    if (broken) return;
    setMember(mine.data!.length > 0);
    setBrands(groups.data as Brand[]);
    setChannels(list.data as Channel[]);
    setPosts(items.data as Post[]);
  }, [month]);

  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 15000);
    return () => clearInterval(timer);
  }, [load]);

  const open = (next: Tab, brand = '', post: Post | null = null) => {
    setEditing(post);
    setBrandId(brand);
    setTab(next);
    setDay(new Date());
    window.scrollTo(0, 0);
  };

  if (member === null) {
    return failed ? (
      <main className="login">
        <div className="card">
          <p className="error" role="alert">তথ্য আনা যাচ্ছে না। ইন্টারনেট সংযোগ দেখুন।</p>
          <button className="primary" onClick={load}>আবার চেষ্টা করুন</button>
        </div>
      </main>
    ) : null;
  }
  if (!member) {
    return (
      <main className="login">
        <div className="card">
          <Logo />
          <p>এই অ্যাকাউন্টের PostKori ব্যবহারের অনুমতি নেই।</p>
          <button onClick={() => db.auth.signOut()}>অন্য অ্যাকাউন্ট দিয়ে ঢুকুন</button>
        </div>
      </main>
    );
  }

  const shared = { posts, brands, channels };
  return (
    <div className="shell">
      <aside>
        <Logo />
        <nav>
          {tabs.map(([id, icon, label]) => (
            <button key={id} className={id === 'compose' ? 'add' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => open(id)}>
              <Icon name={icon} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>
      <main>
        {failed && <p className="error" role="alert">নতুন তথ্য আনা যাচ্ছে না। নিচে আগের তথ্য দেখছেন।</p>}
        {tab === 'home' && (
          <Start
            {...shared}
            write={(brand) => open('compose', brand)}
            addBrand={() => open('brands')}
            show={(at) => {
              open('calendar');
              setDay(at);
            }}
          />
        )}
        {tab === 'calendar' && (
          <Calendar
            {...shared}
            day={day}
            setDay={setDay}
            reload={load}
            edit={(p) => open('compose', '', p)}
            write={(brand) => {
              open('compose', brand);
              setDay(day);
            }}
          />
        )}
        {tab === 'compose' && (
          <Composer
            key={editing?.id || `new-${brandId}`}
            post={editing}
            brandId={brandId}
            day={day}
            userId={userId}
            brands={brands}
            channels={channels}
            openBrand={(id) => open('brands', id)}
            done={(at) => {
              open('calendar');
              setDay(at);
              load();
            }}
          />
        )}
        {tab === 'brands' && (
          <Brands
            brands={brands}
            channels={channels}
            openId={brandId}
            open={(id) => open('brands', id)}
            write={(id) => open('compose', id)}
            reload={load}
          />
        )}
        {tab === 'settings' && <Settings />}
      </main>
    </div>
  );
};
