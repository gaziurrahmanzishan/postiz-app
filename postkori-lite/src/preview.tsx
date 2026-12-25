import { useState } from 'react';
import { Avatar } from './avatar';
import { useImageUrls } from './calendar';
import { PlatformIcon } from './icons';
import { bn, Channel, isVideo, Platform, platformName } from './lib';

export const Preview = ({
  channels,
  title,
  content,
  media,
}: {
  channels: Channel[];
  title: string;
  content: string;
  media: string[];
}) => {
  const urls = useImageUrls(media);
  const [wanted, setWanted] = useState<Platform>('facebook');
  const platforms = (['facebook', 'telegram', 'youtube', 'tiktok'] as const).filter((p) => channels.some((c) => c.platform === p));
  const platform = platforms.includes(wanted) ? wanted : platforms[0];
  const channel = channels.find((c) => c.platform === platform);
  // Facebook shows five at most and counts the rest, Telegram shows them all
  const shown = platform === 'facebook' ? media.slice(0, 5) : media;
  return (
    <section className="card preview">
      <div className="row between">
        <h2>প্রিভিউ</h2>
        {platforms.length > 1 && (
          <div className="row">
            {platforms.map((p) => (
              <button type="button" key={p} className="round" aria-label={platformName[p]} aria-pressed={p === platform} onClick={() => setWanted(p)}>
                <PlatformIcon platform={p} />
              </button>
            ))}
          </div>
        )}
      </div>
      {!channel || (!content.trim() && !media.length) ? (
        <p className="hint">{channel ? 'লেখা বা ছবি দিলে এখানে দেখা যাবে।' : 'ব্র্যান্ড বাছলে এখানে দেখা যাবে।'}</p>
      ) : (
        <div className={`mock ${platform}`}>
          <div className="row mock-head">
            <Avatar key={channel.id} channel={channel} size={38} />
            <div>
              <strong>{channel.name}</strong>
              {platform === 'facebook' && <small>এইমাত্র</small>}
            </div>
          </div>
          {platform === 'youtube' && title && <strong className="content">{title}</strong>}
          {platform === 'facebook' && content.trim() && <p className="content">{content}</p>}
          {shown.length > 0 && (
            <div className={`mosaic n${Math.min(shown.length, 5)}`}>
              {shown.map((path, i) => (
                <div key={path}>
                  {urls[path] &&
                    (isVideo(path) ? (
                      <video src={urls[path]} controls playsInline preload="metadata" />
                    ) : (
                      <img src={urls[path]} alt="" />
                    ))}
                  {i === shown.length - 1 && media.length > shown.length && <span>+{bn(media.length - shown.length)}</span>}
                </div>
              ))}
            </div>
          )}
          {(platform === 'telegram' || platform === 'youtube') && content.trim() && <p className="content">{content}</p>}
        </div>
      )}
      {platform === 'tiktok' && (
        <p className="hint">
          TikTok-এ ভিডিওটা ড্রাফট হয়ে যায়, লেখা যায় না। পাঠানোর পরে ক্যালেন্ডার থেকে ক্যাপশন কপি করে TikTok অ্যাপে বসাবেন।
        </p>
      )}
      <small>আসল পোস্ট সামান্য আলাদা দেখাতে পারে।</small>
    </section>
  );
};
