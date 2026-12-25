import { BrandAvatar } from './avatar';
import { brandOf, Status, worst } from './calendar';
import { Icon, PlatformIcon } from './icons';
import { bn, Brand, Channel, dayTitle, Post, postTitle, sameDay, time } from './lib';

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 5 ? 'শুভ রাত্রি' : hour < 12 ? 'শুভ সকাল' : hour < 16 ? 'শুভ দুপুর' : hour < 19 ? 'শুভ বিকেল' : 'শুভ সন্ধ্যা';
};
const when = (iso: string) => {
  const at = new Date(iso);
  return `${sameDay(at, new Date()) ? 'আজ' : dayTitle(at)}, ${time(iso)}`;
};

export const Start = ({
  posts,
  brands,
  channels,
  write,
  addBrand,
  show,
}: {
  posts: Post[];
  brands: Brand[];
  channels: Channel[];
  write: (brand: string) => void;
  addBrand: () => void;
  show: (at: Date) => void;
}) => {
  const now = new Date();
  const month = posts.filter((p) => new Date(p.scheduled_at).getMonth() === now.getMonth());
  const count = (status: Status) => month.filter((p) => worst(p) === status).length;
  const waiting = posts.filter((p) => worst(p) === 'pending' && new Date(p.scheduled_at) > now);
  const next = waiting[0];
  const latest = posts.filter((p) => new Date(p.scheduled_at) <= now).slice(-5).reverse();
  return (
    <>
      <div className="hello">
        <p>{greeting()}</p>
        <h1>আজ কী পোস্ট করবেন?</h1>
      </div>

      <section className="hero">
        <small>পরের পোস্ট</small>
        {next ? (
          <>
            <strong className="big">{when(next.scheduled_at)}</strong>
            <p>{brandOf(next, brands, channels)?.name}: {postTitle(next)}</p>
            <button onClick={() => show(new Date(next.scheduled_at))}>দেখুন</button>
          </>
        ) : (
          <>
            <strong className="big">কোনো পোস্ট অপেক্ষায় নেই</strong>
            <button onClick={() => write('')}>পোস্ট বানান</button>
          </>
        )}
      </section>

      <section className="stack">
        <h2>কোন ব্র্যান্ডের জন্য?</h2>
        <div className="rounds">
          {brands.map((b) => (
            <button key={b.id} onClick={() => write(b.id)}>
              <BrandAvatar brand={b} channels={channels} size={60} />
              <span>{b.name}</span>
            </button>
          ))}
          <button onClick={addBrand}>
            <i><Icon name="plus" size={26} /></i>
            <span>নতুন ব্র্যান্ড</span>
          </button>
        </div>
      </section>

      <section className="stack">
        <h2>এই মাসে</h2>
        <div className="tiles">
          <div><span>পাঠানো হয়েছে</span><strong className="good">{bn(count('published'))}</strong></div>
          <div><span>অপেক্ষায়</span><strong>{bn(count('pending') + count('publishing'))}</strong></div>
          <div><span>যায়নি</span><strong className={count('failed') ? 'bad' : ''}>{bn(count('failed'))}</strong></div>
        </div>
      </section>

      <section className="stack">
        <h2>সাম্প্রতিক পোস্ট</h2>
        {!latest.length && <p className="hint">পোস্ট পাঠানো হলে এখানে দেখা যাবে।</p>}
        <div className="list">
          {latest.map((p) => {
            const brand = brandOf(p, brands, channels);
            return (
              <button key={p.id} onClick={() => show(new Date(p.scheduled_at))}>
                {brand && <BrandAvatar brand={brand} channels={channels} size={44} />}
                <span className="grow">
                  <strong>{postTitle(p)}</strong>
                  <small>{when(p.scheduled_at)}</small>
                </span>
                <span className="marks">
                  {p.postkori_targets.map((t) => (
                    <span key={t.id} className={t.status}><PlatformIcon platform={t.platform} size={22} /></span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
};
