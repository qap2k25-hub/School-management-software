-- Green-gold template text audit fix (2026-12-14): banner line
-- column + v76 preview texts seeded where blank only (owner edits
-- in /class-customize are never overwritten): class description
-- (lead), banner line, subjects, monthly fee and FAQ.

ALTER TABLE "ClassDetail" ADD COLUMN "bannerDescription" TEXT NOT NULL DEFAULT '';

-- প্লে
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'খেলার ছলে শেখার মাধ্যমে শিশুর স্কুলজীবনের আনন্দময় সূচনা করা হয়। চাপ নয়—গান, ছড়া, ছবি, রঙ ও হাতে-কলমে কাজের ভেতর দিয়ে অক্ষর, সংখ্যা ও ভালো অভ্যাসের প্রথম ভিত তৈরি হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'খেলার ছলে শেখা — অক্ষর, সংখ্যা ও আদব-কায়দার প্রথম পাঠ।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, আরবি, ছবি আঁকা' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 500 ELSE "fee" END
WHERE "key" = 'play';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'play', 'প্লে শ্রেণিতে ভর্তির বয়স কত?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'play');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'play', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'play');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'play', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'play');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'play', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে প্লে-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'play');

-- নার্সারি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'পড়া-লেখার প্রস্তুতি আরও সুসংগঠিতভাবে এগিয়ে নেওয়া হয়। অক্ষর চেনা থেকে শব্দ গঠন, সংখ্যা লেখা থেকে সহজ গণনা—প্রতিটি ধাপ অনুশীলনের মাধ্যমে শেখানো হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'পড়া-লেখার ভিত গড়ে ওঠে যত্ন আর আনন্দের পরিবেশে।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, আরবি, সাধারণ জ্ঞান' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 500 ELSE "fee" END
WHERE "key" = 'nursery';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'nursery', 'নার্সারিতে কি লেখার অনুশীলন করানো হয়?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nursery');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'nursery', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nursery');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'nursery', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nursery');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'nursery', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে নার্সারি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nursery');

-- প্রথম শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'প্রাথমিক শিক্ষার শক্ত ভিত গড়ে তোলা হয়। বাংলা ও ইংরেজি সাবলীলভাবে পড়া, সুন্দর হাতের লেখা এবং গণিতের মৌলিক ধারণা প্রতিদিনের অনুশীলনে আয়ত্ত করানো হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'প্রাথমিক শিক্ষার শক্ত ভিত — পড়া, লেখা ও হিসাবের অভ্যাস।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, আরবি, কুরআন' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 500 ELSE "fee" END
WHERE "key" = 'one';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'one', 'প্রথম শ্রেণিতে কোন কোন বিষয় পড়ানো হয়?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'one');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'one', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'one');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'one', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'one');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'one', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে প্রথম শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'one');

-- দ্বিতীয় শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'প্রথম শ্রেণির ভিতকে আরও মজবুত করে পড়া, লেখা ও গণিতে আত্মবিশ্বাস তৈরি করা হয়। শিক্ষার্থীরা ধীরে ধীরে নিজে পড়ে বুঝতে ও উত্তর লিখতে শেখে।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'ভিত মজবুত হয় নিয়মিত অনুশীলন আর যত্নে।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, আরবি, কুরআন' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 500 ELSE "fee" END
WHERE "key" = 'two';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'two', 'দুর্বল শিক্ষার্থীদের জন্য কী ব্যবস্থা আছে?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'two');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'two', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'two');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'two', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'two');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'two', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে দ্বিতীয় শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'two');

-- তৃতীয় শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'বিষয়ভিত্তিক শেখার পরিধি বাড়ে এবং শিক্ষার্থীরা বিজ্ঞানসহ নতুন বিষয়ের সঙ্গে পরিচিত হয়। বোঝার পাশাপাশি নিজের ভাষায় উত্তর লেখার দক্ষতা গড়ে তোলা হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'বিষয়ভিত্তিক শেখার শুরু, আত্মবিশ্বাস গড়ার সময়।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আরবি' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 500 ELSE "fee" END
WHERE "key" = 'three';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'three', 'তৃতীয় শ্রেণিতে বিজ্ঞান কীভাবে পড়ানো হয়?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'three');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'three', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'three');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'three', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'three');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'three', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে তৃতীয় শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'three');

