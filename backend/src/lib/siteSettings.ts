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
    proration: {
      reducedFromDay: Math.round(num(m[SETTING_KEYS.prorationReducedFromDay])),
      officeFromDay: Math.round(num(m[SETTING_KEYS.prorationOfficeFromDay])),
      percent: Math.round(num(m[SETTING_KEYS.prorationPercent])),
    },
  };
}
