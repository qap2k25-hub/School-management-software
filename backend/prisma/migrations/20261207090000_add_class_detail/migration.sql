-- Class detail pages (public /class/[key], one per class Five–Ten).
-- ClassDetail holds each class's name, subjects, description and monthly
-- fee; ClassFeature holds its "এই ক্লাসে যা থাকছে" items. Both are edited
-- from the admin panel (/class-customize). The public class page reads
-- them from /api/public/class-details?class= and falls back to the
-- hardcoded defaults in frontend/src/lib/classes.ts when a class has no
-- rows. Seeded with all 6 classes (fees 500/600/700/800/1000/1000, the
-- confirmed class fees) and 5 features each (the SSC classes get the
-- SSC wording on the last feature). NOTE: updatedAt has no DEFAULT in
-- Prisma's schema (it is set client-side on update), so the seed rows
-- set createdAt/updatedAt explicitly.
CREATE TABLE "ClassDetail" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subjects" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "fee" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassDetail_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClassDetail_key_key" ON "ClassDetail"("key");

CREATE TABLE "ClassFeature" (
    "id" SERIAL NOT NULL,
    "classKey" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassFeature_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClassFeature_classKey_idx" ON "ClassFeature"("classKey");

INSERT INTO "ClassDetail" ("key", "name", "subjects", "description", "fee", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('five', 'পঞ্চম শ্রেণি', 'বাংলা, ইংরেজি, গণিত ও বিজ্ঞান', 'পঞ্চম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 500, true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'ষষ্ঠ শ্রেণি', 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়', 'ষষ্ঠ শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 600, true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'সপ্তম শ্রেণি', 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়', 'সপ্তম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 700, true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'অষ্টম শ্রেণি', 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়', 'অষ্টম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 800, true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'নবম শ্রেণি', 'বাংলা, ইংরেজি, গণিত, পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান', 'নবম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের এসএসসি পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 1000, true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'দশম শ্রেণি', 'বাংলা, ইংরেজি, গণিত, পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান', 'দশম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের এসএসসি পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 1000, true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('five', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