-- চতুর্থ শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'পঞ্চম শ্রেণির প্রস্তুতির ভিত তৈরি করা হয়। পাঠ বোঝা, নোট করা, সময়মতো উত্তর লেখা এবং পরীক্ষার কৌশল ধাপে ধাপে শেখানো হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'পঞ্চম শ্রেণির প্রস্তুতি শুরু হয় এই শ্রেণি থেকেই।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আরবি' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 500 ELSE "fee" END
WHERE "key" = 'four';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'four', 'চতুর্থ শ্রেণি থেকে পঞ্চমের প্রস্তুতি কীভাবে হয়?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'four');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'four', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'four');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'four', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'four');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'four', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে চতুর্থ শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'four');

-- পঞ্চম শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'প্রাথমিক পর্যায়ের সমাপনী প্রস্তুতিকে কেন্দ্র করে পাঠদান সাজানো হয়। পুরো সিলেবাস শেষ করে পুনরাবৃত্তি, মডেল টেস্ট ও ভুল সংশোধনের মাধ্যমে শিক্ষার্থীদের আত্মবিশ্বাসী করা হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'প্রাথমিক সমাপনীর প্রস্তুতি — নিয়মিত পরীক্ষা ও মূল্যায়ন।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আরবি' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 500 ELSE "fee" END
WHERE "key" = 'five';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'five', 'পঞ্চম শ্রেণিতে পরীক্ষা কতদিন পরপর হয়?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'five');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'five', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'five');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'five', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'five');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'five', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে পঞ্চম শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'five');

-- ষষ্ঠ শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'মাধ্যমিক পর্যায়ের শুরুতে সব বিষয়ের ভিত শক্ত করা হয়। নতুন বিষয়, বড় সিলেবাস ও ভিন্ন প্রশ্নধারার সঙ্গে শিক্ষার্থীদের ধীরে ধীরে অভ্যস্ত করা হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'মাধ্যমিকের শুরু — সব বিষয়ে ভিত শক্ত করা হয়।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আরবি, ইসলাম শিক্ষা' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 600 ELSE "fee" END
WHERE "key" = 'six';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'six', 'ষষ্ঠ শ্রেণিতে বিষয়ভিত্তিক শিক্ষক আছেন কি?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'six');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'six', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'six');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'six', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'six');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'six', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে ষষ্ঠ শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'six');

-- সপ্তম শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'গণিত ও বিজ্ঞানে গভীরতা বাড়ানোর পাশাপাশি বাংলা ও ইংরেজি লেখার দক্ষতা উন্নত করা হয়। শিক্ষার্থীদের বিশ্লেষণী চিন্তা ও নিজে সমস্যা সমাধানের ক্ষমতা গড়ে তোলা হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'গণিত ও বিজ্ঞানে গভীরতা বাড়ে, লেখার দক্ষতা গড়ে ওঠে।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আরবি, ইসলাম শিক্ষা' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 700 ELSE "fee" END
WHERE "key" = 'seven';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'seven', 'সপ্তম শ্রেণিতে গণিত ও বিজ্ঞানে কীভাবে যত্ন নেওয়া হয়?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'seven');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'seven', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'seven');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'seven', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'seven');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'seven', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে সপ্তম শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'seven');

-- অষ্টম শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'মাধ্যমিকের গুরুত্বপূর্ণ ধাপ হিসেবে অষ্টম শ্রেণিতে সিলেবাস শেষ করা, পুনরাবৃত্তি ও মডেল টেস্টের ওপর বিশেষ গুরুত্ব দেওয়া হয়, যাতে নবম শ্রেণির জন্য শক্ত প্রস্তুতি তৈরি হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'জেএসসি/জেডিসি ধাঁচের প্রস্তুতি ও নিয়মিত মডেল টেস্ট।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আরবি, ইসলাম শিক্ষা' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 800 ELSE "fee" END
WHERE "key" = 'eight';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'eight', 'অষ্টম শ্রেণিতে মডেল টেস্ট হয় কি?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'eight');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'eight', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'eight');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'eight', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'eight');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'eight', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে অষ্টম শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'eight');

-- নবম শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'দাখিল/এসএসসি প্রস্তুতির প্রথম বছর হিসেবে বিভাগ অনুযায়ী বিষয়ভিত্তিক গভীর পাঠদান করা হয়। ধারণা পরিষ্কার করা, বোর্ড প্রশ্নের ধারা বোঝা ও নিয়মিত অনুশীলনই এই শ্রেণির মূল লক্ষ্য।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'দাখিল/এসএসসির প্রস্তুতি শুরু — বিভাগ অনুযায়ী পাঠদান।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আরবি, ইসলাম শিক্ষা' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 1000 ELSE "fee" END
WHERE "key" = 'nine';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'nine', 'নবম শ্রেণিতে কোন কোন বিভাগ আছে?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nine');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'nine', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nine');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'nine', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nine');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'nine', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে নবম শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nine');

