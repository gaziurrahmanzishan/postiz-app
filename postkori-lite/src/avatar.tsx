import { useState } from 'react';
import { Brand, Channel } from './lib';

const colours = ['#0f5c33', '#1f6f8b', '#a3341f', '#6b3fa0', '#8a5a00', '#37474f'];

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

export const BrandAvatar = ({ brand, channels, size }: { brand: Brand; channels: Channel[]; size?: number }) => {
  const page = channels.find((c) => c.brand_id === brand.id && c.platform === 'facebook');
  return (
    <Avatar
      key={page?.external_id}
      channel={{ platform: 'facebook', name: brand.name, external_id: page?.external_id || '' }}
      size={size}
    />
  );
};
