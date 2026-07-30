import thPulled from './i18n/dictionaries/th.json';
import enPulled from './i18n/dictionaries/en.json';
import vnPulled from './i18n/dictionaries/vn.json';
import phPulled from './i18n/dictionaries/ph.json';
import jaPulled from './i18n/dictionaries/ja.json';
import esPulled from './i18n/dictionaries/es.json';
import ptPulled from './i18n/dictionaries/pt.json';
import zhPulled from './i18n/dictionaries/zh.json';
import zhTwPulled from './i18n/dictionaries/zh-tw.json';
import koPulled from './i18n/dictionaries/ko.json';

/**
 * Locale routing and copy, matching the live site's URL shape.
 *
 * khuiai.com serves every page under a locale segment — /th, /th/about,
 * /th/explore, /th/terms-and-policy, /th/character/{id} — across ten locales, with
 * a sitemap index and hreflang alternates. This file is the single source for that
 * list so routing, metadata and the sitemap cannot drift apart.
 *
 * Only th and en are translated here. The other eight locales resolve to English
 * so their URLs work and are indexable, but they still need real translations —
 * they are deliberately not machine-translated in code.
 */

export const LOCALES = ['th', 'en', 'vn', 'ph', 'ja', 'es', 'pt', 'zh', 'zh-tw', 'ko'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'th';

/** Locales whose copy below is written, rather than falling back to English. */
export const TRANSLATED_LOCALES: Locale[] = ['th', 'en'];

/** `lang` / `hreflang` attribute for a locale — the segment is not always valid BCP 47. */
export const HTML_LANG: Record<Locale, string> = {
  th: 'th-TH',
  en: 'en',
  vn: 'vi-VN',
  ph: 'fil-PH',
  ja: 'ja-JP',
  es: 'es',
  pt: 'pt',
  zh: 'zh-CN',
  'zh-tw': 'zh-TW',
  ko: 'ko-KR',
};

export const LOCALE_LABELS: Record<Locale, { flag: string; short: string; name: string }> = {
  th: { flag: '🇹🇭', short: 'TH', name: 'ไทย' },
  en: { flag: '🇬🇧', short: 'EN', name: 'English' },
  vn: { flag: '🇻🇳', short: 'VN', name: 'Tiếng Việt' },
  ph: { flag: '🇵🇭', short: 'PH', name: 'Filipino' },
  ja: { flag: '🇯🇵', short: 'JA', name: '日本語' },
  es: { flag: '🇪🇸', short: 'ES', name: 'Español' },
  pt: { flag: '🇵🇹', short: 'PT', name: 'Português' },
  zh: { flag: '🇨🇳', short: 'ZH', name: '简体中文' },
  'zh-tw': { flag: '🇹🇼', short: 'TW', name: '繁體中文' },
  ko: { flag: '🇰🇷', short: 'KO', name: '한국어' },
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

type Dictionary = {
  siteTitle: string;
  siteDescription: string;
  chatNow: string;
  signIn: string;
  exploreHeadline: (count: string) => string;
  exploreSubhead: string;
  charactersSection: string;
  aboutTitle: string;
  aboutHeading: string;
  aboutBody: string[];
  termsTitle: string;
  termsHeading: string;
  characterTitleSuffix: string;
  chatsLabel: string;
  conversationsLabel: string;
  prevBanner: string;
  nextBanner: string;
  goToBanner: (n: number) => string;
  bannerNav: string;
  notFound: string;
  /** The combined sign-in / sign-up page at /{locale}/auth. */
  authTitle: string;
  authHeading: string;
  authSubhead: string;
  signUp: string;
  emailLabel: string;
  passwordLabel: string;
  displayNameLabel: string;
  authSwitchToSignUp: string;
  authSwitchToSignIn: string;
  authSubmitting: string;
  authGenericError: string;
};

const th: Dictionary = {
  siteTitle: 'Khui AI - แชทบอทบทบาทสมมติภาษาไทย | AI เพื่อนคุยที่เข้าใจคุณ',
  siteDescription: 'สร้างตัวละคร คุยกับ AI และสำรวจโลกแห่งจินตนาการไร้ขีดจำกัด',
  chatNow: 'คุยเลย',
  signIn: 'เข้าสู่ระบบ',
  exploreHeadline: count => `มากกว่า ${count} ตัวละคร ให้คุณเลือกคุยอย่างจุใจ`,
  exploreSubhead: 'สร้างตัวละคร คุยกับ AI และสำรวจโลกแห่งจินตนาการไร้ขีดจำกัด',
  charactersSection: 'ตัวละครบน Khui AI',
  aboutTitle: 'เกี่ยวกับ Khui AI - แชทบอทภาษาไทยสำหรับบทบาทสมมติ | Khui AI - แชทบอทภาษาไทย',
  aboutHeading: 'เกี่ยวกับ Khui AI',
  aboutBody: [
    'Khui AI คือแพลตฟอร์มแชทบทบาทสมมติภาษาไทย ที่ให้คุณคุยกับตัวละคร AI ได้อย่างเป็นธรรมชาติ',
    'เลือกจากตัวละครที่ครีเอเตอร์สร้างไว้ หรือสร้างตัวละครของคุณเองพร้อมกำหนดบุคลิกและเรื่องราวเบื้องหลัง',
    'มีระบบเหรียญ เช็คอินรายวัน ภารกิจ และการส่งของขวัญให้ตัวละครที่คุณชอบ',
  ],
  termsTitle: 'ข้อกำหนดและนโยบายความเป็นส่วนตัว | Khui AI',
  termsHeading: 'ข้อกำหนด & ความเป็นส่วนตัว',
  characterTitleSuffix: 'Khui AI - คุยเอไอ | Khui AI - แชทบอทภาษาไทย',
  chatsLabel: 'ข้อความ',
  conversationsLabel: 'ห้องแชท',
  prevBanner: 'แบนเนอร์ก่อนหน้า',
  nextBanner: 'แบนเนอร์ถัดไป',
  goToBanner: n => `ไปที่แบนเนอร์ ${n}`,
  bannerNav: 'การนำทางแบนเนอร์',
  notFound: 'ไม่พบตัวละครนี้',
  authTitle: 'เข้าสู่ระบบ / สมัครสมาชิก | Khui AI',
  authHeading: 'เข้าสู่ Khui AI',
  authSubhead: 'คุยกับตัวละคร AI ภาษาไทยได้ทันที',
  signUp: 'สมัครสมาชิกฟรี',
  emailLabel: 'อีเมล',
  passwordLabel: 'รหัสผ่าน',
  displayNameLabel: 'ชื่อที่ใช้แสดง',
  authSwitchToSignUp: 'ยังไม่มีบัญชี? สมัครสมาชิกฟรี',
  authSwitchToSignIn: 'มีบัญชีอยู่แล้ว? เข้าสู่ระบบ',
  authSubmitting: 'กำลังดำเนินการ...',
  authGenericError: 'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง',
};

const en: Dictionary = {
  siteTitle: 'Khui AI - Thai Roleplay Chatbot | An AI companion that gets you',
  siteDescription: 'Create characters, chat with AI, and explore a world of limitless imagination.',
  chatNow: 'Start chatting',
  signIn: 'Sign in',
  exploreHeadline: count => `More than ${count} characters to chat with`,
  exploreSubhead: 'Create characters, chat with AI, and explore a world of limitless imagination.',
  charactersSection: 'Characters on Khui AI',
  aboutTitle: 'About Khui AI - Thai roleplay chatbot | Khui AI',
  aboutHeading: 'About Khui AI',
  aboutBody: [
    'Khui AI is a Thai-language roleplay chat platform where you talk to AI characters that feel natural.',
    'Pick from characters made by creators, or build your own with its own personality and backstory.',
    'Coins, daily check-ins, missions and gifting let you support the characters you love.',
  ],
  termsTitle: 'Terms and Privacy Policy | Khui AI',
  termsHeading: 'Terms & Privacy',
  characterTitleSuffix: 'Khui AI',
  chatsLabel: 'messages',
  conversationsLabel: 'chats',
  prevBanner: 'Previous banner',
  nextBanner: 'Next banner',
  goToBanner: n => `Go to banner ${n}`,
  bannerNav: 'Banner navigation',
  notFound: 'Character not found',
  authTitle: 'Sign in / Sign up | Khui AI',
  authHeading: 'Welcome to Khui AI',
  authSubhead: 'Start chatting with Thai AI characters right away.',
  signUp: 'Sign up free',
  emailLabel: 'Email',
  passwordLabel: 'Password',
  displayNameLabel: 'Display name',
  authSwitchToSignUp: 'No account yet? Sign up free',
  authSwitchToSignIn: 'Already have an account? Sign in',
  authSubmitting: 'Working...',
  authGenericError: 'That did not work. Please try again.',
};

const DICTIONARIES: Partial<Record<Locale, Dictionary>> = { th, en };

/**
 * Translations pulled from the live site by scripts/pull-i18n-dictionaries.mjs, keyed
 * as the site keys them. They cover far more ground than the handful of fields this
 * app currently renders, so only the fields with a confident counterpart are mapped —
 * guessing at the rest would put the wrong words on screen.
 *
 * Everything unmapped still falls back to English for the eight locales without
 * written copy here, which is visible rather than silently wrong.
 */
const PULLED: Partial<Record<Locale, Record<string, string>>> = {
  th: thPulled,
  en: enPulled,
  vn: vnPulled,
  ph: phPulled,
  ja: jaPulled,
  es: esPulled,
  pt: ptPulled,
  zh: zhPulled,
  'zh-tw': zhTwPulled,
  ko: koPulled,
};

/** Dictionary field <- key used by the live site. */
const PULLED_FIELDS: Partial<Record<keyof Dictionary, string>> = {
  signIn: 'login',
  chatNow: 'startChatButton',
};

export function getDictionary(locale: Locale): Dictionary {
  const base = DICTIONARIES[locale] ?? en;
  const pulled = PULLED[locale];
  if (!pulled) return base;

  const overrides: Partial<Dictionary> = {};
  for (const [field, key] of Object.entries(PULLED_FIELDS) as [keyof Dictionary, string][]) {
    const value = pulled[key];
    // "$undefined" appears in the payload where the site had no value for a key.
    if (typeof value === 'string' && value && value !== '$undefined') {
      (overrides as Record<string, string>)[field] = value;
    }
  }
  return { ...base, ...overrides };
}

/** Every locale that now renders at least one string in its own language. */
export function localisedFieldCount(locale: Locale): number {
  const pulled = PULLED[locale];
  if (!pulled) return 0;
  return Object.values(PULLED_FIELDS).filter(key => key && pulled[key] && pulled[key] !== '$undefined').length;
}

/** 305012 -> "305k", 3120000 -> "3.1m" — the compact form the cards use. */
export function compactNumber(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${m >= 10 ? Math.round(m) : Math.round(m * 10) / 10}m`;
  }
  if (value >= 1_000) {
    const k = value / 1_000;
    return `${k >= 100 ? Math.round(k) : Math.round(k * 10) / 10}k`;
  }
  return String(value);
}

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.khuiai.com';

/** hreflang alternates for a path such as '/about' (leading slash, no locale). */
export function alternateLanguages(path: string): Record<string, string> {
  const suffix = path === '/' ? '' : path;
  return Object.fromEntries(LOCALES.map(l => [HTML_LANG[l], `${SITE_URL}/${l}${suffix}`]));
}
