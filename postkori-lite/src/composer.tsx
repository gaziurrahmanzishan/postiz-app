import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { Avatar } from './avatar';
import { bn, Channel, db, explain, inputTime, isVideo, platformName, Post, rpc, sameDay } from './lib';
import { Images } from './calendar';
import { Preview } from './preview';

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
  const [options, setOptions] = useState({ title: '', privacy: 'public', kids: false, ...post?.options });
  const [when, setWhen] = useState(post ? inputTime(new Date(post.scheduled_at)) : firstTime(day));
  // Starts empty on purpose, so a post never reaches a page nobody picked
  const [chosen, setChosen] = useState<string[]>(post ? post.postkori_targets.map((t) => t.channel_id!) : []);
  const [search, setSearch] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    setError('');
    const video = files.some((f) => f.type.startsWith('video/'));
    if (video && files.some((f) => f.type !== 'video/mp4' || f.size > 52428800)) {
      return setError('ভিডিও MP4 হতে হবে, আর ৫০ MB-এর কম।');
    }
    if ((video && media.length + files.length > 1) || isVideo(media[0])) return setError(explain('one_video'));
    if (media.length + files.length > 10) return setError('এক পোস্টে সর্বোচ্চ ১০টা ছবি দেওয়া যায়।');
    if (!video && files.some((f) => !['image/jpeg', 'image/png'].includes(f.type) || f.size > 5242880)) {
      return setError('ছবি JPG বা PNG হতে হবে, আর প্রতিটা ৫ MB-এর কম।');
    }
    setBusy(video ? 'ভিডিও উঠছে…' : 'ছবি উঠছে…');
    for (const file of files) {
      const path = `${userId}/${crypto.randomUUID()}.${video ? 'mp4' : file.type === 'image/png' ? 'png' : 'jpg'}`;
      const { error } = await db.storage.from('postkori-media').upload(path, file, { contentType: file.type });
      if (error) {
        setError(`${video ? 'ভিডিও' : 'ছবি'} ওঠানো যায়নি। আবার চেষ্টা করুন।`);
        break;
      }
      setMedia((list) => [...list, path]);
    }
    setBusy('');
  };

  const has = (platform: Channel['platform']) => channels.some((c) => c.platform === platform && chosen.includes(c.id));
  const telegram = has('telegram');
  const youtube = has('youtube');
  const limit = media.length ? 1024 : 4096;

  const picked = channels.filter((c) => chosen.includes(c.id));
  const found = channels.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));
  const allFound = found.length > 0 && found.every((c) => chosen.includes(c.id));
  const toggleFound = () => {
    const ids = found.map((c) => c.id);
    setChosen((l) => (allFound ? l.filter((id) => !ids.includes(id)) : [...new Set([...l, ...ids])]));
  };

  const problemWith = (at: Date, now: boolean) => {
    if (!picked.length) return 'অন্তত একটা পেজ বা চ্যানেল বেছে নিন।';
    if (!content.trim() && !media.length) return 'কিছু লিখুন, অথবা একটা ছবি দিন।';
    if ((youtube || has('tiktok')) && !isVideo(media[0])) return explain('video_needed');
    if (youtube && !options.title.trim()) return explain('title_needed');
    if (youtube && (/[<>]/.test(options.title + content) || new Blob([content]).size > 5000)) {
      return 'YouTube-এর লেখায় < বা > দেওয়া যায় না, আর লেখাটা খুব লম্বা হলেও নেয় না। একটু বদলে দিন।';
    }
    if (isNaN(+at)) return 'পোস্টের সময় দিন।';
    if (!now && at < new Date()) {
      return 'সময়টা পার হয়ে গেছে। সামনের একটা সময় দিন, অথবা "এখনই পোস্ট করুন" চাপুন।';
    }
    if (telegram && content.length > limit) {
      return `Telegram-এ ${media.length ? 'ছবি বা ভিডিওসহ ' : ''}সর্বোচ্চ ${bn(limit)} অক্ষর দেওয়া যায়।`;
    }
    return '';
  };
  const askNow = () => {
    const problem = problemWith(new Date(), true);
    setError(problem);
    if (!problem) dialog.current?.showModal();
  };

  const save = async (now: boolean) => {
    const at = now ? new Date() : new Date(when);
    const wrong = problemWith(at, now);
    setError(wrong);
    if (wrong) return;
    setBusy(now ? 'পাঠাচ্ছি…' : 'রাখছি…');
    const problem = await rpc('postkori_save_post', {
      p_id: post?.id || null,
      p_content: content,
      p_media: media,
      p_scheduled_at: at.toISOString(),
      p_channels: chosen,
      p_options: options,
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
    <div className="split">
    <form
      className="card"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save(false);
      }}
    >
      <h1>{post ? 'পোস্ট বদলান' : 'নতুন পোস্ট'}</h1>
      <fieldset>
        <legend>কোথায় যাবে</legend>
        <div className="row between picker">
          <span>{picked.length ? `${bn(picked.length)}টি বাছা হয়েছে` : 'কোনোটা বাছা হয়নি'}</span>
          {found.length > 1 && (
            <button type="button" onClick={toggleFound}>{allFound ? 'সব বাদ দিন' : 'সব বাছুন'}</button>
          )}
        </div>
        {channels.length > 5 && (
          <input
            type="search"
            aria-label="পেজ খুঁজুন"
            placeholder="পেজের নাম দিয়ে খুঁজুন"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
        )}
        {!found.length && <p className="hint">এই নামে কোনো পেজ নেই।</p>}
        <div className="chips">
          {found.map((c) => (
            <label key={c.id} className="chip">
              <input
                type="checkbox"
                checked={chosen.includes(c.id)}
                onChange={() => setChosen((l) => (l.includes(c.id) ? l.filter((x) => x !== c.id) : [...l, c.id]))}
              />
              <Avatar channel={c} />
              <span>{c.name} <small>{platformName[c.platform]}</small></span>
            </label>
          ))}
        </div>
      </fieldset>
      {youtube && (
        <fieldset className="stack">
          <legend>YouTube-এর জন্য</legend>
          <label>
            শিরোনাম
            <input
              maxLength={100}
              value={options.title}
              onChange={(e) => setOptions({ ...options, title: e.target.value })}
            />
          </label>
          <label>
            কারা দেখবে
            <select value={options.privacy} onChange={(e) => setOptions({ ...options, privacy: e.target.value })}>
              <option value="public">সবাই (Public)</option>
              <option value="unlisted">যার কাছে লিংক আছে (Unlisted)</option>
              <option value="private">শুধু আমি (Private)</option>
            </select>
          </label>
          <label className="row tick">
            <input
              type="checkbox"
              checked={options.kids}
              onChange={(e) => setOptions({ ...options, kids: e.target.checked })}
            />
            ভিডিওটা বাচ্চাদের জন্য বানানো
          </label>
        </fieldset>
      )}
      <label>
        লেখা
        <textarea rows={8} value={content} onChange={(e) => setContent(e.target.value)} />
      </label>
      <small className={telegram && content.length > limit ? 'over' : ''}>
        {bn(content.length)}{telegram && ` / ${bn(limit)}`} অক্ষর
      </small>
      <Images paths={media} remove={(path) => setMedia((l) => l.filter((x) => x !== path))} />
      <label className="file">
        ছবি বা ভিডিও যোগ করুন
        <input type="file" accept="image/jpeg,image/png,video/mp4" multiple disabled={!!busy} onChange={upload} />
      </label>
      <label>
        কখন যাবে
        <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="primary" disabled={!!busy}>{busy || 'শিডিউল করুন'}</button>
        <button type="button" disabled={!!busy} onClick={askNow}>এখনই পোস্ট করুন</button>
      </div>
    </form>
    <Preview channels={picked} title={options.title} content={content} media={media} />
    <dialog ref={dialog} aria-labelledby="ask-title">
      <h2 id="ask-title">{bn(picked.length)}টি জায়গায় এখনই পোস্ট হবে</h2>
      <ul className="targets">
        {picked.map((c) => (
          <li key={c.id} className="who">
            <Avatar channel={c} />
            <span>{c.name} <small>{platformName[c.platform]}</small></span>
          </li>
        ))}
      </ul>
      <div className="row">
        <button
          type="button"
          className="primary"
          onClick={() => {
            dialog.current?.close();
            save(true);
          }}
        >
          হ্যাঁ, পোস্ট করুন
        </button>
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>ফিরে যান</button>
      </div>
    </dialog>
    </div>
  );
};
