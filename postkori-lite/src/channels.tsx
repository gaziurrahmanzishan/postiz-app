import { FormEvent, useState } from 'react';
import { Avatar } from './avatar';
import { Channel, db, explainOr, Platform, platformName, rpc } from './lib';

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
  const [platform, setPlatform] = useState<Platform>('telegram');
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

  return (
    <form
      className="card"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        send();
      }}
    >
      <h2>চ্যানেল যোগ করুন</h2>
      <div className="chips">
        {(['telegram', 'facebook'] as const).map((p) => (
          <button type="button" key={p} aria-pressed={platform === p} onClick={() => pick(p)}>{platformName[p]}</button>
        ))}
      </div>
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
