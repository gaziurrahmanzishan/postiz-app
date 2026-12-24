import { ChangeEvent, FormEvent, useState } from 'react';
import { bn, Channel, db, inputTime, platformName, Post, rpc, sameDay } from './lib';
import { Images } from './calendar';

const firstTime = (day: Date) => {
  const soon = new Date(Date.now() + 60 * 60000);
  if (sameDay(day, new Date()) || day < soon) return inputTime(soon);
  return inputTime(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10));
};

export const Composer = ({
  post,
  day,
  userId,
  channels,
  connect,
  done,
}: {
  post: Post | null;
  day: Date;
  userId: string;
  channels: Channel[];
  connect: () => void;
  done: (at: Date) => void;
}) => {
  const [content, setContent] = useState(post?.content || '');
  const [media, setMedia] = useState<string[]>(post?.media || []);
  const [when, setWhen] = useState(post ? inputTime(new Date(post.scheduled_at)) : firstTime(day));
  const [chosen, setChosen] = useState<string[]>(
    post ? post.postkori_targets.map((t) => t.channel_id!) : channels.map((c) => c.id)
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    setError('');
    if (media.length + files.length > 10) return setError('এক পোস্টে সর্বোচ্চ ১০টা ছবি দেওয়া যায়।');
    if (files.some((f) => !['image/jpeg', 'image/png'].includes(f.type) || f.size > 5242880)) {
      return setError('ছবি JPG বা PNG হতে হবে, আর প্রতিটা ৫ MB-এর কম।');
    }
    setBusy('ছবি উঠছে…');
    for (const file of files) {
      const path = `${userId}/${crypto.randomUUID()}.${file.type === 'image/png' ? 'png' : 'jpg'}`;
      const { error } = await db.storage.from('postkori-media').upload(path, file, { contentType: file.type });
      if (error) {
        setError('ছবি ওঠানো যায়নি। আবার চেষ্টা করুন।');
        break;
      }
      setMedia((list) => [...list, path]);
    }
    setBusy('');
  };

  const telegram = channels.some((c) => c.platform === 'telegram' && chosen.includes(c.id));
  const limit = media.length ? 1024 : 4096;

  const save = async (now: boolean) => {
    const at = now ? new Date() : new Date(when);
    if (isNaN(+at)) return setError('পোস্টের সময় দিন।');
    if (!now && at < new Date()) return setError('সময়টা পার হয়ে গেছে। সামনের একটা সময় দিন, অথবা "এখনই পোস্ট করুন" চাপুন।');
    if (telegram && content.length > limit) {
      return setError(`Telegram-এ ${media.length ? 'ছবিসহ ' : ''}সর্বোচ্চ ${bn(limit)} অক্ষর দেওয়া যায়।`);
    }
    setBusy(now ? 'পাঠাচ্ছি…' : 'রাখছি…');
    const problem = await rpc('postkori_save_post', {
      p_id: post?.id || null,
      p_content: content,
      p_media: media,
      p_scheduled_at: at.toISOString(),
      p_channels: chosen,
    });
    if (problem) {
      setBusy('');
      return setError(problem);
    }
    // If this call fails the timer still sends it within a minute
    if (now) await db.functions.invoke('postkori-publish');
    done(at);
  };

  if (!channels.length) {
    return (
      <section className="card empty narrow">
        <p>পোস্ট করার আগে একটা চ্যানেল যোগ করুন।</p>
        <button className="primary" onClick={connect}>চ্যানেল যোগ করুন</button>
      </section>
    );
  }
  return (
    <form
      className="card narrow"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save(false);
      }}
    >
      <h1>{post ? 'পোস্ট বদলান' : 'নতুন পোস্ট'}</h1>
      <fieldset>
        <legend>কোথায় যাবে</legend>
        <div className="chips">
          {channels.map((c) => (
            <label key={c.id} className="chip">
              <input
                type="checkbox"
                checked={chosen.includes(c.id)}
                onChange={() => setChosen((l) => (l.includes(c.id) ? l.filter((x) => x !== c.id) : [...l, c.id]))}
              />
              {c.name} <small>{platformName[c.platform]}</small>
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        লেখা
        <textarea rows={8} value={content} onChange={(e) => setContent(e.target.value)} />
      </label>
      <small className={telegram && content.length > limit ? 'over' : ''}>
        {bn(content.length)}{telegram && ` / ${bn(limit)}`} অক্ষর
      </small>
      <Images paths={media} remove={(path) => setMedia((l) => l.filter((x) => x !== path))} />
      <label className="file">
        ছবি যোগ করুন
        <input type="file" accept="image/jpeg,image/png" multiple disabled={!!busy} onChange={upload} />
      </label>
      <label>
        কখন যাবে
        <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="primary" disabled={!!busy}>{busy || 'শিডিউল করুন'}</button>
        <button type="button" disabled={!!busy} onClick={() => save(true)}>এখনই পোস্ট করুন</button>
      </div>
    </form>
  );
};
