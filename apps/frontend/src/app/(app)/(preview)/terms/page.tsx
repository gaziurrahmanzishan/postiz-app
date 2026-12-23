export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { brandName } from '@gitroom/helpers/utils/brand';
import {
  LegalPage,
  LegalText,
} from '@gitroom/frontend/components/legal/legal.page';

export const metadata: Metadata = {
  title: `${brandName} Terms of Service`,
  description: '',
};

const bn: LegalText = {
  title: 'ব্যবহারের শর্তাবলি',
  updated: 'সর্বশেষ আপডেট: ২৪ ডিসেম্বর ২০২৬',
  contact: 'যোগাযোগ:',
  sections: [
    {
      title: 'সেবা',
      items: [
        `${brandName} দিয়ে আপনি এক জায়গা থেকে একাধিক সোশ্যাল মিডিয়ায় পোস্ট তৈরি, শিডিউল ও প্রকাশ করতে পারেন। সেবাটি ব্যবহার করলে আপনি এই শর্তগুলো মেনে নিচ্ছেন।`,
      ],
    },
    {
      title: 'আপনার অ্যাকাউন্ট',
      items: [
        'সঠিক তথ্য দিন এবং পাসওয়ার্ড গোপন রাখুন। আপনার অ্যাকাউন্ট থেকে যা করা হয়, তার দায়িত্ব আপনার।',
        'শুধু সেইসব সোশ্যাল অ্যাকাউন্ট সংযুক্ত করুন, যেগুলো পরিচালনার অধিকার আপনার আছে।',
      ],
    },
    {
      title: 'আপনার কনটেন্ট',
      items: [
        'আপনার কনটেন্টের মালিক আপনিই। আপনার নির্দেশমতো তা সংরক্ষণ ও প্রকাশ করার অনুমতি আপনি আমাদের দিচ্ছেন।',
        'কনটেন্ট প্রকাশের আইনি অধিকার আপনার থাকতে হবে। কপিরাইট, আইন ও প্রতিটি প্ল্যাটফর্মের নিয়ম মানার দায়িত্বও আপনার।',
      ],
    },
    {
      title: 'যা করা যাবে না',
      items: [
        'স্প্যাম, প্রতারণা, ভুয়া পরিচয়, ঘৃণা বা সহিংসতা ছড়ানো, অবৈধ কনটেন্ট প্রকাশ, অথবা সেবার নিরাপত্তা ভাঙার চেষ্টা।',
        'এসব করলে আমরা অ্যাকাউন্ট স্থগিত বা বন্ধ করতে পারি।',
      ],
    },
    {
      title: 'সোশ্যাল প্ল্যাটফর্ম',
      items: [
        'আমরা Facebook, TikTok, YouTube বা অন্য কোনো প্ল্যাটফর্মের অংশ নই। তাদের নিয়ম বা প্রযুক্তি বদলালে কিছু সুবিধা বদলাতে বা বন্ধ হতে পারে।',
        'YouTube ব্যবহার করলে YouTube-এর শর্তও প্রযোজ্য: https://www.youtube.com/t/terms',
      ],
    },
    {
      title: 'পেমেন্ট',
      items: [
        'পেইড প্ল্যান থাকলে তার দাম, মেয়াদ ও টাকা ফেরতের নিয়ম কেনার আগেই দেখানো হবে।',
      ],
    },
    {
      title: 'দায়ের সীমা',
      items: [
        'সেবাটি যেমন আছে তেমনভাবে দেওয়া হয়। এটি সবসময় বন্ধ না হয়ে বা ভুল ছাড়া চলবে, এমন নিশ্চয়তা আমরা দিই না। গুরুত্বপূর্ণ পোস্ট ঠিকমতো প্রকাশ হয়েছে কি না নিজে দেখে নিন।',
        'আইন যতটুকু অনুমতি দেয়, পোস্ট প্রকাশ না হওয়া বা দেরি হওয়ার কারণে পরোক্ষ ক্ষতির দায় আমরা নিই না।',
      ],
    },
    {
      title: 'সেবা বন্ধ করা',
      items: ['আপনি যেকোনো সময় সেটিংস থেকে অ্যাকাউন্ট মুছে ফেলতে পারেন।'],
    },
    {
      title: 'ওপেন সোর্স',
      items: [
        `${brandName} ওপেন সোর্স সফটওয়্যার Postiz-এর ওপর তৈরি এবং AGPL-3.0 লাইসেন্সে প্রকাশিত। সোর্স কোডের ক্ষেত্রে ওই লাইসেন্স প্রযোজ্য।`,
      ],
    },
    {
      title: 'আইন ও পরিবর্তন',
      items: [
        'এই শর্তগুলো বাংলাদেশের আইন অনুযায়ী চলবে।',
        'শর্ত বদলালে এই পেজে নতুন তারিখসহ জানানো হবে।',
      ],
    },
  ],
};

const en: LegalText = {
  title: 'Terms of Service',
  updated: 'Last updated: December 24, 2026',
  contact: 'Contact:',
  sections: [
    {
      title: 'The service',
      items: [
        `${brandName} lets you create, schedule and publish posts to several social media from one place. By using it you agree to these terms.`,
      ],
    },
    {
      title: 'Your account',
      items: [
        'Give correct details and keep your password secret. You are responsible for what is done from your account.',
        'Connect only social accounts you have the right to manage.',
      ],
    },
    {
      title: 'Your content',
      items: [
        'Your content stays yours. You allow us to store and publish it as you ask.',
        'You must have the legal right to publish it, and you are responsible for following copyright, the law and the rules of every platform.',
      ],
    },
    {
      title: 'What is not allowed',
      items: [
        'Spam, fraud, impersonation, spreading hate or violence, publishing illegal content, or trying to break the security of the service.',
        'We may suspend or close accounts that do this.',
      ],
    },
    {
      title: 'Social platforms',
      items: [
        'We are not part of Facebook, TikTok, YouTube or any other platform. When their rules or technology change, some features may change or stop.',
        'When you use YouTube, its terms apply too: https://www.youtube.com/t/terms',
      ],
    },
    {
      title: 'Payment',
      items: [
        'If there are paid plans, their price, period and refund rules are shown before you buy.',
      ],
    },
    {
      title: 'Limits of our responsibility',
      items: [
        'The service is provided as is. We do not promise that it always runs without interruptions or errors, so check yourself that important posts were published.',
        'As far as the law allows, we are not responsible for indirect losses caused by a post that was late or not published.',
      ],
    },
    {
      title: 'Leaving',
      items: ['You can delete your account from the settings at any time.'],
    },
    {
      title: 'Open source',
      items: [
        `${brandName} is built on the open source software Postiz and is published under the AGPL-3.0 license, which applies to the source code.`,
      ],
    },
    {
      title: 'Law and changes',
      items: [
        'These terms follow the laws of Bangladesh.',
        'When they change, they are published on this page with a new date.',
      ],
    },
  ],
};

export default async function Page() {
  return <LegalPage bn={bn} en={en} />;
}
