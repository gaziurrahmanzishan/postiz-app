import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { BrandAvatar } from './avatar';
import { Icon, PlatformIcon } from './icons';
import {
  bn, Brand, Channel, db, explain, inputTime, isVideo, Platform, platformName, platforms, Post, rpc, sameDay,
  videoOnly,
} from './lib';
import { Images } from './calendar';
import { Preview } from './preview';

const firstTime = (day: Date) => {
  const soon = new Date(Date.now() + 60 * 60000);
  if (sameDay(day, new Date()) || day < soon) return inputTime(soon);
  return inputTime(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 10));
};
const firstLine = (text: string) => text.trim().split('\n')[0].replace(/[<>]/g, '').slice(0, 100);

export const Composer = ({
  post,
  brandId,
  day,
  userId,
  brands,
  channels,
  openBrand,
  done,
}: {
  post: Post | null;
  brandId: string;
  day: Date;
  userId: string;
  brands: Brand[];
  channels: Channel[];
  openBrand: (id: string) => void;
  done: (at: Date) => void;
}) => {
  const before = channels.filter((c) => post?.postkori_targets.some((t) => t.channel_id === c.id));
  // Without a brand picked on the way here it starts empty, so a post never reaches a page nobody picked
  const [chosen, setChosen] = useState<string[]>(
    post ? [...new Set(before.map((c) => c.brand_id!))] : brandId ? [brandId] : []
  );
  const [content, setContent] = useState(post?.content || '');
  const [media, setMedia] = useState<string[]>(post?.media || []);
  const [off, setOff] = useState<Platform[]>(
    post
      ? platforms.filter((p) => !before.some((c) => c.platform === p) && (!videoOnly(p) || isVideo(post.media[0])))
      : []
  );
  const [options, setOptions] = useState({ title: '', privacy: 'public', kids: false, ...post?.options });
  const [later, setLater] = useState(!!post || !sameDay(day, new Date()));
  const [when, setWhen] = useState(post ? inputTime(new Date(post.scheduled_at)) : firstTime(day));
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

  const video = isVideo(media[0]);
  const inBrands = channels.filter((c) => c.brand_id && chosen.includes(c.brand_id));
  const picked = inBrands.filter((c) => !off.includes(c.platform) && (video || !videoOnly(c.platform)));
  const has = (platform: Platform) => picked.some((c) => c.platform === platform);
  const telegram = has('telegram');
  const youtube = has('youtube');
  const limit = media.length ? 1024 : 4096;
  const shownTitle = options.title || firstLine(content);

  const problemWith = (at: Date, now: boolean) => {
    if (!chosen.length) return 'কোন ব্র্যান্ডের পোস্ট, সেটা বেছে নিন।';
    if (!content.trim() && !media.length) return 'ক্যাপশন লিখুন, অথবা একটা ছবি বা ভিডিও দিন।';
    if (!picked.length) {
      return !video && inBrands.some((c) => videoOnly(c.platform) && !off.includes(c.platform))
        ? explain('video_needed')
        : 'অন্তত একটা প্ল্যাটফর্ম চালু রাখুন।';
    }
    if (youtube && !shownTitle.trim()) return explain('title_needed');
    if (youtube && (/[<>]/.test(options.title + content) || new Blob([content]).size > 5000)) {
      return 'YouTube-এর লেখায় < বা > দেওয়া যায় না, আর লেখাটা খুব লম্বা হলেও নেয় না। একটু বদলে দিন।';
    }
    if (isNaN(+at)) return 'পোস্টের সময় দিন।';
    if (!now && at < new Date()) return 'সময়টা পার হয়ে গেছে। সামনের একটা সময় দিন, অথবা "এখনই" বেছে নিন।';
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
      p_channels: picked.map((c) => c.id),
      p_options: { ...options, title: shownTitle },
    });
    if (problem) {
      setBusy('');
      return setError(problem);
    }
    // If this call fails the timer still sends it within a minute
    if (now) await db.functions.invoke('postkori-publish');
    done(at);
  };

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  if (!channels.length) {
    return (
      <section className="card empty narrow">
        <h1>আগে একটা ব্র্যান্ড যোগ করুন</h1>
        <p>ব্র্যান্ডে Facebook, YouTube বা TikTok-এর যেকোনো একটা যুক্ত করলেই পোস্ট শুরু করতে পারবেন।</p>
        <button className="primary" onClick={() => openBrand('')}>ব্র্যান্ড যোগ করুন</button>
      </section>
    );
  }
  return (
    <>
      <h1>{post ? 'পোস্ট বদলান' : 'নতুন পোস্ট'}</h1>
      <div className="split">
        <form
          className="stack steps"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (later) save(false);
            else askNow();
          }}
        >
          <section className="card">
            <h2><b>{bn(1)}</b> কোন ব্র্যান্ড?</h2>
            <div className="brands">
              {brands.map((b) => (
                <button type="button" key={b.id} aria-pressed={chosen.includes(b.id)} onClick={() => setChosen((l) => toggle(l, b.id))}>
                  <BrandAvatar brand={b} channels={channels} size={36} />
                  <span className="grow">{b.name}</span>
                  <i><Icon name="check" size={16} /></i>
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <h2><b>{bn(2)}</b> কোথায় যাবে?</h2>
            {!chosen.length && <p className="hint">আগে ব্র্যান্ড বাছুন।</p>}
            {chosen.length > 0 && (
              <div className="places">
                {platforms.map((p) => {
                  const there = inBrands.filter((c) => c.platform === p);
                  // Telegram is an extra, it shows only when it is in use
                  if (!there.length && p === 'telegram') return null;
                  if (!there.length) {
                    return (
                      <button type="button" key={p} className="missing" onClick={() => openBrand(chosen[0])}>
                        <PlatformIcon platform={p} size={32} />
                        <span className="grow">{platformName[p]} <small>যুক্ত নেই, চাপ দিয়ে যুক্ত করুন</small></span>
                      </button>
                    );
                  }
                  const needsVideo = videoOnly(p) && !video;
                  const missing = chosen.length - there.length;
                  return (
                    <button
                      type="button"
                      key={p}
                      role="switch"
                      aria-checked={has(p)}
                      disabled={needsVideo}
                      onClick={() => setOff((l) => toggle(l, p))}
                    >
                      <PlatformIcon platform={p} size={32} />
                      <span className="grow">
                        {platformName[p]}
                        <small>
                          {needsVideo
                            ? 'ভিডিও দিলে চালু হবে'
                            : missing > 0
                            ? `${bn(missing)}টি ব্র্যান্ডে যুক্ত নেই`
                            : p === 'tiktok'
                            ? 'ড্রাফট হয়ে যাবে'
                            : there.map((c) => c.name).join(', ')}
                        </small>
                      </span>
                      <i className="switch" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card">
            <h2><b>{bn(3)}</b> ছবি বা ভিডিও, আর ক্যাপশন</h2>
            <Images paths={media} remove={(path) => setMedia((l) => l.filter((x) => x !== path))} />
            {!video && media.length < 10 && (
              <label className={`drop${media.length ? ' small' : ''}`}>
                <Icon name="media" size={26} />
                <span>{busy || (media.length ? 'আরও ছবি দিন' : 'ছবি বা ভিডিও দিন')}</span>
                {!media.length && <small>ছবি ১০টা পর্যন্ত, অথবা একটা MP4 ভিডিও (৫০ MB)</small>}
                <input type="file" accept="image/jpeg,image/png,video/mp4" multiple disabled={!!busy} onChange={upload} />
              </label>
            )}
            <textarea
              rows={5}
              aria-label="ক্যাপশন"
              placeholder="ক্যাপশন লিখুন…"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
            {telegram && content.length > limit && <small className="over">{bn(content.length)} / {bn(limit)} অক্ষর</small>}
            {youtube && (
              <details>
                <summary>YouTube-এর শিরোনাম: {shownTitle || 'দেওয়া হয়নি'}</summary>
                <div className="stack">
                  <label>
                    শিরোনাম
                    <input
                      maxLength={100}
                      placeholder={firstLine(content)}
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
                </div>
              </details>
            )}
          </section>

          <section className="card">
            <h2><b>{bn(4)}</b> কখন যাবে?</h2>
            <div className="either">
              <button type="button" aria-pressed={!later} onClick={() => setLater(false)}>এখনই</button>
              <button type="button" aria-pressed={later} onClick={() => setLater(true)}>পরে</button>
            </div>
            {later && (
              <input type="datetime-local" aria-label="সময়" value={when} onChange={(e) => setWhen(e.target.value)} />
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary wide" disabled={!!busy}>
              {busy || (later ? (post ? 'বদল সেভ করুন' : 'শিডিউল করুন') : 'পোস্ট করুন')}
            </button>
          </section>
        </form>
        <Preview channels={picked} title={shownTitle} content={content} media={media} />
      </div>
      <dialog ref={dialog} aria-labelledby="ask-title">
        <h2 id="ask-title">এখনই {bn(picked.length)} জায়গায় যাবে</h2>
        <ul className="targets">
          {picked.map((c) => (
            <li key={c.id} className="who">
              <PlatformIcon platform={c.platform} size={32} />
              <span className="grow">{platformName[c.platform]} <small>{c.name}</small></span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="primary wide"
          onClick={() => {
            dialog.current?.close();
            save(true);
          }}
        >
          হ্যাঁ, পোস্ট করুন
        </button>
        <button type="button" className="wide" autoFocus onClick={() => dialog.current?.close()}>ফিরে যান</button>
      </dialog>
    </>
  );
};
