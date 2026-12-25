import { useState } from 'react';
import { Channel } from './lib';

const colours = ['#0047b2', '#007a3d', '#a3341f', '#6b3fa0', '#8a5a00', '#0b6b75'];

export const Avatar = ({ channel, size = 28 }: { channel: Pick<Channel, 'platform' | 'name' | 'external_id'>; size?: number }) => {
  const [broken, setBroken] = useState(false);
  const { platform, name, external_id } = channel;
  const sum = [...name].reduce((n, c) => n + c.codePointAt(0)!, 0);
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.45, background: colours[sum % colours.length] }} aria-hidden="true">
      {platform === 'facebook' && external_id && !broken ? (
        // Facebook serves the picture of a page to anyone who has its id
        <img
          src={`https://graph.facebook.com/${external_id}/picture?width=${size * 2}&height=${size * 2}`}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        [...name.trim()][0]
      )}
    </span>
  );
};
