import { createClient } from '@supabase/supabase-js';
import './login';

// Read before the client starts, it takes the values of an email link out of the address
const link = new URLSearchParams(location.hash.slice(1));
export const cameToReset = link.get('type') === 'recovery';
export const linkExpired = link.has('error_code');

export const db = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
);

export type Platform = 'telegram' | 'facebook' | 'youtube' | 'tiktok';
export type Channel = {
  id: string;
  platform: Platform;
  name: string;
  username: string | null;
  external_id: string;
  brand_id: string | null;
};
export type Brand = { id: string; name: string };
export type Target = {
  id: string;
  channel_id: string | null;
  channel_name: string;
  platform: Platform;
  status: 'pending' | 'publishing' | 'published' | 'failed';
  attempts: number;
  url: string | null;
  error: string | null;
};
export type Post = {
  id: string;
  content: string;
  media: string[];
  options: { title?: string; privacy?: string; kids?: boolean };
  scheduled_at: string;
  postkori_targets: Target[];
};

export const platformName: Record<Platform, string> = {
  telegram: 'Telegram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  tiktok: 'TikTok',
};
export const platforms = ['facebook', 'youtube', 'tiktok', 'telegram'] as const;
// These two take nothing but a video
export const videoOnly = (p: Platform) => p === 'youtube' || p === 'tiktok';
export const isVideo = (path = '') => path.endsWith('.mp4');

const messages: Record<string, string> = {
  not_allowed: 'এই অ্যাকাউন্টের PostKori ব্যবহারের অনুমতি নেই।',
  missing_time: 'পোস্টের সময় দিন।',
  empty_post: 'কিছু লিখুন, অথবা একটা ছবি দিন।',
  bad_media: 'ছবিতে সমস্যা আছে। সরিয়ে আবার যোগ করুন।',
  bad_channels: 'অন্তত একটা চ্যানেল বেছে নিন।',
  already_sent: 'পোস্টটা পাঠানো শুরু হয়ে গেছে, তাই আর বদলানো যাবে না।',
  publishing_now: 'এই মুহূর্তে পোস্ট পাঠানো হচ্ছে। একটু পরে আবার চেষ্টা করুন।',
  not_found: 'এটা আর নেই। পাতাটা রিফ্রেশ করুন।',
  bad_token: 'টোকেনটা কাজ করছে না। পুরোটা ঠিকমতো কপি হয়েছে কি না দেখুন।',
  bad_code: 'কোডে সমস্যা হয়েছে। পাতাটা রিফ্রেশ করুন।',
  bot_busy: 'এই বট অন্য জায়গায় চালু আছে। সেটা বন্ধ করে আবার চেষ্টা করুন।',
  code_not_found: 'কোডটা এখনো পাওয়া যায়নি। বট চ্যানেলের অ্যাডমিন হওয়ার পরে কোডটা পাঠিয়েছেন কি না দেখুন।',
  bot_cannot_post: 'বটের পোস্ট করার অনুমতি নেই। অ্যাডমিন সেটিংসে "Post Messages" চালু করুন।',
  no_pages: 'এই টোকেন দিয়ে কোনো Facebook পেজ পাওয়া যায়নি।',
  media_missing: 'ছবি বা ভিডিওটা পাওয়া যায়নি।',
  one_video: 'এক পোস্টে একটা ভিডিও দেওয়া যায়, সঙ্গে ছবি দেওয়া যায় না।',
  video_needed: 'YouTube আর TikTok-এ পাঠাতে একটা ভিডিও লাগবে।',
  title_needed: 'YouTube-এর জন্য একটা শিরোনাম দিন, সর্বোচ্চ ১০০ অক্ষর।',
  bad_app: 'Client ID বা Client secret ঠিক নেই। দুটোই আবার কপি করে দিন।',
  login_failed: 'লগইন শেষ করা যায়নি। আবার চেষ্টা করুন।',
  permission_missing: 'ভিডিও আপলোডের অনুমতি দেওয়া হয়নি। আবার যুক্ত করুন, আর সব অনুমতিতে টিক দিন।',
  no_youtube_channel: 'এই Google অ্যাকাউন্টে কোনো YouTube চ্যানেল নেই।',
  youtube_api_off: 'Google Cloud-এ "YouTube Data API v3" চালু করা হয়নি। চালু করে আবার চেষ্টা করুন।',
  youtube_limit: 'YouTube-এর আজকের আপলোডের সীমা শেষ। কাল আবার পাঠান।',
  tiktok_pending: 'TikTok-এ আগের ড্রাফট জমে আছে। TikTok অ্যাপে সেগুলো পোস্ট করে বা মুছে আবার পাঠান।',
  reconnect: 'এই চ্যানেলের সংযোগের মেয়াদ শেষ। "ব্র্যান্ড" পাতা থেকে আবার যুক্ত করুন।',
  unknown_result: 'পোস্টটা গেছে কি না নিশ্চিত হওয়া যায়নি। আবার পাঠানোর আগে চ্যানেলটা দেখে নিন।',
  brand_name: 'ব্র্যান্ডের একটা নাম দিন, সর্বোচ্চ ৮০ অক্ষর।',
  brand_not_empty: 'আগে এই ব্র্যান্ডের সব প্ল্যাটফর্ম সরান, তারপর ব্র্যান্ডটা মুছুন।',
  slot_taken: 'এই ব্র্যান্ডে আগে থেকেই অন্য একটা অ্যাকাউন্ট যুক্ত আছে। আগে সেটা সরান, অথবা ঠিক অ্যাকাউন্ট দিয়ে লগইন করুন।',
  try_again: 'সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
};
// Our own codes get a Bangla text, a platform's own reason is shown as it came
export const explain = (code: string) => messages[code] || code;
export const explainOr = (code: string) => messages[code] || messages.try_again;

export async function rpc(name: string, args: Record<string, unknown>) {
  const { error } = await db.rpc(name, args);
  return error ? explainOr(error.message) : null;
}

const digits = '০১২৩৪৫৬৭৮৯';
export const bn = (n: number | string) => String(n).replace(/\d/g, (d) => digits[+d]);
export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });
export const dayTitle = (d: Date) =>
  d.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long' });
export const monthTitle = (d: Date) => d.toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });
export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const two = (n: number) => String(n).padStart(2, '0');
// The value a datetime-local input wants, in the time of this device
export const inputTime = (d: Date) =>
  `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
export const postTitle = (p: Post) =>
  p.content.trim().split('\n')[0] || p.options.title || (isVideo(p.media[0]) ? 'ভিডিও' : 'ছবি');
export const editable = (p: Post) => p.postkori_targets.every((t) => t.status === 'pending' && !t.attempts);
