-- Per-division public-page content for the admin customization system
-- (/division-customize): each of the 4 divisions (coaching, madrasa,
-- quran, computer) has its own info row, documents, courses and features,
-- editable from the admin panel item by item. The public division page
-- reads them from /api/public/division-content?division= and falls back
-- to the hardcoded values in frontend/src/lib/divisions.ts when a
-- division has no rows. Seeded from divisions.ts exactly (madrasa/quran/
-- coaching share STD_DOCS; computer has its own docs; only coaching has
-- features). NOTE: updatedAt has no DEFAULT in Prisma's schema (it is set
-- client-side on update), so the seed rows set createdAt/updatedAt
-- explicitly. The admission steps live in their own table (AdmissionStep)
-- and are NOT duplicated here.
CREATE TABLE "DivisionInfo" (
    "id" SERIAL NOT NULL,
    "division" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sub" TEXT NOT NULL DEFAULT '',
    "tagline" TEXT NOT NULL DEFAULT '',
    "about" TEXT NOT NULL DEFAULT '',
    "dates" TEXT NOT NULL DEFAULT '',
    "schedule" TEXT NOT NULL DEFAULT '',
    "img" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DivisionInfo_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DivisionInfo_division_key" ON "DivisionInfo"("division");

CREATE TABLE "DivisionDoc" (
    "id" SERIAL NOT NULL,
    "division" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DivisionDoc_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DivisionCourse" (
    "id" SERIAL NOT NULL,
    "division" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "fee" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DivisionCourse_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DivisionFeature" (
    "id" SERIAL NOT NULL,
    "division" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DivisionFeature_pkey" PRIMARY KEY ("id")
);

INSERT INTO "DivisionInfo" ("division", "name", "sub", "tagline", "about", "dates", "schedule", "img", "createdAt", "updatedAt") VALUES
  ('madrasa', 'আধুনিক মাদ্রাসা', 'বিভাগ', 'ধর্মীয় শিক্ষা ও আধুনিক শিক্ষার সমন্বয়ে মানসম্মত মাদ্রাসা শিক্ষা।', 'আধুনিক মাদ্রাসা বিভাগে কুরআন, আরবি ও ইসলামী জ্ঞানের পাশাপাশি বাংলা, ইংরেজি ও গণিতসহ আধুনিক শিক্ষা দেওয়া হয়। সহীহ-শুদ্ধ কুরআন তেলাওয়াত, নৈতিক শিক্ষা ও চরিত্র গঠনে বিশেষ যত্ন নেওয়া হয়।', 'ভর্তি চলছে — বিস্তারিত তারিখ জানতে যোগাযোগ করুন।', 'ক্লাসের সময়সূচি জানতে অফিসে যোগাযোগ করুন।', '/divisions/madrasa.webp', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'নূরানী কোরআন', 'শিক্ষা', 'সহীহ-শুদ্ধভাবে কুরআন শিক্ষা — নূরানী পদ্ধতিতে ছোটদের কুরআন শিক্ষা।', 'নূরানী কোরআন শিক্ষা বিভাগে নূরানী পদ্ধতিতে সহীহ-শুদ্ধভাবে কুরআন তেলাওয়াত শেখানো হয়। ছোটদের জন্য আমপারা, প্রয়োজনীয় হাদীস ও মাসআলা-মাসায়েল শিক্ষার পাশাপাশি প্রাথমিক বাংলা, ইংরেজি ও গণিতের পাঠদান নিশ্চিত করা হয়।', 'ভর্তি চলছে — বিস্তারিত তারিখ জানতে যোগাযোগ করুন।', 'ক্লাসের সময়সূচি জানতে অফিসে যোগাযোগ করুন।', '/divisions/quran.webp', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'আদর্শ কোচিং', 'বিভাগ', 'পঞ্চম থেকে দশম শ্রেণি — অভিজ্ঞ শিক্ষকের তত্ত্বাবধানে নিয়মিত ক্লাস, পরীক্ষা ও রুটিন।', 'আদর্শ কোচিং বিভাগে পঞ্চম থেকে দশম শ্রেণির শিক্ষার্থীদের জন্য সকল বিষয়ে নিয়মিত ক্লাস হয়। ছোট ব্যাচে প্রত্যেক শিক্ষার্থীর প্রতি আলাদা নজর দেওয়া হয় এবং সাপ্তাহিক ও মাসিক পরীক্ষার মাধ্যমে নিয়মিত মূল্যায়ন করা হয়।', 'ভর্তি চলছে — পঞ্চম থেকে দশম শ্রেণিতে ভর্তি চলছে।', 'ক্লাস সকালে হয় — বিস্তারিত রুটিন প্রথম পাতার রুটিন অংশে দেখুন।', '/divisions/coaching.webp', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'কম্পিউটার', 'ট্রেনিং', 'হাতে-কলমে কম্পিউটার শিক্ষা — অফিস, গ্রাফিক্স ও কোডিং।', 'কম্পিউটার ট্রেনিং বিভাগে হাতে-কলমে কম্পিউটার শিক্ষা দেওয়া হয়। প্রত্যেক প্রশিক্ষণার্থীর জন্য আলাদা কম্পিউটারে অনুশীলনের ব্যবস্থা রয়েছে এবং কোর্স শেষে সার্টিফিকেট দেওয়া হয়।', 'ভর্তি চলছে — ব্যাচ পূর্ণ হলে নতুন ব্যাচ শুরু হয়। বিস্তারিত জানতে যোগাযোগ করুন।', 'দিবা ও সান্ধ্য ব্যাচ — ব্যাচের সময়সূচি জানতে অফিসে যোগাযোগ করুন।', '/divisions/computer.webp', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('madrasa', 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'অভিভাবকের মোবাইল নম্বর', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'অভিভাবকের মোবাইল নম্বর', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'অভিভাবকের মোবাইল নম্বর', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'জন্ম নিবন্ধন অথবা জাতীয় পরিচয়পত্রের (NID) ফটোকপি', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'সদ্য তোলা ২ কপি পাসপোর্ট সাইজের ছবি', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'সর্বশেষ শিক্ষাগত সনদের ফটোকপি (প্রযোজ্য ক্ষেত্রে)', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'অভিভাবকের মোবাইল নম্বর', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('madrasa', 'নূরানী / তালিমুল কুরআন', 'শিশু শ্রেণি থেকে ৩য় শ্রেণি — সহীহ-শুদ্ধ কুরআন তেলাওয়াত, আমপারা ও হাদীস মুখস্থ।', '', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'ইবতেদায়ী বিভাগ', 'প্রাথমিক স্তর — কুরআন, আরবি, বাংলা, ইংরেজি ও গণিত।', '', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'দাখিল বিভাগ', 'মাধ্যমিক স্তর — কুরআন ও আধুনিক শিক্ষার সমন্বয়ে পাঠদান।', '', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'শিশু শ্রেণি', 'নূরানী কায়দা ও প্রাথমিক কুরআন শিক্ষা।', '', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', '১ম–৩য় শ্রেণি', 'নূরানী তালিমুল কুরআন — আমপারা ও হাদীস মুখস্থ।', '', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'নাযেরা বিভাগ', 'কুরআন নাযেরা (দেখে পড়া) সম্পন্ন করা।', '', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'হিফজুল কুরআন', 'পবিত্র কুরআন মুখস্থকরণ (হিফজ)।', '', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'পঞ্চম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳৫০০', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'ষষ্ঠ শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳৬০০', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'সপ্তম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳৭০০', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'অষ্টম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳৮০০', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'নবম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳১০০০', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'দশম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳১০০০', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'কম্পিউটার অফিস অ্যাপ্লিকেশন', 'MS Word, Excel, PowerPoint, ইন্টারনেট ও ইমেইল।', '', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'গ্রাফিক্স ডিজাইন ও মাল্টিমিডিয়া', 'ডিজাইনের মৌলিক ধারণা ও প্রায়োগিক কাজ।', '', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'বেসিক কম্পিউটার', 'কম্পিউটারের মৌলিক ধারণা ও ব্যবহার।', '', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'কোডিং (জুনিয়রদের জন্য)', 'ছোটদের জন্য প্রোগ্রামিংয়ের প্রাথমিক ধারণা।', '', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('coaching', 'অভিজ্ঞ শিক্ষক', 'প্রতিটি বিষয়ে অভিজ্ঞ ও যত্নশীল শিক্ষক।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'ছোট ব্যাচে পড়ানো', 'ছোট ব্যাচে প্রত্যেক ছাত্রের প্রতি আলাদা নজর।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'সাপ্তাহিক রুটিন', 'সপ্তাহজুড়ে সাজানো রুটিনে ধারাবাহিক পড়াশোনা।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'সাপ্তাহিক ও মাসিক পরীক্ষার ব্যবস্থা', 'নিয়মিত মূল্যায়ন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', '', 'পাঠ্য বইয়ের প্রতিটি অধ্যায়ের উপর স্পেশাল শীট প্রদান।', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', '', 'সাপ্তাহিক ও মাসিক পরীক্ষায় ৮০% এর বেশি নম্বর পাওয়া শিক্ষার্থীদের পুরস্কৃত করা।', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', '', 'শিক্ষার্থীদের প্রতিটি পরীক্ষায় ন্যূনতম ৫০% নম্বর পাওয়া বাধ্যতামূলক। অন্যথায় নিয়ম অনুযায়ী শাস্তিমূলক ব্যবস্থা গ্রহণ করা হবে।', true, 6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', '', 'অভিভাবকের মতামত গ্রহণ।', true, 7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', '', 'শান্ত ও নিরিবিলি পরিবেশে পাঠদান।', true, 8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', '', 'শিক্ষার্থীদের দুর্বল বিষয়গুলোতে গুরুত্ব প্রদান।', true, 9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', '', 'শিক্ষার্থীদের কাঙ্ক্ষিত ফলাফল না হওয়ার কারণ অনুসন্ধান পূর্বক যথাযথ ব্যবস্থা নেওয়া।', true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
