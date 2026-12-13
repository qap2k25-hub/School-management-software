-- Fallback/demo content out of code into the DB (2026-12-13, Batch 3).
-- User rule: no institution input data in code; the DB is the sole
-- source and everything is admin-editable. Every value below is exactly
-- what the site currently displays (the old code fallbacks), so nothing
-- changes visually on deploy. All inserts are idempotent: a row is
-- inserted only when no row with the same natural key exists, so an
-- admin-edited value is never overwritten and re-running is safe.
-- NOTE: the 6 demo events and 3 demo testimonials become real DB rows
-- here (they previously existed only in code) — the admin can edit or
-- delete them from /events and /testimonials. Likewise a row the admin
-- deleted before this deploy would be re-inserted once by this seed;
-- delete it again afterwards if it was removed on purpose.

-- ---- Events: the 6 homepage demo events (were code-only) ----
INSERT INTO "Event" ("title", "eventDate", "description", "image", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'বার্ষিক ক্রীড়া প্রতিযোগিতা', '১২ ডিসেম্বর ২০২৬', 'পঞ্চম থেকে দশম শ্রেণির শিক্ষার্থীদের বার্ষিক ক্রীড়া প্রতিযোগিতা — দৌড়, লাফ ও খেলাধুলার নানা আয়োজন।', '/qap-banner-children.webp', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Event" WHERE "title" = 'বার্ষিক ক্রীড়া প্রতিযোগিতা');
INSERT INTO "Event" ("title", "eventDate", "description", "image", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'পুরস্কার বিতরণী অনুষ্ঠান', '০৫ ডিসেম্বর ২০২৬', 'বছরের মেধাবী শিক্ষার্থীদের পুরস্কার বিতরণী অনুষ্ঠান।', '/qap-hero-bg.webp', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Event" WHERE "title" = 'পুরস্কার বিতরণী অনুষ্ঠান');
INSERT INTO "Event" ("title", "eventDate", "description", "image", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'সাংস্কৃতিক অনুষ্ঠান', '২৮ নভেম্বর ২০২৬', 'শিক্ষার্থীদের গান, কবিতা ও নাটকের সাংস্কৃতিক অনুষ্ঠান।', '/divisions/coaching.webp', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Event" WHERE "title" = 'সাংস্কৃতিক অনুষ্ঠান');
INSERT INTO "Event" ("title", "eventDate", "description", "image", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'শিক্ষা সফর', '২০ নভেম্বর ২০২৬', 'শিক্ষার্থীদের শিক্ষা সফর — বইয়ের বাইরে শেখার আনন্দ।', '/divisions/madrasa.webp', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Event" WHERE "title" = 'শিক্ষা সফর');
INSERT INTO "Event" ("title", "eventDate", "description", "image", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'নবীন বরণ', '১৫ নভেম্বর ২০২৬', 'নতুন শিক্ষার্থীদের বরণ অনুষ্ঠান।', '/divisions/quran.webp', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Event" WHERE "title" = 'নবীন বরণ');
INSERT INTO "Event" ("title", "eventDate", "description", "image", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'কোরআন তিলাওয়াত প্রতিযোগিতা', '০৮ নভেম্বর ২০২৬', 'শিক্ষার্থীদের কোরআন তিলাওয়াত প্রতিযোগিতা।', '/divisions/computer.webp', true, 5, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Event" WHERE "title" = 'কোরআন তিলাওয়াত প্রতিযোগিতা');

-- ---- Testimonials: the 3 demo rows (match by name + comment) ----
INSERT INTO "Testimonial" ("name", "classLabel", "comment", "avatarKind", "gradient", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'তুসার', 'নবম শ্রেণি', 'QAP-এ ভর্তি হওয়ার পর পড়াশোনায় অনেক আত্মবিশ্বাস বেড়েছে। শিক্ষকরা প্রতিটা বিষয় খুব যত্ন নিয়ে পড়ান, আর নিয়মিত মডেল টেস্টের কারণে পরীক্ষার ভয়টাই চলে গেছে। এখন কঠিন বিষয়গুলোও সহজ মনে হয়।', 'male', 'maroon', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Testimonial" WHERE "name" = 'তুসার' AND "comment" = 'QAP-এ ভর্তি হওয়ার পর পড়াশোনায় অনেক আত্মবিশ্বাস বেড়েছে। শিক্ষকরা প্রতিটা বিষয় খুব যত্ন নিয়ে পড়ান, আর নিয়মিত মডেল টেস্টের কারণে পরীক্ষার ভয়টাই চলে গেছে। এখন কঠিন বিষয়গুলোও সহজ মনে হয়।');
INSERT INTO "Testimonial" ("name", "classLabel", "comment", "avatarKind", "gradient", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ফাতিমা', 'অষ্টম শ্রেণি', 'নূরানী কোরআন ক্লাসে আমি খুব উপকৃত হয়েছি। ধাপে ধাপে সহজভাবে শেখানো হয়েছে, তাজবিদ এখন অনেক সহজ লাগছে।', 'female', 'olive', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Testimonial" WHERE "name" = 'ফাতিমা' AND "comment" = 'নূরানী কোরআন ক্লাসে আমি খুব উপকৃত হয়েছি। ধাপে ধাপে সহজভাবে শেখানো হয়েছে, তাজবিদ এখন অনেক সহজ লাগছে।');
INSERT INTO "Testimonial" ("name", "classLabel", "comment", "avatarKind", "gradient", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'রাফি', 'দশম শ্রেণি', 'আদর্শ কোচিং বিভাগের মডেল টেস্টগুলো একদম পরীক্ষার মতো। নিয়মিত মডেল টেস্টের মাধ্যমে নিজেকে যাচাই করতে পারছি, এখন আত্মবিশ্বাস অনেক বেড়েছে। শিক্ষকরা দুর্বল বিষয়ে আলাদা গুরুত্ব দেন।', 'male', 'navy', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Testimonial" WHERE "name" = 'রাফি' AND "comment" = 'আদর্শ কোচিং বিভাগের মডেল টেস্টগুলো একদম পরীক্ষার মতো। নিয়মিত মডেল টেস্টের মাধ্যমে নিজেকে যাচাই করতে পারছি, এখন আত্মবিশ্বাস অনেক বেড়েছে। শিক্ষকরা দুর্বল বিষয়ে আলাদা গুরুত্ব দেন।');

-- ---- Directors: the 3 panel rows (match by name) ----
INSERT INTO "Director" ("name", "role", "mobile", "qualifications", "photo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'মোঃ রাকিবুল ইসলাম', 'নির্বাহী পরিচালক', '01300949251', 'অনার্স (অধ্যয়নরত), রাষ্ট্রবিজ্ঞান বিভাগ, সরকারি এডওয়ার্ড কলেজ, পাবনা' || chr(10) || 'ফাযিল (ডিগ্রী), ইসলামিক স্টাডিজ, ইসলামি আরবি বিশ্ববিদ্যালয়', '/directors/rakibul.jpg', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Director" WHERE "name" = 'মোঃ রাকিবুল ইসলাম');
INSERT INTO "Director" ("name", "role", "mobile", "qualifications", "photo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'তাওহীদুল ইসলাম', 'মধ্যপরিচালক', '', 'অনার্স (অধ্যয়নরত), আল-কুরআন ও ইসলামিক স্টাডিজ, ইসলামি বিশ্ববিদ্যালয়, কুষ্টিয়া' || chr(10) || 'কামিল, ইসলামি আরবি বিশ্ববিদ্যালয়, ঢাকা', '', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Director" WHERE "name" = 'তাওহীদুল ইসলাম');
INSERT INTO "Director" ("name", "role", "mobile", "qualifications", "photo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'আবু তালহা মুহাম্মদ সিগাতুল্লাহ', 'ব্যবস্থাপনা পরিচালক', '', 'ফাযিল (অধ্যয়নরত), তাহা ইসলামিয়া ফাযিল (ডিগ্রী) মাদ্রাসা, শিবপুর, আটঘরিয়া, পাবনা', '', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Director" WHERE "name" = 'আবু তালহা মুহাম্মদ সিগাতুল্লাহ');

-- ---- Division info (match by division key; fill a blank img) ----
INSERT INTO "DivisionInfo" ("division", "name", "sub", "tagline", "about", "dates", "schedule", "img", "createdAt", "updatedAt")
SELECT 'madrasa', 'আধুনিক মাদ্রাসা', 'বিভাগ', 'ধর্মীয় শিক্ষা ও আধুনিক শিক্ষার সমন্বয়ে মানসম্মত মাদ্রাসা শিক্ষা।', 'আধুনিক মাদ্রাসা বিভাগে কুরআন, আরবি ও ইসলামী জ্ঞানের পাশাপাশি বাংলা, ইংরেজি ও গণিতসহ আধুনিক শিক্ষা দেওয়া হয়। সহীহ-শুদ্ধ কুরআন তেলাওয়াত, নৈতিক শিক্ষা ও চরিত্র গঠনে বিশেষ যত্ন নেওয়া হয়।', 'ভর্তি চলছে — বিস্তারিত তারিখ জানতে যোগাযোগ করুন।', 'ক্লাসের সময়সূচি জানতে অফিসে যোগাযোগ করুন।', '/divisions/madrasa.webp', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionInfo" WHERE "division" = 'madrasa');
UPDATE "DivisionInfo" SET "img" = '/divisions/madrasa.webp', "updatedAt" = NOW() WHERE "division" = 'madrasa' AND "img" = '';
INSERT INTO "DivisionInfo" ("division", "name", "sub", "tagline", "about", "dates", "schedule", "img", "createdAt", "updatedAt")
SELECT 'quran', 'নূরানী কোরআন', 'শিক্ষা', 'সহীহ-শুদ্ধভাবে কুরআন শিক্ষা — নূরানী পদ্ধতিতে ছোটদের কুরআন শিক্ষা।', 'নূরানী কোরআন শিক্ষা বিভাগে নূরানী পদ্ধতিতে সহীহ-শুদ্ধভাবে কুরআন তেলাওয়াত শেখানো হয়। ছোটদের জন্য আমপারা, প্রয়োজনীয় হাদীস ও মাসআলা-মাসায়েল শিক্ষার পাশাপাশি প্রাথমিক বাংলা, ইংরেজি ও গণিতের পাঠদান নিশ্চিত করা হয়।', 'ভর্তি চলছে — বিস্তারিত তারিখ জানতে যোগাযোগ করুন।', 'ক্লাসের সময়সূচি জানতে অফিসে যোগাযোগ করুন।', '/divisions/quran.webp', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionInfo" WHERE "division" = 'quran');
UPDATE "DivisionInfo" SET "img" = '/divisions/quran.webp', "updatedAt" = NOW() WHERE "division" = 'quran' AND "img" = '';
INSERT INTO "DivisionInfo" ("division", "name", "sub", "tagline", "about", "dates", "schedule", "img", "createdAt", "updatedAt")
SELECT 'coaching', 'আদর্শ কোচিং', 'বিভাগ', 'পঞ্চম থেকে দশম শ্রেণি — অভিজ্ঞ শিক্ষকের তত্ত্বাবধানে নিয়মিত ক্লাস, পরীক্ষা ও রুটিন।', 'আদর্শ কোচিং বিভাগে পঞ্চম থেকে দশম শ্রেণির শিক্ষার্থীদের জন্য সকল বিষয়ে নিয়মিত ক্লাস হয়। ছোট ব্যাচে প্রত্যেক শিক্ষার্থীর প্রতি আলাদা নজর দেওয়া হয় এবং সাপ্তাহিক ও মাসিক পরীক্ষার মাধ্যমে নিয়মিত মূল্যায়ন করা হয়।', 'ভর্তি চলছে — পঞ্চম থেকে দশম শ্রেণিতে ভর্তি চলছে।', 'ক্লাস সকালে হয় — বিস্তারিত রুটিন প্রথম পাতার রুটিন অংশে দেখুন।', '/divisions/coaching.webp', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionInfo" WHERE "division" = 'coaching');
UPDATE "DivisionInfo" SET "img" = '/divisions/coaching.webp', "updatedAt" = NOW() WHERE "division" = 'coaching' AND "img" = '';
INSERT INTO "DivisionInfo" ("division", "name", "sub", "tagline", "about", "dates", "schedule", "img", "createdAt", "updatedAt")
SELECT 'computer', 'কম্পিউটার', 'ট্রেনিং', 'হাতে-কলমে কম্পিউটার শিক্ষা — অফিস, গ্রাফিক্স ও কোডিং।', 'কম্পিউটার ট্রেনিং বিভাগে হাতে-কলমে কম্পিউটার শিক্ষা দেওয়া হয়। প্রত্যেক প্রশিক্ষণার্থীর জন্য আলাদা কম্পিউটারে অনুশীলনের ব্যবস্থা রয়েছে এবং কোর্স শেষে সার্টিফিকেট দেওয়া হয়।', 'ভর্তি চলছে — ব্যাচ পূর্ণ হলে নতুন ব্যাচ শুরু হয়। বিস্তারিত জানতে যোগাযোগ করুন।', 'দিবা ও সান্ধ্য ব্যাচ — ব্যাচের সময়সূচি জানতে অফিসে যোগাযোগ করুন।', '/divisions/computer.webp', NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionInfo" WHERE "division" = 'computer');
UPDATE "DivisionInfo" SET "img" = '/divisions/computer.webp', "updatedAt" = NOW() WHERE "division" = 'computer' AND "img" = '';

-- ---- Division docs (match by division + text or sortOrder) ----
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'madrasa' AND ("text" = 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি' OR "sortOrder" = 0));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'madrasa' AND ("text" = 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি' OR "sortOrder" = 1));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'madrasa' AND ("text" = 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি' OR "sortOrder" = 2));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'madrasa' AND ("text" = 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)' OR "sortOrder" = 3));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'অভিভাবকের মোবাইল নম্বর', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'madrasa' AND ("text" = 'অভিভাবকের মোবাইল নম্বর' OR "sortOrder" = 4));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'quran' AND ("text" = 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি' OR "sortOrder" = 0));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'quran' AND ("text" = 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি' OR "sortOrder" = 1));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'quran' AND ("text" = 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি' OR "sortOrder" = 2));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'quran' AND ("text" = 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)' OR "sortOrder" = 3));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'অভিভাবকের মোবাইল নম্বর', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'quran' AND ("text" = 'অভিভাবকের মোবাইল নম্বর' OR "sortOrder" = 4));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'coaching' AND ("text" = 'শিক্ষার্থীর অনলাইন জন্ম নিবন্ধন সনদের ফটোকপি' OR "sortOrder" = 0));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'coaching' AND ("text" = 'শিক্ষার্থীর সদ্য তোলা ২ কপি পাসপোর্ট সাইজের রঙিন ছবি' OR "sortOrder" = 1));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'coaching' AND ("text" = 'পিতা ও মাতার জাতীয় পরিচয়পত্রের (NID) ফটোকপি' OR "sortOrder" = 2));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'coaching' AND ("text" = 'পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র ও নম্বরপত্র (প্রযোজ্য ক্ষেত্রে)' OR "sortOrder" = 3));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'অভিভাবকের মোবাইল নম্বর', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'coaching' AND ("text" = 'অভিভাবকের মোবাইল নম্বর' OR "sortOrder" = 4));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'জন্ম নিবন্ধন অথবা জাতীয় পরিচয়পত্রের (NID) ফটোকপি', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'computer' AND ("text" = 'জন্ম নিবন্ধন অথবা জাতীয় পরিচয়পত্রের (NID) ফটোকপি' OR "sortOrder" = 0));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'সদ্য তোলা ২ কপি পাসপোর্ট সাইজের ছবি', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'computer' AND ("text" = 'সদ্য তোলা ২ কপি পাসপোর্ট সাইজের ছবি' OR "sortOrder" = 1));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'সর্বশেষ শিক্ষাগত সনদের ফটোকপি (প্রযোজ্য ক্ষেত্রে)', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'computer' AND ("text" = 'সর্বশেষ শিক্ষাগত সনদের ফটোকপি (প্রযোজ্য ক্ষেত্রে)' OR "sortOrder" = 2));
INSERT INTO "DivisionDoc" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'অভিভাবকের মোবাইল নম্বর', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionDoc" WHERE "division" = 'computer' AND ("text" = 'অভিভাবকের মোবাইল নম্বর' OR "sortOrder" = 3));

