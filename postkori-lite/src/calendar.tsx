import { useEffect, useState } from 'react';
import { Avatar } from './avatar';
import { bn, Channel, dayTitle, db, editable, explain, isVideo, monthTitle, platformName, Post, rpc, sameDay, Target, time } from './lib';

const statusText: Record<Target['status'], string> = {
  pending: 'অপেক্ষায়',
  publishing: 'পাঠানো হচ্ছে',
  published: 'পাঠানো হয়েছে',
  failed: 'যায়নি',
};
const worst = (post: Post) =>
  (['failed', 'publishing', 'pending', 'published'] as const).find((s) =>
    post.postkori_targets.some((t) => t.status === s)
  ) || 'pending';

export const Calendar = ({
  posts: all,
  channels,
  only,
  setOnly,
  day,
  setDay,
  reload,
  edit,
  write,
}: {
  posts: Post[];
  channels: Channel[];
  only: string;
  setOnly: (id: string) => void;
  day: Date;
  setDay: (d: Date) => void;
  reload: () => void;
  edit: (p: Post) => void;
  write: () => void;
}) => {
  // A channel that was removed meanwhile must not leave the calendar empty
  const filter = channels.some((c) => c.id === only) ? only : '';
  const posts = filter ? all.filter((p) => p.postkori_targets.some((t) => t.channel_id === filter)) : all;
  const first = new Date(day.getFullYear(), day.getMonth(), 1);
  // Saturday starts the week in Bangladesh
  const lead = (first.getDay() + 1) % 7;
  const total = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
  const days = Array.from(
    { length: Math.ceil((lead + total) / 7) * 7 },
    (_, i) => new Date(day.getFullYear(), day.getMonth(), i - lead + 1)
  );
  const of = (d: Date) => posts.filter((p) => sameDay(new Date(p.scheduled_at), d));
  const move = (by: number) => setDay(new Date(day.getFullYear(), day.getMonth() + by, 1));
  const today = of(day);

  return (
    <div className="split wide">
      <section className="card">
        <div className="row between">
          <h1>{monthTitle(day)}</h1>
          <div className="row">
            <button onClick={() => move(-1)} aria-label="আগের মাস">‹</button>
            <button onClick={() => setDay(new Date())}>আজ</button>
            <button onClick={() => move(1)} aria-label="পরের মাস">›</button>
          </div>
        </div>
        {channels.length > 1 && (
          <label className="filter">
            <span>কোন পেজের পোস্ট</span>
            <select value={filter} onChange={(e) => setOnly(e.target.value)}>
              <option value="">সব পেজ ও চ্যানেল</option>
              {channels.map((c) => <option key={c.id} value={c.id}>{c.name} ({platformName[c.platform]})</option>)}
            </select>
          </label>
        )}
        <div className="grid">
          {['শনি', 'রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র'].map((name) => (
            <div key={name} className="weekday">{name}</div>
          ))}
          {days.map((d) => {
            const items = of(d);
            return (
              <button
                key={d.toDateString()}
                className={`day${d.getMonth() !== day.getMonth() ? ' other' : ''}${sameDay(d, new Date()) ? ' today' : ''}`}
                aria-pressed={sameDay(d, day)}
                aria-label={`${dayTitle(d)}, ${bn(items.length)}টি পোস্ট`}
                onClick={() => setDay(d)}
              >
                <span>{bn(d.getDate())}</span>
                <span className="entries">
                  {items.slice(0, 2).map((p) => (
                    <span key={p.id} className={`entry ${worst(p)}`}>
                      <b>{time(p.scheduled_at)}</b>
                      <span>{p.options.title || p.content.trim() || (isVideo(p.media[0]) ? 'ভিডিও' : 'ছবি')}</span>
                    </span>
                  ))}
                  {items.length > 2 && <small>আরও {bn(items.length - 2)}টি</small>}
                </span>
                <span className="dots">
                  {items.slice(0, 4).map((p) => <i key={p.id} className={worst(p)} />)}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="stack">
        <h2>{dayTitle(day)}</h2>
        {!today.length && (
          <div className="card empty">
            <p>{filter ? 'এই দিনে এই পেজের কোনো পোস্ট নেই।' : 'এই দিনে কোনো পোস্ট নেই।'}</p>
            <button className="primary" onClick={write}>পোস্ট লিখুন</button>
          </div>
        )}
        {today.map((p) => <PostCard key={p.id} post={p} channels={channels} reload={reload} edit={edit} />)}
      </section>
    </div>
  );
};

const PostCard = ({
  post,
  channels,
  reload,
  edit,
}: {
  post: Post;
  channels: Channel[];
  reload: () => void;
  edit: (p: Post) => void;
}) => {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (name: string, id: string, publish = false) => {
    setBusy(true);
    const problem = await rpc(name, { p_id: id });
    setError(problem || '');
    if (!problem && publish) await db.functions.invoke('postkori-publish');
    setBusy(false);
    reload();
  };
  const sent = post.postkori_targets.some((t) => t.status === 'published');
  return (
    <article className="card">
      <strong>{time(post.scheduled_at)}</strong>
      {post.options.title && <strong className="content">{post.options.title}</strong>}
      {post.content && <p className="content">{post.content}</p>}
      <Images paths={post.media} />
      <ul className="targets">
        {post.postkori_targets.map((t) => (
          <li key={t.id}>
            <div className="row between">
              <span className="who">
                <Avatar
                  channel={{
                    platform: t.platform,
                    name: t.channel_name,
                    external_id: channels.find((c) => c.id === t.channel_id)?.external_id || '',
                  }}
                />
                <span>{t.channel_name} <small>{platformName[t.platform]}</small></span>
              </span>
              <span className={`badge ${t.status}`}>
                {t.platform === 'tiktok' && t.status === 'published' ? 'ড্রাফট গেছে' : statusText[t.status]}
              </span>
            </div>
            {t.platform === 'tiktok' && t.status === 'published' && (
              <div className="row between">
                <p className="reason">TikTok অ্যাপের ইনবক্সে নোটিফিকেশন খুলে ক্যাপশন বসিয়ে পোস্ট করুন।</p>
                {post.content && (
                  <button onClick={() => navigator.clipboard.writeText(post.content)}>ক্যাপশন কপি</button>
                )}
              </div>
            )}
            {t.error && <p className="reason">{explain(t.error)}</p>}
            {t.url && <a href={t.url} target="_blank" rel="noreferrer">পোস্টটা দেখুন</a>}
            {t.status === 'failed' && t.channel_id && (
              <button disabled={busy} onClick={() => act('postkori_retry_target', t.id, true)}>আবার পাঠান</button>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        {editable(post) && <button disabled={busy} onClick={() => edit(post)}>বদলান</button>}
        <button
          className="danger"
          disabled={busy}
          onClick={() =>
            confirm(
              sent
                ? 'PostKori-র তালিকা থেকে মুছবেন? চ্যানেলে যে পোস্ট চলে গেছে সেটা থেকে যাবে।'
                : 'পোস্টটা মুছে ফেলবেন?'
            ) && act('postkori_delete_post', post.id)
          }
        >
          মুছুন
        </button>
      </div>
    </article>
  );
};

export const useImageUrls = (paths: string[]) => {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = paths.join('|');
  useEffect(() => {
    if (!key) return;
    let current = true;
    db.storage
      .from('postkori-media')
      .createSignedUrls(key.split('|'), 3600)
      .then(({ data }) => {
        // An empty address means that the file is gone
        if (current) setUrls(Object.fromEntries((data || []).map((f, i) => [key.split('|')[i], f.signedUrl || ''])));
      });
    return () => {
      current = false;
    };
  }, [key]);
  return urls;
};

export const Images = ({ paths, remove }: { paths: string[]; remove?: (path: string) => void }) => {
  const urls = useImageUrls(paths);
  if (!paths.length) return null;
  return (
    <div className="images">
      {paths.map((path) => (
        <figure key={path} className={isVideo(path) ? 'video' : ''}>
          {urls[path] &&
            (isVideo(path) ? (
              <video src={urls[path]} controls playsInline preload="metadata" />
            ) : (
              <img src={urls[path]} alt="পোস্টের ছবি" />
            ))}
          {urls[path] === '' && <small>{isVideo(path) ? 'ভিডিও পাঠানো শেষ, তাই এখান থেকে মোছা হয়েছে' : 'ছবি নেই'}</small>}
          {remove && <button type="button" aria-label={isVideo(path) ? 'ভিডিও সরান' : 'ছবি সরান'} onClick={() => remove(path)}>×</button>}
        </figure>
      ))}
    </div>
  );
};
