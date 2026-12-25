export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { brandName } from '@gitroom/helpers/utils/brand';
import {
  LegalPage,
  LegalText,
} from '@gitroom/frontend/components/legal/legal.page';

export const metadata: Metadata = {
  title: `${brandName} Privacy Policy`,
  description: '',
};

const bn: LegalText = {
  title: 'গোপনীয়তা নীতি',
  updated: 'সর্বশেষ আপডেট: ২৪ ডিসেম্বর ২০২৬',
  contact: 'যোগাযোগ:',
  sections: [
    {
      title: 'আমরা যেসব তথ্য রাখি',
      items: [
        'অ্যাকাউন্টের তথ্য: ইমেইল, নাম, কোম্পানি বা পেজের নাম, টাইমজোন এবং পাসওয়ার্ড। পাসওয়ার্ড সরাসরি নয়, হ্যাশ করে রাখা হয়।',
        'লগইনের তথ্য: আইপি ঠিকানা ও ব্রাউজারের ধরন।',
        'সংযুক্ত সোশ্যাল অ্যাকাউন্টের তথ্য: অ্যাকাউন্ট বা পেজের নাম, আইডি, প্রোফাইল ছবি এবং ওই প্ল্যাটফর্মের দেওয়া অ্যাক্সেস টোকেন। অফিসিয়াল সংযোগে আমরা আপনার সোশ্যাল মিডিয়ার পাসওয়ার্ড দেখি না।',
        'আপনার কনটেন্ট: পোস্টের লেখা, ছবি, ভিডিও, পোস্টের সময়, মন্তব্য এবং পোস্টের ফলাফল।',
      ],
    },
    {
      title: 'তথ্য কেন ব্যবহার করি',
      items: [
        'আপনার নির্দেশমতো পোস্ট শিডিউল ও প্রকাশ করতে, পোস্টের ফলাফল দেখাতে, আপনাকে নোটিফিকেশন পাঠাতে এবং সেবাটি নিরাপদ রাখতে।',
        'আমরা আপনার তথ্য বিক্রি করি না এবং সোশ্যাল প্ল্যাটফর্ম থেকে পাওয়া তথ্য বিজ্ঞাপনে ব্যবহার করি না।',
      ],
    },
    {
      title: 'তথ্য কার কাছে যায়',
      items: [
        'আপনি যে প্ল্যাটফর্মে পোস্ট করেন (যেমন Facebook, Instagram, TikTok, YouTube), আপনার পোস্ট সেখানে পাঠানো হয়। এরপর ওই প্ল্যাটফর্মের নিজস্ব নীতি প্রযোজ্য।',
        'সার্ভার, ফাইল রাখা, ইমেইল পাঠানো ও পেমেন্টের জন্য আমরা অন্য সেবাদাতা ব্যবহার করতে পারি। কাজের জন্য যতটুকু দরকার, তারা শুধু ততটুকু তথ্য পায়।',
        'আপনি AI সুবিধা ব্যবহার করলে আপনার দেওয়া লেখা বা ছবি AI সেবাদাতার কাছে যায়।',
        'আইন অনুযায়ী বাধ্য হলে আমরা কর্তৃপক্ষকে তথ্য দিতে পারি।',
      ],
    },
    {
      title: 'Google ও YouTube',
      items: [
        `${brandName} YouTube API ব্যবহার করে। YouTube সংযুক্ত করলে আপনি YouTube-এর শর্তও মেনে নিচ্ছেন: https://www.youtube.com/t/terms । Google-এর গোপনীয়তা নীতি: https://policies.google.com/privacy`,
        'Google API থেকে পাওয়া তথ্যের ব্যবহার Google API Services User Data Policy এবং এর Limited Use শর্ত মেনে চলে: https://developers.google.com/terms/api-services-user-data-policy',
        'আপনি যেকোনো সময় এখান থেকে অনুমতি বাতিল করতে পারেন: https://myaccount.google.com/permissions',
      ],
    },
    {
      title: 'কুকি',
      items: [
        'লগইন অবস্থা ও আপনার বেছে নেওয়া ভাষা মনে রাখতে আমরা কুকি ব্যবহার করি।',
      ],
    },
    {
      title: 'তথ্য মুছে ফেলা',
      items: [
        'কোনো চ্যানেল সরাতে ক্যালেন্ডার থেকে চ্যানেলের মেনু খুলে "চ্যানেল মুছে ফেলুন" বাছুন।',
        'পুরো অ্যাকাউন্ট মুছতে সেটিংস থেকে "অ্যাকাউন্ট মুছে ফেলুন" বাছুন। তখন আপনার চ্যানেল ও পোস্ট সরিয়ে ফেলা হয় এবং আপনার পরিচয়ের তথ্য মুছে বা হ্যাশ করে দেওয়া হয়।',
        'সোশ্যাল প্ল্যাটফর্মে আগে প্রকাশ হওয়া পোস্ট এতে মুছবে না, সেগুলো ওই প্ল্যাটফর্ম থেকে মুছতে হবে।',
      ],
    },
    {
      title: 'শিশুদের তথ্য',
      items: ['সেবাটি ১৩ বছরের কম বয়সীদের জন্য নয়।'],
    },
    {
      title: 'নীতির পরিবর্তন',
      items: ['এই নীতি বদলালে এই পেজে নতুন তারিখসহ জানানো হবে।'],
    },
  ],
};