-- ---- Division courses (match by division + name) ----
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'নূরানী / তালিমুল কুরআন', 'শিশু শ্রেণি থেকে ৩য় শ্রেণি — সহীহ-শুদ্ধ কুরআন তেলাওয়াত, আমপারা ও হাদীস মুখস্থ।', '', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'madrasa' AND "name" = 'নূরানী / তালিমুল কুরআন');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'ইবতেদায়ী বিভাগ', 'প্রাথমিক স্তর — কুরআন, আরবি, বাংলা, ইংরেজি ও গণিত।', '', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'madrasa' AND "name" = 'ইবতেদায়ী বিভাগ');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'দাখিল বিভাগ', 'মাধ্যমিক স্তর — কুরআন ও আধুনিক শিক্ষার সমন্বয়ে পাঠদান।', '', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'madrasa' AND "name" = 'দাখিল বিভাগ');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'শিশু শ্রেণি', 'নূরানী কায়দা ও প্রাথমিক কুরআন শিক্ষা।', '', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'quran' AND "name" = 'শিশু শ্রেণি');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', '১ম–৩য় শ্রেণি', 'নূরানী তালিমুল কুরআন — আমপারা ও হাদীস মুখস্থ।', '', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'quran' AND "name" = '১ম–৩য় শ্রেণি');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'নাযেরা বিভাগ', 'কুরআন নাযেরা (দেখে পড়া) সম্পন্ন করা।', '', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'quran' AND "name" = 'নাযেরা বিভাগ');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'হিফজুল কুরআন', 'পবিত্র কুরআন মুখস্থকরণ (হিফজ)।', '', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'quran' AND "name" = 'হিফজুল কুরআন');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'পঞ্চম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳৫০০', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'coaching' AND "name" = 'পঞ্চম শ্রেণি');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'ষষ্ঠ শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳৬০০', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'coaching' AND "name" = 'ষষ্ঠ শ্রেণি');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'সপ্তম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳৭০০', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'coaching' AND "name" = 'সপ্তম শ্রেণি');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'অষ্টম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳৮০০', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'coaching' AND "name" = 'অষ্টম শ্রেণি');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'নবম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳১০০০', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'coaching' AND "name" = 'নবম শ্রেণি');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'দশম শ্রেণি', 'সকল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও রুটিন।', '৳১০০০', true, 5, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'coaching' AND "name" = 'দশম শ্রেণি');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'কম্পিউটার অফিস অ্যাপ্লিকেশন', 'MS Word, Excel, PowerPoint, ইন্টারনেট ও ইমেইল।', '', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'computer' AND "name" = 'কম্পিউটার অফিস অ্যাপ্লিকেশন');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'গ্রাফিক্স ডিজাইন ও মাল্টিমিডিয়া', 'ডিজাইনের মৌলিক ধারণা ও প্রায়োগিক কাজ।', '', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'computer' AND "name" = 'গ্রাফিক্স ডিজাইন ও মাল্টিমিডিয়া');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'বেসিক কম্পিউটার', 'কম্পিউটারের মৌলিক ধারণা ও ব্যবহার।', '', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'computer' AND "name" = 'বেসিক কম্পিউটার');
INSERT INTO "DivisionCourse" ("division", "name", "detail", "fee", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'কোডিং (জুনিয়রদের জন্য)', 'ছোটদের জন্য প্রোগ্রামিংয়ের প্রাথমিক ধারণা।', '', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionCourse" WHERE "division" = 'computer' AND "name" = 'কোডিং (জুনিয়রদের জন্য)');

-- ---- Division features (match by division + text) ----
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'অভিজ্ঞ শিক্ষক', 'প্রতিটি বিষয়ে অভিজ্ঞ ও যত্নশীল শিক্ষক।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'প্রতিটি বিষয়ে অভিজ্ঞ ও যত্নশীল শিক্ষক।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'ছোট ব্যাচে পড়ানো', 'ছোট ব্যাচে প্রত্যেক ছাত্রের প্রতি আলাদা নজর।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'ছোট ব্যাচে প্রত্যেক ছাত্রের প্রতি আলাদা নজর।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'সাপ্তাহিক রুটিন', 'সপ্তাহজুড়ে সাজানো রুটিনে ধারাবাহিক পড়াশোনা।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'সপ্তাহজুড়ে সাজানো রুটিনে ধারাবাহিক পড়াশোনা।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'সাপ্তাহিক ও মাসিক পরীক্ষার ব্যবস্থা', 'নিয়মিত মূল্যায়ন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'নিয়মিত মূল্যায়ন।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', '', 'পাঠ্য বইয়ের প্রতিটি অধ্যায়ের উপর স্পেশাল শীট প্রদান।', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'পাঠ্য বইয়ের প্রতিটি অধ্যায়ের উপর স্পেশাল শীট প্রদান।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', '', 'সাপ্তাহিক ও মাসিক পরীক্ষায় ৮০% এর বেশি নম্বর পাওয়া শিক্ষার্থীদের পুরস্কৃত করা।', true, 5, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'সাপ্তাহিক ও মাসিক পরীক্ষায় ৮০% এর বেশি নম্বর পাওয়া শিক্ষার্থীদের পুরস্কৃত করা।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', '', 'শিক্ষার্থীদের প্রতিটি পরীক্ষায় ন্যূনতম ৫০% নম্বর পাওয়া বাধ্যতামূলক। অন্যথায় নিয়ম অনুযায়ী শাস্তিমূলক ব্যবস্থা গ্রহণ করা হবে।', true, 6, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'শিক্ষার্থীদের প্রতিটি পরীক্ষায় ন্যূনতম ৫০% নম্বর পাওয়া বাধ্যতামূলক। অন্যথায় নিয়ম অনুযায়ী শাস্তিমূলক ব্যবস্থা গ্রহণ করা হবে।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', '', 'অভিভাবকের মতামত গ্রহণ।', true, 7, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'অভিভাবকের মতামত গ্রহণ।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', '', 'শান্ত ও নিরিবিলি পরিবেশে পাঠদান।', true, 8, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'শান্ত ও নিরিবিলি পরিবেশে পাঠদান।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', '', 'শিক্ষার্থীদের দুর্বল বিষয়গুলোতে গুরুত্ব প্রদান।', true, 9, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'শিক্ষার্থীদের দুর্বল বিষয়গুলোতে গুরুত্ব প্রদান।');
INSERT INTO "DivisionFeature" ("division", "title", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', '', 'শিক্ষার্থীদের কাঙ্ক্ষিত ফলাফল না হওয়ার কারণ অনুসন্ধান পূর্বক যথাযথ ব্যবস্থা নেওয়া।', true, 10, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "DivisionFeature" WHERE "division" = 'coaching' AND "text" = 'শিক্ষার্থীদের কাঙ্ক্ষিত ফলাফল না হওয়ার কারণ অনুসন্ধান পূর্বক যথাযথ ব্যবস্থা নেওয়া।');

-- ---- Admission steps (match by division + text) ----
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'madrasa' AND "text" = 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'madrasa' AND "text" = 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'madrasa' AND "text" = 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'madrasa', 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'madrasa' AND "text" = 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'quran' AND "text" = 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'quran' AND "text" = 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'quran' AND "text" = 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'quran', 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'quran' AND "text" = 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'coaching' AND "text" = 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'coaching' AND "text" = 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'coaching' AND "text" = 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'coaching', 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'coaching' AND "text" = 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'কোর্স নির্বাচন — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) পছন্দের কোর্স সম্পর্কে জানুন।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'computer' AND "text" = 'কোর্স নির্বাচন — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) পছন্দের কোর্স সম্পর্কে জানুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'computer' AND "text" = 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'computer' AND "text" = 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।');
INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'computer', 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত কোর্স ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "AdmissionStep" WHERE "division" = 'computer' AND "text" = 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত কোর্স ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।');

-- ---- Class details (match by key; fill blank group/paymentInfo) ----
INSERT INTO "ClassDetail" ("key", "name", "subjects", "description", "fee", "group", "paymentInfo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'পঞ্চম শ্রেণি', 'বাংলা, ইংরেজি, গণিত ও বিজ্ঞান', 'পঞ্চম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 500, 'ক্লাস ৫-৮', 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassDetail" WHERE "key" = 'five');
UPDATE "ClassDetail" SET "group" = 'ক্লাস ৫-৮', "updatedAt" = NOW() WHERE "key" = 'five' AND "group" = '';
UPDATE "ClassDetail" SET "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', "updatedAt" = NOW() WHERE "key" = 'five' AND "paymentInfo" = '';
INSERT INTO "ClassDetail" ("key", "name", "subjects", "description", "fee", "group", "paymentInfo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'ষষ্ঠ শ্রেণি', 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়', 'ষষ্ঠ শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 600, 'ক্লাস ৫-৮', 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassDetail" WHERE "key" = 'six');
UPDATE "ClassDetail" SET "group" = 'ক্লাস ৫-৮', "updatedAt" = NOW() WHERE "key" = 'six' AND "group" = '';
UPDATE "ClassDetail" SET "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', "updatedAt" = NOW() WHERE "key" = 'six' AND "paymentInfo" = '';
INSERT INTO "ClassDetail" ("key", "name", "subjects", "description", "fee", "group", "paymentInfo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'সপ্তম শ্রেণি', 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়', 'সপ্তম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 700, 'ক্লাস ৫-৮', 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassDetail" WHERE "key" = 'seven');
UPDATE "ClassDetail" SET "group" = 'ক্লাস ৫-৮', "updatedAt" = NOW() WHERE "key" = 'seven' AND "group" = '';
UPDATE "ClassDetail" SET "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', "updatedAt" = NOW() WHERE "key" = 'seven' AND "paymentInfo" = '';
INSERT INTO "ClassDetail" ("key", "name", "subjects", "description", "fee", "group", "paymentInfo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'অষ্টম শ্রেণি', 'বাংলা, ইংরেজি, গণিত, বিজ্ঞান ও বাংলাদেশ ও বিশ্বপরিচয়', 'অষ্টম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের বার্ষিক পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 800, 'ক্লাস ৫-৮', 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassDetail" WHERE "key" = 'eight');
UPDATE "ClassDetail" SET "group" = 'ক্লাস ৫-৮', "updatedAt" = NOW() WHERE "key" = 'eight' AND "group" = '';
UPDATE "ClassDetail" SET "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', "updatedAt" = NOW() WHERE "key" = 'eight' AND "paymentInfo" = '';
INSERT INTO "ClassDetail" ("key", "name", "subjects", "description", "fee", "group", "paymentInfo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'নবম শ্রেণি', 'বাংলা, ইংরেজি, গণিত, পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান', 'নবম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের এসএসসি পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 1000, 'এসএসসি', 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassDetail" WHERE "key" = 'nine');
UPDATE "ClassDetail" SET "group" = 'এসএসসি', "updatedAt" = NOW() WHERE "key" = 'nine' AND "group" = '';
UPDATE "ClassDetail" SET "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', "updatedAt" = NOW() WHERE "key" = 'nine' AND "paymentInfo" = '';
INSERT INTO "ClassDetail" ("key", "name", "subjects", "description", "fee", "group", "paymentInfo", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'দশম শ্রেণি', 'বাংলা, ইংরেজি, গণিত, পদার্থবিজ্ঞান, রসায়ন ও জীববিজ্ঞান', 'দশম শ্রেণির সকল মূল বিষয়ে নিয়মিত ক্লাস, সাপ্তাহিক পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীদের এসএসসি পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।', 1000, 'এসএসসি', 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', true, 5, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassDetail" WHERE "key" = 'ten');
UPDATE "ClassDetail" SET "group" = 'এসএসসি', "updatedAt" = NOW() WHERE "key" = 'ten' AND "group" = '';
UPDATE "ClassDetail" SET "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।', "updatedAt" = NOW() WHERE "key" = 'ten' AND "paymentInfo" = '';

-- ---- Class features (match by classKey + text) ----
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'five' AND "text" = 'সকল মূল বিষয়ে নিয়মিত ক্লাস');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'five' AND "text" = 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'five' AND "text" = 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'five' AND "text" = 'নিয়মিত হোমওয়ার্ক ও অনুশীলন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'five' AND "text" = 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'six' AND "text" = 'সকল মূল বিষয়ে নিয়মিত ক্লাস');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'six' AND "text" = 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'six' AND "text" = 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'six' AND "text" = 'নিয়মিত হোমওয়ার্ক ও অনুশীলন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'six' AND "text" = 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'seven' AND "text" = 'সকল মূল বিষয়ে নিয়মিত ক্লাস');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'seven' AND "text" = 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'seven' AND "text" = 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'seven' AND "text" = 'নিয়মিত হোমওয়ার্ক ও অনুশীলন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'seven' AND "text" = 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'eight' AND "text" = 'সকল মূল বিষয়ে নিয়মিত ক্লাস');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'eight' AND "text" = 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'eight' AND "text" = 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'eight' AND "text" = 'নিয়মিত হোমওয়ার্ক ও অনুশীলন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'eight' AND "text" = 'মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'nine' AND "text" = 'সকল মূল বিষয়ে নিয়মিত ক্লাস');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'nine' AND "text" = 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'nine' AND "text" = 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'nine' AND "text" = 'নিয়মিত হোমওয়ার্ক ও অনুশীলন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'nine' AND "text" = 'মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'সকল মূল বিষয়ে নিয়মিত ক্লাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'ten' AND "text" = 'সকল মূল বিষয়ে নিয়মিত ক্লাস');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'ten' AND "text" = 'সাপ্তাহিক পরীক্ষা ও মূল্যায়ন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'ten' AND "text" = 'অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'নিয়মিত হোমওয়ার্ক ও অনুশীলন', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'ten' AND "text" = 'নিয়মিত হোমওয়ার্ক ও অনুশীলন');
INSERT INTO "ClassFeature" ("classKey", "text", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFeature" WHERE "classKey" = 'ten' AND "text" = 'মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি');

-- ---- Class accordion (match by classKey + title) ----
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'five' AND "title" = 'ক্লাসের পড়া ক্লাসেই শেষ');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'five' AND "title" = 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'five' AND "title" = 'বছরজুড়ে সাপোর্ট ও গাইডলাইন');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'five' AND "title" = 'এক্সপার্ট টিচার প্যানেল');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'five' AND "title" = 'সাফল্যের ধারাবাহিকতা');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'six' AND "title" = 'ক্লাসের পড়া ক্লাসেই শেষ');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'six' AND "title" = 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'six' AND "title" = 'বছরজুড়ে সাপোর্ট ও গাইডলাইন');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'six' AND "title" = 'এক্সপার্ট টিচার প্যানেল');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'six' AND "title" = 'সাফল্যের ধারাবাহিকতা');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'seven' AND "title" = 'ক্লাসের পড়া ক্লাসেই শেষ');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'seven' AND "title" = 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'seven' AND "title" = 'বছরজুড়ে সাপোর্ট ও গাইডলাইন');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'seven' AND "title" = 'এক্সপার্ট টিচার প্যানেল');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'seven' AND "title" = 'সাফল্যের ধারাবাহিকতা');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'eight' AND "title" = 'ক্লাসের পড়া ক্লাসেই শেষ');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'eight' AND "title" = 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'eight' AND "title" = 'বছরজুড়ে সাপোর্ট ও গাইডলাইন');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'eight' AND "title" = 'এক্সপার্ট টিচার প্যানেল');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'eight' AND "title" = 'সাফল্যের ধারাবাহিকতা');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'nine' AND "title" = 'ক্লাসের পড়া ক্লাসেই শেষ');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'nine' AND "title" = 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'nine' AND "title" = 'বছরজুড়ে সাপোর্ট ও গাইডলাইন');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'nine' AND "title" = 'এক্সপার্ট টিচার প্যানেল');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'nine' AND "title" = 'সাফল্যের ধারাবাহিকতা');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'ten' AND "title" = 'ক্লাসের পড়া ক্লাসেই শেষ');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'ten' AND "title" = 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'ten' AND "title" = 'বছরজুড়ে সাপোর্ট ও গাইডলাইন');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'ten' AND "title" = 'এক্সপার্ট টিচার প্যানেল');
INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassAccordion" WHERE "classKey" = 'ten' AND "title" = 'সাফল্যের ধারাবাহিকতা');

