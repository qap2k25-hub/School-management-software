// Division detail content for the 4 public divisions.
// Content researched from professional Bangladeshi madrasa / computer-training /
// Nurani-Quran / coaching admission pages (documents, steps, course structure).
// QAP-specific facts used where known (coaching classes + monthly fees).
// Where a QAP-specific value is NOT known (madrasa/quran/computer fees and
// dates, exact class times), the text honestly says to contact the office —
// the user can correct those values later. Do not invent QAP fees/dates here.

export type DivisionKey = 'madrasa' | 'quran' | 'coaching' | 'computer';

export interface DivisionCourse {
  name: string;
  detail: string;
  fee?: string;
}

export interface DivisionStep {
  title: string;
  text: string;
}

export interface DivisionDetail {
  key: DivisionKey;
  name: string;
  sub: string;
  img: string;
  cls: string;
  tagline: string;
  about: string;
  docs: string[];
  steps: DivisionStep[];
  courses: DivisionCourse[];
  schedule: string;
  dates: string;
}

export const DIVISION_ORDER: DivisionKey[] = ['madrasa', 'quran', 'coaching', 'computer'];

const STD_DOCS = [
  'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি',
  'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি',
  'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি',
  'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)',
  'অভিভাবকের মোবাইল নম্বর',
];

const STD_STEPS: DivisionStep[] = [
  { title: 'যোগাযোগ', text: 'অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।' },
  { title: 'ভর্তি ফরম', text: 'অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।' },
  { title: 'কাগজপত্র জমা', text: 'প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।' },
  { title: 'ফি জমা ও ভর্তি নিশ্চিত', text: 'নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।' },
];