-- দশম শ্রেণি
UPDATE "ClassDetail" SET
  "description" = CASE WHEN "description" = '' THEN 'দাখিল/এসএসসি পরীক্ষার চূড়ান্ত প্রস্তুতির বছর। সিলেবাস শেষ করে অধ্যায়ভিত্তিক রিভিশন, মডেল টেস্ট, উত্তর লেখার কৌশল ও ভুল সংশোধনের মাধ্যমে শিক্ষার্থীদের পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।' ELSE "description" END,
  "bannerDescription" = CASE WHEN "bannerDescription" = '' THEN 'দাখিল/এসএসসি পরীক্ষার চূড়ান্ত প্রস্তুতি — মডেল টেস্ট ও রিভিশন।' ELSE "bannerDescription" END,
  "subjects" = CASE WHEN "subjects" = '' THEN 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান, আরবি, ইসলাম শিক্ষা' ELSE "subjects" END,
  "fee" = CASE WHEN "fee" = 0 THEN 1000 ELSE "fee" END
WHERE "key" = 'ten';
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'ten', 'দশম শ্রেণিতে মডেল টেস্ট কতবার হয়?', 'শ্রেণি অনুযায়ী আমাদের পাঠদান পরিকল্পনা সাজানো থাকে। বিস্তারিত জানতে অফিসে যোগাযোগ করলে শ্রেণি শিক্ষক সব বুঝিয়ে দেবেন।', 0, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'ten');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'ten', 'ভর্তি হতে কী কী লাগবে?', 'শিক্ষার্থীর জন্ম নিবন্ধনের কপি, অভিভাবকের জাতীয় পরিচয়পত্রের কপি ও ছবি নিয়ে অফিসে যোগাযোগ করুন। অনলাইনেও ভর্তির আবেদন করা যায়।', 1, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'ten');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'ten', 'অভিভাবকরা অগ্রগতি কীভাবে জানবেন?', 'পরীক্ষার ফলাফল, হাজিরা ও ফির তথ্য স্টুডেন্ট লগইনে দেখা যায়। এছাড়া প্রয়োজনে শ্রেণি শিক্ষকের সঙ্গে সরাসরি কথা বলা যাবে।', 2, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'ten');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "sortOrder", "updatedAt")
SELECT 'ten', 'ক্লাসের রুটিন কোথায় পাবো?', 'ওয়েবসাইটের রুটিন মেনু থেকে দশম শ্রেণি-এর রুটিন দেখা যাবে। ভর্তির সময় ছাপানো রুটিনও দেওয়া হয়।', 3, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'ten');

-- Teacher Bangla name (public card) + known names/subjects seeded
-- where blank, matched by the English name already in the DB.
ALTER TABLE "Teacher" ADD COLUMN "nameBn" TEXT NOT NULL DEFAULT '';
UPDATE "Teacher" SET "nameBn" = 'রাকিবুল ইসলাম' WHERE "nameBn" = '' AND "name" ILIKE '%rakibul%';
UPDATE "Teacher" SET "nameBn" = 'তাওহীদুল ইসলাম' WHERE "nameBn" = '' AND "name" ILIKE '%tawhid%';
UPDATE "Teacher" SET "nameBn" = 'সাগর স্যার' WHERE "nameBn" = '' AND "name" ILIKE '%sagar%';
UPDATE "Teacher" SET "nameBn" = 'সাদিয়া ম্যাম' WHERE "nameBn" = '' AND "name" ILIKE '%sadia%';
UPDATE "Teacher" SET "nameBn" = 'আশিক স্যার' WHERE "nameBn" = '' AND "name" ILIKE '%ashik%';
UPDATE "Teacher" SET "nameBn" = 'আবু তালহা' WHERE "nameBn" = '' AND "name" ILIKE '%talha%';
UPDATE "Teacher" SET "department" = 'রসায়ন ও পদার্থবিজ্ঞান' WHERE "department" = '' AND "name" ILIKE '%rakibul%';
UPDATE "Teacher" SET "department" = 'আরবি' WHERE "department" = '' AND "name" ILIKE '%tawhid%';
UPDATE "Teacher" SET "department" = 'গণিত' WHERE "department" = '' AND "name" ILIKE '%sagar%';
UPDATE "Teacher" SET "department" = 'ইংরেজি' WHERE "department" = '' AND "name" ILIKE '%sadia%';
