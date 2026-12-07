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
  features: string[];
}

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
    features: STD_FEATURES,
  },
  six: {
    key: 'six',
    name: 'ষষ্ঠ শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়',
    description: annualDesc('ষষ্ঠ শ্রেণি'),
    fee: 600,
    features: STD_FEATURES,
  },
  seven: {
    key: 'seven',
    name: 'সপ্তম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়',
    description: annualDesc('সপ্তম শ্রেণি'),
    fee: 700,
    features: STD_FEATURES,
  },
  eight: {
    key: 'eight',
    name: 'অষ্টম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়',
    description: annualDesc('অষ্টম শ্রেণি'),
    fee: 800,
    features: STD_FEATURES,
  },
  nine: {
    key: 'nine',
    name: 'নবম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান',
    description: sscDesc('নবম শ্রেণি'),
    fee: 1000,
    features: SSC_FEATURES,
  },
  ten: {
    key: 'ten',
    name: 'দশম শ্রেণি',
    subjects: 'বাংলা, ইংরেজি, গণিত, পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান',
    description: sscDesc('দশম শ্রেণি'),
    fee: 1000,
    features: SSC_FEATURES,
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