const en: LegalText = {
  title: 'Privacy Policy',
  updated: 'Last updated: December 24, 2026',
  contact: 'Contact:',
  sections: [
    {
      title: 'What we store',
      items: [
        'Account details: email, name, company or page name, timezone and password. The password is stored hashed, never as plain text.',
        'Sign-in details: IP address and browser type.',
        'Connected social accounts: the account or page name, ID, profile picture and the access tokens issued by the platform. With official connections we never see your social media password.',
        'Your content: post texts, pictures, videos, posting times, comments and post results.',
      ],
    },
    {
      title: 'Why we use it',
      items: [
        'To schedule and publish posts as you ask, show their results, send you notifications and keep the service secure.',
        'We do not sell your data, and we do not use data received from social platforms for advertising.',
      ],
    },
    {
      title: 'Who receives it',
      items: [
        'Your posts are sent to the platforms you choose (such as Facebook, Instagram, TikTok and YouTube), where their own policies apply.',
        'We may use other providers for hosting, file storage, email and payments. They receive only what they need for that work.',
        'When you use an AI feature, the text or pictures you give it are sent to an AI provider.',
        'We may share data with authorities when the law requires it.',
      ],
    },
    {
      title: 'Google and YouTube',
      items: [
        `${brandName} uses the YouTube API Services. By connecting YouTube you also agree to the YouTube Terms of Service: https://www.youtube.com/t/terms. Google Privacy Policy: https://policies.google.com/privacy`,
        'Our use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements: https://developers.google.com/terms/api-services-user-data-policy',
        'You can revoke access at any time: https://myaccount.google.com/permissions',
      ],
    },
    {
      title: 'Cookies',
      items: [
        'We use cookies to keep you signed in and to remember your language.',
      ],
    },
    {
      title: 'Deleting your data',
      items: [
        'To remove a channel, open its menu in the calendar and choose "Delete Channel".',
        'To delete your whole account, choose "Delete your account" in the settings. Your channels and posts are removed, and the details that identify you are erased or hashed.',
        'Posts already published stay on the social platforms and have to be deleted there.',
      ],
    },
    {
      title: 'Children',
      items: ['The service is not meant for children under 13.'],
    },
    {
      title: 'Changes',
      items: [
        'When this policy changes, it is published on this page with a new date.',
      ],
    },
  ],
};

export default async function Page() {
  return <LegalPage bn={bn} en={en} />;
}