export const DIVISION_DETAILS: Record<DivisionKey, DivisionDetail> = {
  madrasa: {
    key: 'madrasa',
    name: 'আধুনিক মাদ্রাসা',
    sub: 'বিভাগ',
    img: '/divisions/madrasa.webp',
    cls: 'div-madrasa',
    tagline: 'ধর্মীয় শিক্ষা ও আধুনিক শিক্ষার সমন্বয়ে মানসম্মত মাদ্রাসা শিক্ষা।',
    about:
      'আধুনিক মাদ্রাসা বিভাগে কুরআন, আরবি ও ইসলামী জ্ঞানের পাশাপাশি বাংলা, ইংরেজি ও গণিতসহ আধুনিক শিক্ষা দেওয়া হয়। সহীহ-শুদ্ধ কুরআন তেলাওয়াত, নৈতিক শিক্ষা ও চরিত্র গঠনে বিশেষ যত্ন নেওয়া হয়।',
    docs: STD_DOCS,
    steps: STD_STEPS,
    courses: [
      { name: 'নূরানী / তালিমুল কুরআন', detail: 'শিশু শ্রেণি থেকে ৩য় শ্রেণি — সহীহ-শুদ্ধ কুরআন তেলাওয়াত, আমপারা ও হাদীস মুখস্থ।' },
      { name: 'ইবতেদায়ী বিভাগ', detail: 'প্রাথমিক স্তর — কুরআন, আরবি, বাংলা, ইংরেজি ও গণিত।' },
      { name: 'দাখিল বিভাগ', detail: 'মাধ্যমিক স্তর — কুরআন ও আধুনিক শিক্ষার সমন্বয়ে পাঠদান।' },
    ],
    schedule: 'ক্লাসের সময়সূচি জানতে অফিসে যোগাযোগ করুন।',
    dates: 'ভর্তি চলছে — বিস্তারিত তারিখ জানতে যোগাযোগ করুন।',
  },
  quran: {
    key: 'quran',
    name: 'নূরানী কোরআন',
    sub: 'শিক্ষা',
    img: '/divisions/quran.webp',
    cls: 'div-quran',
    tagline: 'সহীহ-শুদ্ধভাবে কুরআন শিক্ষা — নূরানী পদ্ধতিতে ছোটদের কুরআন শিক্ষা।',
    about:
      'নূরানী কোরআন শিক্ষা বিভাগে নূরানী পদ্ধতিতে সহীহ-শুদ্ধভাবে কুরআন তেলাওয়াত শেখানো হয়। ছোটদের জন্য আমপারা, প্রয়োজনীয় হাদীস ও মাসআলা-মাসায়েল শিক্ষার পাশাপাশি প্রাথমিক বাংলা, ইংরেজি ও গণিতের পাঠদান নিশ্চিত করা হয়।',
    docs: STD_DOCS,
    steps: STD_STEPS,
    courses: [
      { name: 'শিশু শ্রেণি', detail: 'নূরানী কায়দা ও প্রাথমিক কুরআন শিক্ষা।' },
      { name: '১ম–৩য় শ্রেণি', detail: 'নূরানী তালিমুল কুরআন — আমপারা ও হাদীস মুখস্থ।' },
      { name: 'নাযেরা বিভাগ', detail: 'কুরআন নাযেরা (দেখে পড়া) সম্পন্ন করা।' },
      { name: 'হিফজুল কুরআন', detail: 'পবিত্র কুরআন মুখস্থকরণ (হিফজ)।' },
    ],
    schedule: 'ক্লাসের সময়সূচি জানতে অফিসে যোগাযোগ করুন।',
    dates: 'ভর্তি চলছে — বিস্তারিত তারিখ জানতে যোগাযোগ করুন।',
  },
  coaching: {
    key: 'coaching',
    name: 'আদর্শ কোচিং',
    sub: 'বিভাগ',
    img: '/divisions/coaching.webp',
    cls: 'div-coaching',
    tagline: 'পঞ্চম থেকে দশম শ্রেণি — অভিজ্ঞ শিক্ষকের তত্ত্বাবধানে নিয়মিত ক্লাস, পরীক্ষা ও রুটিন।',
    about:
      'আদর্শ কোচিং বিভাগে পঞ্চম থেকে দশম শ্রেণির শিক্ষার্থীদের জন্য সকল বিষয়ে নিয়মিত ক্লাস হয়। ছোট ব্যাচে প্রত্যেক শিক্ষার্থীর প্রতি আলাদা নজর দেওয়া হয় এবং সাপ্তাহিক ও মাসিক পরীক্ষার মাধ্যমে নিয়মিত মূল্যায়ন করা হয়।',
    docs: STD_DOCS,
    steps: STD_STEPS,
    courses: [
      { name: 'পঞ্চম শ্রেণি', detail: 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', fee: '৳৫০০' },
      { name: 'ষষ্ঠ শ্রেণি', detail: 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', fee: '৳৬০০' },
      { name: 'সপ্তম শ্রেণি', detail: 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', fee: '৳৭০০' },
      { name: 'অষ্টম শ্রেণি', detail: 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', fee: '৳৮০০' },
      { name: 'নবম শ্রেণি', detail: 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', fee: '৳১০০০' },
      { name: 'দশম শ্রেণি', detail: 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', fee: '৳১০০০' },
    ],
    schedule: 'ক্লাস সকালে হয় — বিস্তারিত রুটিন প্রথম পাতার রুটিন অংশে দেখুন।',
    dates: 'ভর্তি চলছে — পঞ্চম থেকে দশম শ্রেণিতে ভর্তি চলছে।',
  },
  computer: {
    key: 'computer',
    name: 'কম্পিউটার',
    sub: 'ট্রেনিং',
    img: '/divisions/computer.webp',
    cls: 'div-computer',
    tagline: 'হাতে-কলমে কম্পিউটার শিক্ষা — অফিস, গ্রাফিক্স ও কোডিং।',
    about:
      'কম্পিউটার ট্রেনিং বিভাগে হাতে-কলমে কম্পিউটার শিক্ষা দেওয়া হয়। প্রত্যেক প্রশিক্ষণার্থীর জন্য আলাদা কম্পিউটারে অনুশীলনের ব্যবস্থা রয়েছে এবং কোর্স শেষে সার্টিফিকেট দেওয়া হয়।',
    docs: [
      'জন্ম নিবন্ধন অথবা জাতীয় পরিচয়পত্রের (NID) ফটোকপি',
      'সদ্য তোলা ২ কপি পাসপোর্ট সাইজের ছবি',
      'সর্বশেষ শিক্ষাগত সনদের ফটোকপি (প্রযোজ্য ক্ষেত্রে)',
      'অভিভাবকের মোবাইল নম্বর',
    ],
    steps: [
      { title: 'কোর্স নির্বাচন', text: 'অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) পছন্দের কোর্স সম্পর্কে জানুন।' },
      { title: 'ভর্তি ফরম', text: 'অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।' },
      { title: 'কাগজপত্র জমা', text: 'প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।' },
      { title: 'ফি জমা ও ভর্তি নিশ্চিত', text: 'নির্ধারিত কোর্স ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।' },
    ],
    courses: [
      { name: 'কম্পিউটার অফিস অ্যাপ্লিকেশন', detail: 'MS Word, Excel, PowerPoint, ইন্টারনেট ও ইমেইল।' },
      { name: 'গ্রাফিক্স ডিজাইন ও মাল্টিমিডিয়া', detail: 'ডিজাইনের মৌলিক ধারণা ও প্রায়োগিক কাজ।' },
      { name: 'বেসিক কম্পিউটার', detail: 'কম্পিউটারের মৌলিক ধারণা ও ব্যবহার।' },
      { name: 'কোডিং (জুনিয়রদের জন্য)', detail: 'ছোটদের জন্য প্রোগ্রামিংয়ের প্রাথমিক ধারণা।' },
    ],
    schedule: 'দিবা ও সান্ধ্য ব্যাচ — ব্যাচের সময়সূচি জানতে অফিসে যোগাযোগ করুন।',
    dates: 'ভর্তি চলছে — ব্যাচ পূর্ণ হলে নতুন ব্যাচ শুরু হয়। বিস্তারিত জানতে যোগাযোগ করুন।',
  },
};