-- ---- Class exclusive (match by classKey + title) ----
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'five' AND "title" = 'সাপ্তাহিক মডেল টেস্ট');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'five' AND "title" = 'বিশেষ সাজেশন');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'six' AND "title" = 'সাপ্তাহিক মডেল টেস্ট');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'six' AND "title" = 'বিশেষ সাজেশন');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'seven' AND "title" = 'সাপ্তাহিক মডেল টেস্ট');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'seven' AND "title" = 'বিশেষ সাজেশন');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'eight' AND "title" = 'সাপ্তাহিক মডেল টেস্ট');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'eight' AND "title" = 'বিশেষ সাজেশন');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'nine' AND "title" = 'সাপ্তাহিক মডেল টেস্ট');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'nine' AND "title" = 'বিশেষ সাজেশন');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'ten' AND "title" = 'সাপ্তাহিক মডেল টেস্ট');
INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassExclusive" WHERE "classKey" = 'ten' AND "title" = 'বিশেষ সাজেশন');

-- ---- Class syllabus (match by classKey + subject) ----
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'five' AND "subject" = 'বাংলা');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'five' AND "subject" = 'ইংরেজি');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'গণিত', 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'five' AND "subject" = 'গণিত');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'বিজ্ঞান', 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'five' AND "subject" = 'বিজ্ঞান');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'six' AND "subject" = 'বাংলা');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'six' AND "subject" = 'ইংরেজি');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'গণিত', 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'six' AND "subject" = 'গণিত');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'বিজ্ঞান', 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'six' AND "subject" = 'বিজ্ঞান');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'বাংলাদেশ ও বিশ্বপরিচয়', 'ইতিহাস, ভূগোল ও নাগরিক জীবন', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'six' AND "subject" = 'বাংলাদেশ ও বিশ্বপরিচয়');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'seven' AND "subject" = 'বাংলা');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'seven' AND "subject" = 'ইংরেজি');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'গণিত', 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'seven' AND "subject" = 'গণিত');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'বিজ্ঞান', 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'seven' AND "subject" = 'বিজ্ঞান');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'বাংলাদেশ ও বিশ্বপরিচয়', 'ইতিহাস, ভূগোল ও নাগরিক জীবন', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'seven' AND "subject" = 'বাংলাদেশ ও বিশ্বপরিচয়');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'eight' AND "subject" = 'বাংলা');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'eight' AND "subject" = 'ইংরেজি');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'গণিত', 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'eight' AND "subject" = 'গণিত');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'বিজ্ঞান', 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'eight' AND "subject" = 'বিজ্ঞান');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'বাংলাদেশ ও বিশ্বপরিচয়', 'ইতিহাস, ভূগোল ও নাগরিক জীবন', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'eight' AND "subject" = 'বাংলাদেশ ও বিশ্বপরিচয়');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'nine' AND "subject" = 'বাংলা');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'nine' AND "subject" = 'ইংরেজি');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'গণিত', 'বীজগণিত, জ্যামিতি ও ত্রিকোণমিতি', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'nine' AND "subject" = 'গণিত');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'পদার্থবিজ্ঞান', 'গতি, বল, শক্তি ও আলো', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'nine' AND "subject" = 'পদার্থবিজ্ঞান');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'রসায়ন', 'পদার্থের গঠন, মৌল ও রাসায়নিক বিক্রিয়া', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'nine' AND "subject" = 'রসায়ন');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'জীববিজ্ঞান', 'জীবন, পরিবেশ ও মানবদেহ', true, 5, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'nine' AND "subject" = 'জীববিজ্ঞান');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'ten' AND "subject" = 'বাংলা');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'ten' AND "subject" = 'ইংরেজি');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'গণিত', 'বীজগণিত, জ্যামিতি ও ত্রিকোণমিতি', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'ten' AND "subject" = 'গণিত');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'পদার্থবিজ্ঞান', 'গতি, বল, শক্তি ও আলো', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'ten' AND "subject" = 'পদার্থবিজ্ঞান');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'রসায়ন', 'পদার্থের গঠন, মৌল ও রাসায়নিক বিক্রিয়া', true, 4, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'ten' AND "subject" = 'রসায়ন');
INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'জীববিজ্ঞান', 'জীবন, পরিবেশ ও মানবদেহ', true, 5, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassSyllabus" WHERE "classKey" = 'ten' AND "subject" = 'জীববিজ্ঞান');

