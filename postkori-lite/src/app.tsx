import { FormEvent, useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Channel, db, Post } from './lib';
import { Calendar } from './calendar';
import { Composer } from './composer';
import { Channels } from './channels';

export const Logo = () => (
  <div className="logo">
    <img src="/icon.svg" alt="" width={34} height={34} />
    <span>PostKori</span>
  </div>
);

export const App = () => {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;
  return session ? <Home key={session.user.id} userId={session.user.id} /> : <Login />;
};

const Login = () => {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await db.auth.signInWithPassword({
      email: String(form.get('email')),
      password: String(form.get('password')),
    });
    setBusy(false);
    if (error) {
      setError(
        error.code === 'invalid_credentials'
          ? 'ইমেইল বা পাসওয়ার্ড ঠিক নেই।'
          : 'এখন ঢোকা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।'
      );
    }
  };
  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <Logo />
        <label>
          ইমেইল
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          পাসওয়ার্ড
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'ঢুকছি…' : 'ঢুকুন'}</button>
      </form>
    </main>
  );
};

type Tab = 'calendar' | 'compose' | 'channels';

const Home = ({ userId }: { userId: string }) => {
  const [tab, setTab] = useState<Tab>('calendar');
  const [day, setDay] = useState(() => new Date());
  const [editing, setEditing] = useState<Post | null>(null);
  const [member, setMember] = useState<boolean | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [failed, setFailed] = useState(false);

  const month = `${day.getFullYear()}-${day.getMonth()}`;
  const load = useCallback(async () => {
    const [year, m] = month.split('-').map(Number);
    const [mine, list, items] = await Promise.all([
      db.from('postkori_members').select('user_id'),
      db.from('postkori_channels').select('id, platform, name, username').order('created_at'),
      db
        .from('postkori_posts')
        .select('id, content, media, scheduled_at, postkori_targets (id, channel_id, channel_name, platform, status, attempts, url, error)')
        // a week on both sides, the grid shows the edges of the other months
        .gte('scheduled_at', new Date(year, m, -6).toISOString())
        .lt('scheduled_at', new Date(year, m + 1, 8).toISOString())
        .order('scheduled_at'),
    ]);
    const broken = !!(mine.error || list.error || items.error);
    setFailed(broken);
    if (broken) return;
    setMember(mine.data!.length > 0);
    setChannels(list.data as Channel[]);
    setPosts(items.data as Post[]);
  }, [month]);

  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 15000);
    return () => clearInterval(timer);
  }, [load]);

  const open = (next: Tab, post: Post | null = null) => {
    setEditing(post);
    setTab(next);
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

  const tabs: [Tab, string][] = [
    ['calendar', 'ক্যালেন্ডার'],
    ['compose', 'নতুন পোস্ট'],
    ['channels', 'চ্যানেল'],
  ];
  return (
    <>
      <header>
        <Logo />
        <nav>
          {tabs.map(([id, label]) => (
            <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => open(id)}>
              {label}
            </button>
          ))}
        </nav>
        <button className="quiet" onClick={() => db.auth.signOut()}>বের হোন</button>
      </header>
      <main>
        {failed && <p className="error" role="alert">নতুন তথ্য আনা যাচ্ছে না। নিচে আগের তথ্য দেখছেন।</p>}
        {tab === 'calendar' && (
          <Calendar posts={posts} day={day} setDay={setDay} reload={load} edit={(p) => open('compose', p)} write={() => open('compose')} />
        )}
        {tab === 'compose' && (
          <Composer
            key={editing?.id || 'new'}
            post={editing}
            day={day}
            userId={userId}
            channels={channels}
            connect={() => open('channels')}
            done={(at) => {
              setDay(at);
              load();
              open('calendar');
            }}
          />
        )}
        {tab === 'channels' && <Channels channels={channels} reload={load} />}
      </main>
    </>
  );
};
