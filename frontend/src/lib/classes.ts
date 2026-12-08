// Class detail content for the 6 public class pages (/class/[key]).
// Hardcoded fallback — the public class page shows these values when a
// class has no rows in the database (the admin edits them from
// /class-customize; the seeded rows in the migration match these exactly).
// Fees are the confirmed class fees (Five 500, Six 600, Seven 700,
// Eight 800, Nine 1000, Ten 1000).

export type ClassKey = 'five' | 'six' | 'seven' | 'eight' | 'nine' | 'ten';

export interface ClassDetailData {
  key: ClassKey;
  name: string;
  subjects: string;
  description: string;
  fee: number;
  group: string; // batch card on the coaching page
  paymentInfo: string;
  features: string[];
  accordion: { title: string; description: string }[];
  exclusive: { title: string; description: string }[];
  syllabus: { subject: string; topics: string }[];
  faq: { question: string; answer: string }[];
}

// Phase 2 section defaults — the hardcoded fallbacks the public class
// page shows when a class has no rows for a section (the same values the
// migration seeds, and the backend seeds for a newly added class).
export const DEFAULT_PAYMENT_INFO =
  'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।';

export const STD_ACCORDION: { title: string; description: string }[] = [
  { title: 'ক্লাসের পড়া ক্লাসেই শেষ', description: 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।' },
  { title: 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', description: 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।' },
  { title: 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', description: 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।' },
  { title: 'এক্সপার্ট টিচার প্যানেল', description: 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।' },
  { title: 'সাফল্যের ধারাবাহিকতা', description: 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।' },
];

export const STD_EXCLUSIVE: { title: string; description: string }[] = [
  { title: 'সাপ্তাহিক মডেল টেস্ট', description: 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।' },
  { title: 'বিশেষ সাজেশন', description: 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।' },
];

export const STD_FAQ: { question: string; answer: string }[] = [
  { question: 'ক্লাস কখন শুরু হবে?', answer: 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।' },
  { question: 'কোথায় ক্লাস করতে হবে?', answer: 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।' },
  { question: 'বেতন কীভাবে দেব?', answer: 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।' },
  { question: 'ভর্তি কীভাবে হব?', answer: 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।' },
];

export const DEFAULT_SYLLABUS_TOPICS = 'এই বিষয়ের সম্পূর্ণ সিলেবাস ধরে ক্লাস ও পরীক্ষা নেওয়া হয়।';

// "বাংলা, ইংরেজি, গণিত ও বিজ্ঞান" → [{subject:'বাংলা', topics:...}, ...].
// Used for the syllabus fallback of a class with no seeded syllabus rows
// (e.g. a newly added class before the admin edits it).
export const subjectsToSyllabus = (subjects: string): { subject: string; topics: string }[] =>
  subjects
    .replace(/ ও /g, ',')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((subject) => ({ subject, topics: DEFAULT_SYLLABUS_TOPICS }));

const SYLLABUS_5_8: { subject: string; topics: string }[] = [
  { subject: 'বাংলা', topics: 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস' },
  { subject: 'ইংরেজি', topics: 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস' },
  { subject: 'গণিত', topics: 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা' },
  { subject: 'বিজ্ঞান', topics: 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা' },
];

const SYLLABUS_6_8: { subject: string; topics: string }[] = [
  ...SYLLABUS_5_8,
  { subject: 'বাংলাদেশ ও বিশ্বপরিচয়', topics: 'ইতিহাস, ভূগোল ও নাগরিক জীবন' },
];

const SYLLABUS_SSC: { subject: string; topics: string }[] = [
  { subject: 'বাংলা', topics: 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস' },
  { subject: 'ইংরেজি', topics: 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস' },
  { subject: 'গণিত', topics: 'বীজগণিত, জ্যামিতি ও ত্রিকোণমিতি' },
  { subject: 'পদার্থবিজ্ঞান', topics: 'গতি, বল, শক্তি ও আলো' },
  { subject: 'রসায়ন', topics: 'পদার্থের গঠন, মৌল ও রাসায়নিক বিক্রিয়া' },
  { subject: 'জীববিজ্ঞান', topics: 'জীবন, পরিবেশ ও মানবদেহ' },
];

export const CLASS_KEYS: ClassKey[] = ['five', 'six', 'seven', 'eight', 'nine', 'ten'];

export const CLASS_LABELS: Record<ClassKey, string> = {
  five: 'পঞ্চম শ্রেণি',
  six: 'ষষ্ঠ শ্রেণি',
  seven: 'সপ্তম শ্রেণি',
  eight: 'অষ্টম শ্রেণি',
  nine: 'নবম শ্রেণি',
  ten: 'দশম শ্রেণি',
};

const STD_FEATURES = [
  'সকল মূল বিষয়ে নিয়মিত ক্লাস',
  'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন',
  'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান',
  'নিয়মিত হোমওয়ার্ক ও অনুশীলন',
  'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি',
];

const SSC_FEATURES = [
  'সকল মূল বিষয়ে নিয়মিত ক্লাস',
  'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন',
  'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান',
  'নিয়মিত হোমওয়ার্ক ও অনুশীলন',
  'মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি',
];

const annualDesc = (name: string) =>
  `${name}র সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।`;

const sscDesc = (name: string) =>
  `${name}র সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের এসএসসি পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।`;

export const CLASS_DETAILS: Record<ClassKey, ClassDetailData> = {
  five: {
    key: 'five',
    name: 'পঞ্চম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত ও বিজ্ঞান',
    description: annualDesc('পঞ্চম শ্রেণি'),
    fee: 500,
    group: 'ক্লাস ৫-৮',
    paymentInfo: DEFAULT_PAYMENT_INFO,
    features: STD_FEATURES,
    accordion: STD_ACCORDION,
    exclusive: STD_EXCLUSIVE,
    syllabus: SYLLABUS_5_8,
    faq: STD_FAQ,
  },
  six: {
    key: 'six',
    name: 'ষষ্ঠ শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়',
    description: annualDesc('ষষ্ঠ শ্রেণি'),
    fee: 600,
    group: 'ক্লাস ৫-৮',
    paymentInfo: DEFAULT_PAYMENT_INFO,
    features: STD_FEATURES,
    accordion: STD_ACCORDION,
    exclusive: STD_EXCLUSIVE,
    syllabus: SYLLABUS_6_8,
    faq: STD_FAQ,
  },
  seven: {
    key: 'seven',
    name: 'সপ্তম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়',
    description: annualDesc('সপ্তম শ্রেণি'),
    fee: 700,
    group: 'ক্লাস ৫-৮',
    paymentInfo: DEFAULT_PAYMENT_INFO,
    features: STD_FEATURES,
    accordion: STD_ACCORDION,
    exclusive: STD_EXCLUSIVE,
    syllabus: SYLLABUS_6_8,
    faq: STD_FAQ,
  },
  eight: {
    key: 'eight',
    name: 'অষ্টম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়',
    description: annualDesc('অষ্টম শ্রেণি'),
    fee: 800,
    group: 'ক্লাস ৫-৮',
    paymentInfo: DEFAULT_PAYMENT_INFO,
    features: STD_FEATURES,
    accordion: STD_ACCORDION,
    exclusive: STD_EXCLUSIVE,
    syllabus: SYLLABUS_6_8,
    faq: STD_FAQ,
  },
  nine: {
    key: 'nine',
    name: 'নবম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান',
    description: sscDesc('নবম শ্রেণি'),
    fee: 1000,
    group: 'এসএসসি',
    paymentInfo: DEFAULT_PAYMENT_INFO,
    features: SSC_FEATURES,
    accordion: STD_ACCORDION,
    exclusive: STD_EXCLUSIVE,
    syllabus: SYLLABUS_SSC,
    faq: STD_FAQ,
  },
  ten: {
    key: 'ten',
    name: 'দশম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান',
    description: sscDesc('দশম শ্রেণি'),
    fee: 1000,
    group: 'এসএসসি',
    paymentInfo: DEFAULT_PAYMENT_INFO,
    features: SSC_FEATURES,
    accordion: STD_ACCORDION,
    exclusive: STD_EXCLUSIVE,
    syllabus: SYLLABUS_SSC,
    faq: STD_FAQ,
  },
};

// English class name (Five..Ten, as used by the routine and the batch
// cards) → the class page key.
export const EN_TO_CLASS_KEY: Record<string, ClassKey> = {
  Five: 'five',
  Six: 'six',
  Seven: 'seven',
  Eight: 'eight',
  Nine: 'nine',
  Ten: 'ten',
};