-- ---- Class FAQ (match by classKey + question) ----
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'five' AND "question" = 'ক্লাস কখন শুরু হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'five' AND "question" = 'কোথায় ক্লাস করতে হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'five' AND "question" = 'বেতন কীভাবে দেব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'five', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'five' AND "question" = 'ভর্তি কীভাবে হব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'six' AND "question" = 'ক্লাস কখন শুরু হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'six' AND "question" = 'কোথায় ক্লাস করতে হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'six' AND "question" = 'বেতন কীভাবে দেব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'six', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'six' AND "question" = 'ভর্তি কীভাবে হব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'seven' AND "question" = 'ক্লাস কখন শুরু হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'seven' AND "question" = 'কোথায় ক্লাস করতে হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'seven' AND "question" = 'বেতন কীভাবে দেব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'seven', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'seven' AND "question" = 'ভর্তি কীভাবে হব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'eight' AND "question" = 'ক্লাস কখন শুরু হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'eight' AND "question" = 'কোথায় ক্লাস করতে হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'eight' AND "question" = 'বেতন কীভাবে দেব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'eight', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'eight' AND "question" = 'ভর্তি কীভাবে হব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nine' AND "question" = 'ক্লাস কখন শুরু হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nine' AND "question" = 'কোথায় ক্লাস করতে হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nine' AND "question" = 'বেতন কীভাবে দেব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'nine', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'nine' AND "question" = 'ভর্তি কীভাবে হব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'ten' AND "question" = 'ক্লাস কখন শুরু হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'ten' AND "question" = 'কোথায় ক্লাস করতে হবে?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'ten' AND "question" = 'বেতন কীভাবে দেব?');
INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt")
SELECT 'ten', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "ClassFaq" WHERE "classKey" = 'ten' AND "question" = 'ভর্তি কীভাবে হব?');

