// Institution input data (name, contact, fees, slogan, social links,
// proration policy…) lives in the Setting table and is edited from the
// admin Settings page — never hardcoded here (user rule, 2026-12-13).
// This module only names the keys and shapes the stored values; the
// migration seeds every key with the current live value. A missing or
// blank key reads as '' / 0 — there is no code fallback value.
import { s, num } from './helpers';

export const SETTING_KEYS = {
  instituteName: 'প্রতিষ্ঠানের নাম',
  instituteNameEn: 'প্রতিষ্ঠানের ইংরেজি নাম',
  address: 'ঠিকানা',
  addressEn: 'প্রতিষ্ঠানের ইংরেজি ঠিকানা',
  phone: 'মোবাইল নম্বর',
  email: 'ইমেইল',
  session: 'শিক্ষাবর্ষ',
  slogan: 'স্লোগান',
  goalText: 'লক্ষ্য উদ্দেশ্য',
  // Institution head's message (প্রতিষ্ঠান প্রধানের বাণী) — shown on
  // the green-gold homepage template; blank hides the section.
  principalMessage: 'প্রতিষ্ঠান প্রধানের বাণী',
  // Principal name/title/address shown under the message on the
  // green-gold homepage (admin Settings). Blank name/title fall back
  // to the first director's name/role; a demo director name is never
  // shown. Blank address simply omits the address from the line.
  principalName: 'প্রিন্সিপালের নাম',
  principalTitle: 'প্রিন্সিপালের পদবি',
  principalAddress: 'প্রিন্সিপালের ঠিকানা',
  // Designed principal card image (প্রতিষ্ঠান প্রধানের কার্ড ছবি) —
  // the whole founder card as one designed picture (photo, headline,
  // name plate, slogan badge baked in), shown on the green-gold
  // homepage exactly as designed. Value is a path ('/principal-card.jpg')
  // or an uploaded data URL from admin Settings. Blank = the CSS
  // founder card is rebuilt from director photo/name/role instead.
  principalCardImage: 'প্রতিষ্ঠান প্রধানের কার্ড ছবি',
  // Institution logo (প্রতিষ্ঠানের লোগো) — header/footer/login logo
  // and favicon on THIS institution's domain. Value is a path
  // ('/qap-logo.webp') or an uploaded data URL from admin Settings.
  // Blank on a customer domain = neutral initial-letter placeholder
  // (never QAP's logo); blank on QAP's own domain = QAP's logo file.
  logoImage: 'প্রতিষ্ঠানের লোগো',
  // Homepage hero background image (হোমপেজের উপরের ছবি) — shown
  // behind the slogan on the green-gold homepage hero instead of
  // the plain green gradient. Value is an uploaded data URL from
  // admin Settings. Blank = the green gradient (QAP's own homepage
  // keeps its assembly photo either way — see NewHomepage).
  heroImage: 'হোমপেজের উপরের ছবি',
  // Online admission form fee (the ৳100 charged on top of the first
  // month). Distinct from the legacy 'ভর্তি ফি' setting (admissionFee),
  // which stays untouched.
  admissionFormFee: 'ভর্তি ফরম ফি',
  bkashNumber: 'বিকাশ সেন্ড মানি নম্বর',
  nagadNumber: 'নগদ সেন্ড মানি নম্বর',
  facebookUrl: 'ফেসবুক লিংক',
  instagramUrl: 'ইনস্টাগ্রাম লিংক',
  youtubeUrl: 'ইউটিউব লিংক',
  tiktokUrl: 'টিকটক লিংক',
  twitterUrl: 'টুইটার লিংক',
  mapLat: 'ম্যাপ অক্ষাংশ',
  mapLng: 'ম্যাপ দ্রাঘিমাংশ',
  // Google Maps location (ম্যাপ লোকেশন লিংক) — admin pastes a Google
  // Maps share link or plain "lat,lng" coordinates; the homepage map
  // embed + buttons use it. Blank = mapLat/mapLng pin, else address.
  mapLink: 'ম্যাপ লোকেশন লিংক',
  // Admission-month proration policy: from `reducedFromDay` the first
  // month costs `percent`% of the monthly fee; from `officeFromDay`
  // the office decides the amount at approval.
  prorationReducedFromDay: 'প্রোরেশন কম শুরুর দিন',
  prorationOfficeFromDay: 'প্রোরেশন অফিস শুরুর দিন',
  prorationPercent: 'প্রোরেশন শতাংশ',
} as const;

export interface ProrationConfig {
  reducedFromDay: number;
  officeFromDay: number;
  percent: number;
}

export interface SiteSettings {
  instituteName: string;
  instituteNameEn: string;
  address: string;
  addressEn: string;
  phone: string;
  email: string;
  session: string;
  slogan: string;
  goalText: string;
  principalMessage: string;
  principalName: string;
  principalTitle: string;
  principalAddress: string;
  principalCardImage: string;
  logoImage: string;
  heroImage: string;
  admissionFormFee: number;
  bkashNumber: string;
  nagadNumber: string;
  social: {
    facebook: string;
    instagram: string;
    youtube: string;
    tiktok: string;
    twitter: string;
  };
  mapLat: string;
  mapLng: string;
  mapLink: string;
  proration: ProrationConfig;
}

