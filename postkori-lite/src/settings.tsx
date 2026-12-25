import { FormEvent, useCallback, useEffect, useState } from 'react';
import { PlatformIcon } from './icons';
import { db, explainOr, platformName } from './lib';
import { LoginPlatform, redirectUri } from './login';

const guide: Record<LoginPlatform, { id: string; steps: string[] }> = {
  youtube: {
    id: 'Client ID',
    steps: [
      'console.cloud.google.com-এ একটা প্রজেক্ট খুলে "YouTube Data API v3" চালু করুন।',
      'Google Auth Platform-এ অ্যাপের নাম দিন, Audience-এ "External" বেছে "Publish app" চাপুন।',
      'Clients-এ "Web application" ধরনের একটা client বানান, আর নিচের ঠিকানাটা "Authorized redirect URIs"-এ দিন।',
    ],
  },
  tiktok: {
    id: 'Client key',
    steps: [
      'developers.tiktok.com-এ একটা অ্যাপ খুলে তার ভেতরে একটা Sandbox বানান।',
      'Sandbox-এ "Login Kit" আর "Content Posting API" যোগ করুন, scope-এ "video.upload" রাখুন, আর নিচের ঠিকানাটা "Redirect URI"-তে দিন।',
      'Sandbox settings-এর "Target users"-এ প্রতিটা ব্র্যান্ডের TikTok অ্যাকাউন্ট যোগ করুন।',
    ],
  },
};

// null when the app details were never saved, undefined until that is known
export const useClientId = (platform: LoginPlatform) => {
  const [clientId, setClientId] = useState<string | null | undefined>(undefined);
  const load = useCallback(async () => {
    const { data } = await db.from('postkori_apps').select('client_id').eq('platform', platform);
    if (data) setClientId(data[0]?.client_id || null);
  }, [platform]);
  useEffect(() => {
    load();
  }, [load]);
  return { clientId, load };
};

export const AppForm = ({ platform, saved }: { platform: LoginPlatform; saved: () => void }) => {
  const { id, steps } = guide[platform];
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    const { data, error } = await db.functions.invoke('postkori-connect', {
      body: { platform, client_id: form.get('client_id'), client_secret: form.get('client_secret') },
    });
    setBusy(false);
    if (error || data.error) return setError(explainOr(data?.error));
    saved();
  };
  return (
    <form className="stack" onSubmit={save}>
      <ol>
        {steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <div className="row">
        <code>{redirectUri}</code>
        <button type="button" onClick={() => navigator.clipboard.writeText(redirectUri)}>কপি</button>
      </div>
      <label>
        {id}
        <input name="client_id" autoComplete="off" required />
      </label>
      <label>
        Client secret
        <input name="client_secret" type="password" autoComplete="off" required />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'রাখছি…' : 'সেভ করুন'}</button>
    </form>
  );
};

const AppCard = ({ platform }: { platform: LoginPlatform }) => {
  const { clientId, load } = useClientId(platform);
  const [open, setOpen] = useState(false);
  return (
    <section className="card">
      <div className="who">
        <PlatformIcon platform={platform} size={40} />
        <span className="grow">
          <strong>{platformName[platform]} অ্যাপ</strong>
          <small>{clientId === undefined ? '' : clientId ? 'সেভ করা আছে' : 'একবার বানাতে হবে, তারপর সব ব্র্যান্ডে চলবে'}</small>
        </span>
        <button onClick={() => setOpen(!open)}>{open ? 'বন্ধ করুন' : clientId ? 'বদলান' : 'শুরু করুন'}</button>
      </div>
      {open && (
        <AppForm
          platform={platform}
          saved={() => {
            setOpen(false);
            load();
          }}
        />
      )}
    </section>
  );
};

export const Settings = () => (
  <div className="stack narrow">
    <h1>সেটিংস</h1>
    <AppCard platform="youtube" />
    <AppCard platform="tiktok" />
    <section className="card">
      <a href="/privacy.html">গোপনীয়তা নীতি</a>
      <button className="danger" onClick={() => db.auth.signOut()}>বের হোন</button>
    </section>
  </div>
);