-- ---- New-class section template (Setting JSON) ----
-- The default sections a newly added class gets (features, accordion,
-- exclusive, FAQ, syllabus topics, payment info) used to be hardcoded
-- in backend/src/routes/classDetails.ts. They now live in this Setting
-- row, editable from admin -> সেটিংস -> নতুন শ্রেণির ডিফল্ট লেখা.
-- {instituteName} / {address} / {phone} in a template text are filled
-- from the site settings when the rows are inserted for a new class.
INSERT INTO "Setting" ("key", "value", "createdAt", "updatedAt") VALUES
  ('নতুন শ্রেণির ডিফল্ট লেখা', '{"features": ["সকল মূল বিষয়ে নিয়মিত ক্লাস", "সাপ্তাহিক পরীক্ষা ও মূল্যায়ন", "অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান", "নিয়মিত হোমওয়ার্ক ও অনুশীলন", "মডেল টেস্ট ও বার্ষিক পরীক্ষার প্রস্তুতি"], "featuresSsc": ["সকল মূল বিষয়ে নিয়মিত ক্লাস", "সাপ্তাহিক পরীক্ষা ও মূল্যায়ন", "অভিজ্ঞ শিক্ষকবৃন্দের তত্ত্বাবধান", "নিয়মিত হোমওয়ার্ক ও অনুশীলন", "মডেল টেস্ট ও এসএসসি পরীক্ষার প্রস্তুতি"], "accordion": [{"title": "ক্লাসের পড়া ক্লাসেই শেষ", "description": "প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।"}, {"title": "পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি", "description": "পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।"}, {"title": "বছরজুড়ে সাপোর্ট ও গাইডলাইন", "description": "বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।"}, {"title": "এক্সপার্ট টিচার প্যানেল", "description": "অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।"}, {"title": "সাফল্যের ধারাবাহিকতা", "description": "নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।"}], "exclusive": [{"title": "সাপ্তাহিক মডেল টেস্ট", "description": "প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।"}, {"title": "বিশেষ সাজেশন", "description": "পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।"}], "faq": [{"question": "ক্লাস কখন শুরু হবে?", "answer": "সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।"}, {"question": "কোথায় ক্লাস করতে হবে?", "answer": "{instituteName}, {address} — ক্যাম্পাসে এসে ক্লাস করতে হবে।"}, {"question": "বেতন কীভাবে দেব?", "answer": "অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।"}, {"question": "ভর্তি কীভাবে হব?", "answer": "অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন {phone}।"}], "syllabusTopics": "এই বিষয়ের সম্পূর্ণ সিলেবাস ধরে ক্লাস ও পরীক্ষা নেওয়া হয়।", "paymentInfo": "অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: {phone}।"}', NOW(), NOW())
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
WHERE "Setting"."value" = '';

-- ---- Division banner image ----
-- The coaching division page banner was a hardcoded file path
-- (/divisions/coaching-banner-desktop.png, mobile variant alongside),
-- while DivisionInfo.img drives the homepage/other-division card
-- photo (/divisions/coaching.webp). One field cannot hold both
-- without changing what displays, so the banner gets its own column,
-- seeded with the current banner path. '' = fall back to img; both
-- blank = no banner section. Editable from /division-customize.
ALTER TABLE "DivisionInfo" ADD COLUMN IF NOT EXISTS "bannerImg" TEXT NOT NULL DEFAULT '';
UPDATE "DivisionInfo" SET "bannerImg" = '/divisions/coaching-banner-desktop.png', "updatedAt" = NOW()
WHERE "division" = 'coaching' AND "bannerImg" = '';