export function siteSettingsFromMap(m: Record<string, string>): SiteSettings {
  const get = (key: string) => s(m[key]);
  return {
    instituteName: get(SETTING_KEYS.instituteName),
    instituteNameEn: get(SETTING_KEYS.instituteNameEn),
    address: get(SETTING_KEYS.address),
    addressEn: get(SETTING_KEYS.addressEn),
    phone: get(SETTING_KEYS.phone),
    email: get(SETTING_KEYS.email),
    session: get(SETTING_KEYS.session),
    slogan: get(SETTING_KEYS.slogan),
    goalText: get(SETTING_KEYS.goalText),
    principalMessage: get(SETTING_KEYS.principalMessage),
    principalName: get(SETTING_KEYS.principalName),
    principalTitle: get(SETTING_KEYS.principalTitle),
    principalAddress: get(SETTING_KEYS.principalAddress),
    principalCardImage: get(SETTING_KEYS.principalCardImage),
    logoImage: get(SETTING_KEYS.logoImage),
    heroImage: get(SETTING_KEYS.heroImage),
    // 0 is a real value (free form) — never fall back to an amount.
    admissionFormFee: Math.max(0, Math.round(num(m[SETTING_KEYS.admissionFormFee]))),
    bkashNumber: get(SETTING_KEYS.bkashNumber),
    nagadNumber: get(SETTING_KEYS.nagadNumber),
    social: {
      facebook: get(SETTING_KEYS.facebookUrl),
      instagram: get(SETTING_KEYS.instagramUrl),
      youtube: get(SETTING_KEYS.youtubeUrl),
      tiktok: get(SETTING_KEYS.tiktokUrl),
      twitter: get(SETTING_KEYS.twitterUrl),
    },
    mapLat: get(SETTING_KEYS.mapLat),
    mapLng: get(SETTING_KEYS.mapLng),
    mapLink: get(SETTING_KEYS.mapLink),
    proration: {
      reducedFromDay: Math.round(num(m[SETTING_KEYS.prorationReducedFromDay])),
      officeFromDay: Math.round(num(m[SETTING_KEYS.prorationOfficeFromDay])),
      percent: Math.round(num(m[SETTING_KEYS.prorationPercent])),
    },
  };
}

// ---- New-class section template ----
// The default sections a newly added class gets (features, accordion,
// exclusive, FAQ, syllabus topics, payment info) live in this Setting
// row as JSON, seeded by the 20261213130000 migration with the texts
// that used to be hardcoded in routes/classDetails.ts. Edited from
// admin -> সেটিংস -> নতুন শ্রেণির ডিফল্ট লেখা. {instituteName} /
// {address} / {phone} inside a template text are filled from the site
// settings above when the rows are inserted for a new class, so the
// template itself carries no institution values. A missing/blank/
// malformed row parses to empty lists — a new class then simply starts
// with no section rows (the admin adds them from /class-customize).
export const CLASS_TEMPLATE_KEY = 'নতুন শ্রেণির ডিফল্ট লেখা';

export interface ClassTemplatePair {
  title: string;
  description: string;
}

export interface ClassTemplate {
  features: string[];
  featuresSsc: string[];
  accordion: ClassTemplatePair[];
  exclusive: ClassTemplatePair[];
  faq: { question: string; answer: string }[];
  syllabusTopics: string;
  paymentInfo: string;
}

export const EMPTY_CLASS_TEMPLATE: ClassTemplate = {
  features: [],
  featuresSsc: [],
  accordion: [],
  exclusive: [],
  faq: [],
  syllabusTopics: '',
  paymentInfo: '',
};

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => s(x)).filter(Boolean) : [];

const pairList = (v: unknown): ClassTemplatePair[] =>
  Array.isArray(v)
    ? v
        .map((x) => {
          const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
          return { title: s(o.title), description: s(o.description) };
        })
        .filter((p) => p.title)
    : [];

export function classTemplateFromMap(m: Record<string, string>): ClassTemplate {
  const raw = s(m[CLASS_TEMPLATE_KEY]);
  if (!raw) return { ...EMPTY_CLASS_TEMPLATE };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return { ...EMPTY_CLASS_TEMPLATE };
    return {
      features: strList(parsed.features),
      featuresSsc: strList(parsed.featuresSsc),
      accordion: pairList(parsed.accordion),
      exclusive: pairList(parsed.exclusive),
      faq: Array.isArray(parsed.faq)
        ? parsed.faq
            .map((x) => {
              const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
              return { question: s(o.question), answer: s(o.answer) };
            })
            .filter((p) => p.question)
        : [],
      syllabusTopics: s(parsed.syllabusTopics),
      paymentInfo: s(parsed.paymentInfo),
    };
  } catch {
    return { ...EMPTY_CLASS_TEMPLATE };
  }
}

// Fill {instituteName} / {address} / {phone} from the site settings.
export function fillTemplateTokens(text: string, site: SiteSettings): string {
  return text
    .replace(/\{instituteName\}/g, site.instituteName)
    .replace(/\{address\}/g, site.address)
    .replace(/\{phone\}/g, site.phone);
}
