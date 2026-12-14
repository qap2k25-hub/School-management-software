-- Homepage template system (2026-12-14): per-institution homepage
-- design template ('classic' | 'green-gold', assigned from the owner
-- panel; existing institutions keep 'classic') + the green-gold
-- class-page sections on ClassDetail (পাঠদানের সিস্টেম / শ্রেণিকক্ষে
-- যা যা থাকছে / আধুনিক শিক্ষার পাশাপাশি ইসলামি শিক্ষার সমন্বয় —
-- blank = section hidden). The principal's message
-- ('প্রতিষ্ঠান প্রধানের বাণী') is a Setting row, no column needed.
-- Develop only: NOT applied to the live Neon database until the
-- owner says deploy to main.

ALTER TABLE "Institution" ADD COLUMN "homepageTemplate" TEXT NOT NULL DEFAULT 'classic';
ALTER TABLE "ClassDetail" ADD COLUMN "teachingSystem" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassDetail" ADD COLUMN "classroomItems" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassDetail" ADD COLUMN "islamicIntegration" TEXT NOT NULL DEFAULT '';

-- Sample texts (2026-12-14, owner-approved): principal's message +
-- per-class section texts copied verbatim from the approved v76
-- preview. Seeded ONLY where blank — the owner's own later edits in
-- the admin panel are never overwritten by this migration. Editable
-- from /settings (প্রতিষ্ঠান প্রধানের বাণী) and /class-customize
-- (পাঠদানের সিস্টেম / শ্রেণিকক্ষে যা যা থাকছে / ইসলামি শিক্ষার
-- সমন্বয়, one item per line).
INSERT INTO "Setting" ("key", "value", "updatedAt")
VALUES ('প্রতিষ্ঠান প্রধানের বাণী', 'আসসালামু আলাইকুম। প্রতিটি শিশুর ভেতরেই লুকিয়ে আছে অসীম সম্ভাবনা। আমাদের কাজ সেই সুপ্ত প্রতিভাকে যত্ন, শৃঙ্খলা ও সঠিক দিকনির্দেশনার মাধ্যমে বিকশিত করা।
অনুসন্ধানী শিক্ষালয় পাবনায় আমরা শুধু পরীক্ষার ফলাফলের দিকে তাকাই না; শিক্ষার্থীর চরিত্র, নৈতিকতা ও আত্মবিশ্বাস গড়ে তোলাকেই সবচেয়ে বড় সাফল্য মনে করি। অভিভাবকদের আস্থা ও সহযোগিতাই আমাদের এগিয়ে যাওয়ার শক্তি।', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value"
WHERE "Setting"."value" = '';


-- প্লে
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('play', 'প্লে', 'খেলার ছলে শেখার মাধ্যমে শিশুর স্কুলজীবনের আনন্দময় সূচনা করা হয়। চাপ নয়—গান, ছড়া, ছবি, রঙ ও হাতে-কলমে কাজের ভেতর দিয়ে অক্ষর, সংখ্যা ও ভালো অভ্যাসের প্রথম ভিত তৈরি হয়।
ছড়া, গান ও গল্পের মাধ্যমে বাংলা ও ইংরেজি অক্ষর পরিচিতি
রঙ, আকার ও খেলনার সাহায্যে সংখ্যা ও গণনার ধারণা
ছবি আঁকা, রঙ করা ও হাতের কাজে সৃজনশীলতা
সালাম, দোয়া ও ভদ্র আচরণের প্রাথমিক অভ্যাস', 'ছোটদের উপযোগী নিরাপদ ও রঙিন শ্রেণিকক্ষে প্রতিটি শিশুর প্রতি আলাদা যত্ন নেওয়া হয়।
রঙিন শিক্ষা উপকরণ ও ছবির কার্ড
খেলনা ও হাতে-কলমে শেখার সরঞ্জাম
আরামদায়ক বসার ব্যবস্থা
পরিষ্কার ও নিরাপদ পরিবেশ
শিক্ষকের সার্বক্ষণিক তত্ত্বাবধান
খেলা ও বিশ্রামের সুযোগ', 'আধুনিক প্রাক-প্রাথমিক শিক্ষার পাশাপাশি শিশুদের ইসলামি আদব-কায়দার সঙ্গে পরিচিত করা হয়।
সালাম দেওয়া ও জবাব দেওয়ার অভ্যাস
খাবার ও ঘুমের ছোট দোয়া
আরবি হরফের প্রাথমিক পরিচিতি
সততা, ভাগাভাগি ও বড়দের সম্মান', false, -6, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- নার্সারি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('nursery', 'নার্সারি', 'পড়া-লেখার প্রস্তুতি আরও সুসংগঠিতভাবে এগিয়ে নেওয়া হয়। অক্ষর চেনা থেকে শব্দ গঠন, সংখ্যা লেখা থেকে সহজ গণনা—প্রতিটি ধাপ অনুশীলনের মাধ্যমে শেখানো হয়।
বাংলা ও ইংরেজি অক্ষর লেখার অনুশীলন
সহজ শব্দ পড়া ও ছবি দেখে চেনা
১–১০০ সংখ্যা ও সহজ যোগ-বিয়োগের ধারণা
মনোযোগ, শৃঙ্খলা ও নিজের কাজ নিজে করার অভ্যাস', 'নার্সারি শ্রেণিকক্ষে শেখা হয় আনন্দের পরিবেশে, যাতে শিশুরা স্কুলকে ভালোবাসতে শেখে।
বর্ণ ও সংখ্যার শিক্ষা চার্ট
ছবি আঁকা ও রঙের সরঞ্জাম
গল্পের বই ও ফ্ল্যাশ কার্ড
পরিষ্কার বসার ব্যবস্থা
শিক্ষকের ব্যক্তিগত মনোযোগ
দলগত খেলা ও কাজের সুযোগ', 'আধুনিক শিক্ষার ভিতের সঙ্গে কুরআন শিক্ষার প্রাথমিক প্রস্তুতি যুক্ত থাকে।
কায়দার হরফ পরিচিতি
ছোট ছোট দোয়া মুখস্থ
নামাজের প্রতি আগ্রহ তৈরি
ভালো আচরণ ও পরিষ্কার-পরিচ্ছন্নতা', false, -5, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- প্রথম শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('one', 'প্রথম শ্রেণি', 'প্রাথমিক শিক্ষার শক্ত ভিত গড়ে তোলা হয়। বাংলা ও ইংরেজি সাবলীলভাবে পড়া, সুন্দর হাতের লেখা এবং গণিতের মৌলিক ধারণা প্রতিদিনের অনুশীলনে আয়ত্ত করানো হয়।
বাংলা ও ইংরেজি রিডিংয়ে সাবলীলতা
সুন্দর ও পরিষ্কার হাতের লেখার অনুশীলন
যোগ, বিয়োগ ও সংখ্যার মৌলিক ধারণা
নিয়মিত বাড়ির কাজ ও শ্রেণি মূল্যায়ন', 'প্রথম শ্রেণির কক্ষে প্রতিটি শিক্ষার্থীর পড়া ও লেখার অগ্রগতি কাছ থেকে দেখা হয়।
বিষয়ভিত্তিক শিক্ষা চার্ট
পড়ার বই ও অনুশীলন খাতা
হোয়াইট বোর্ডে স্পষ্ট পাঠদান
পর্যাপ্ত আলো ও বাতাস
শিক্ষকের নিয়মিত পর্যবেক্ষণ
পাঠের পাশাপাশি খেলাধুলা', 'আধুনিক প্রাথমিক শিক্ষার সঙ্গে কুরআন ও ইসলামি আদবের শিক্ষা সমন্বিতভাবে দেওয়া হয়।
কায়দা ও আমপারার পাঠ
ছোট সূরা ও দোয়া মুখস্থ
ওজু ও নামাজের প্রাথমিক ধারণা
সত্যবাদিতা ও শৃঙ্খলার শিক্ষা', false, -4, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- দ্বিতীয় শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('two', 'দ্বিতীয় শ্রেণি', 'প্রথম শ্রেণির ভিতকে আরও মজবুত করে পড়া, লেখা ও গণিতে আত্মবিশ্বাস তৈরি করা হয়। শিক্ষার্থীরা ধীরে ধীরে নিজে পড়ে বুঝতে ও উত্তর লিখতে শেখে।
অনুচ্ছেদ পড়া ও প্রশ্নের উত্তর লেখা
ইংরেজি শব্দভান্ডার ও সহজ বাক্য গঠন
গুণ, ভাগ ও সমস্যা সমাধানের শুরু
সাপ্তাহিক মূল্যায়নে দুর্বলতা চিহ্নিতকরণ', 'দ্বিতীয় শ্রেণিতে অনুশীলনভিত্তিক পাঠদানে প্রতিটি শিক্ষার্থীকে সক্রিয় রাখা হয়।
রিডিং ও লেখার অনুশীলন উপকরণ
গণিত শেখার সহায়ক সরঞ্জাম
শ্রেণিকক্ষের শিক্ষা চার্ট
সাজানো বসার ব্যবস্থা
শিক্ষকের ব্যক্তিগত নির্দেশনা
দলগত পাঠ ও আলোচনা', 'আধুনিক শিক্ষার পাশাপাশি কুরআন পাঠ ও ইসলামি মূল্যবোধের চর্চা অব্যাহত থাকে।
আমপারা ও কুরআন পাঠের অনুশীলন
দৈনন্দিন দোয়া ও সূরা মুখস্থ
নামাজের আদব ও অভ্যাস
বড়দের সম্মান ও ছোটদের স্নেহ', false, -3, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- তৃতীয় শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('three', 'তৃতীয় শ্রেণি', 'বিষয়ভিত্তিক শেখার পরিধি বাড়ে এবং শিক্ষার্থীরা বিজ্ঞানসহ নতুন বিষয়ের সঙ্গে পরিচিত হয়। বোঝার পাশাপাশি নিজের ভাষায় উত্তর লেখার দক্ষতা গড়ে তোলা হয়।
বাংলা ও ইংরেজিতে বোধগম্যতা ও লেখার দক্ষতা
গণিতে যুক্তিভিত্তিক সমস্যা সমাধান
বিজ্ঞানের প্রাথমিক ধারণা ও পর্যবেক্ষণ
নিয়মিত পরীক্ষা ও ফলাফল বিশ্লেষণ', 'তৃতীয় শ্রেণির কক্ষে প্রশ্ন করা, আলোচনা ও অনুশীলনের মাধ্যমে শেখাকে প্রাণবন্ত রাখা হয়।
বিষয়ভিত্তিক চার্ট ও মডেল
বিজ্ঞান শেখার সহায়ক উপকরণ
পাঠ্যবই ও অনুশীলনী
পরিষ্কার ও সাজানো পরিবেশ
শিক্ষকের নিয়মিত ফিডব্যাক
সহপাঠীদের সঙ্গে দলগত কাজ', 'আধুনিক জ্ঞানচর্চার সঙ্গে ইসলামি শিক্ষা ও চরিত্র গঠনের সমন্বয় রাখা হয়।
শুদ্ধ উচ্চারণে কুরআন তিলাওয়াত
আরবি ভাষার প্রাথমিক পাঠ
নামাজ ও রোজার মৌলিক শিক্ষা
আখলাক ও সামাজিক আচরণ', false, -2, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- চতুর্থ শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('four', 'চতুর্থ শ্রেণি', 'পঞ্চম শ্রেণির প্রস্তুতির ভিত তৈরি করা হয়। পাঠ বোঝা, নোট করা, সময়মতো উত্তর লেখা এবং পরীক্ষার কৌশল ধাপে ধাপে শেখানো হয়।
সব বিষয়ে ধারণা পরিষ্কার করে পাঠদান
সৃজনশীল ও সংক্ষিপ্ত প্রশ্নের অনুশীলন
গণিত ও ইংরেজিতে বিশেষ যত্ন
মাসিক পরীক্ষা ও অগ্রগতি মূল্যায়ন', 'চতুর্থ শ্রেণিতে শিক্ষার্থীদের স্বনির্ভরভাবে পড়ার অভ্যাস গড়ে তোলার দিকে গুরুত্ব দেওয়া হয়।
বিষয়ভিত্তিক শিক্ষা উপকরণ
অনুশীলন ও মডেল প্রশ্ন
হোয়াইট বোর্ড ও চার্ট
শান্ত পাঠের পরিবেশ
শিক্ষকের নিয়মিত মূল্যায়ন
প্রশ্নোত্তর ও আলোচনার সুযোগ', 'আধুনিক শিক্ষার সঙ্গে ইসলামি জ্ঞান ও নৈতিক শিক্ষার ভারসাম্য বজায় রাখা হয়।
কুরআন তিলাওয়াত ও তাজবীদের অনুশীলন
আরবি ও ইসলাম শিক্ষার পাঠ
নামাজের নিয়মিত অভ্যাস
সততা, দায়িত্ব ও শৃঙ্খলা', false, -1, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- পঞ্চম শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('five', 'পঞ্চম শ্রেণি', 'প্রাথমিক পর্যায়ের সমাপনী প্রস্তুতিকে কেন্দ্র করে পাঠদান সাজানো হয়। পুরো সিলেবাস শেষ করে পুনরাবৃত্তি, মডেল টেস্ট ও ভুল সংশোধনের মাধ্যমে শিক্ষার্থীদের আত্মবিশ্বাসী করা হয়।
সিলেবাসভিত্তিক পরিকল্পিত পাঠদান
নিয়মিত সাপ্তাহিক ও মাসিক পরীক্ষা
মডেল টেস্ট ও উত্তরপত্র বিশ্লেষণ
দুর্বল বিষয়ে আলাদা যত্ন', 'পঞ্চম শ্রেণির কক্ষে পরীক্ষা-প্রস্তুতির পাশাপাশি ধারণা পরিষ্কার রাখার দিকে সমান গুরুত্ব দেওয়া হয়।
মডেল প্রশ্ন ও অনুশীলনী
বিষয়ভিত্তিক চার্ট
পরীক্ষার উপযোগী পরিবেশ
শিক্ষকের নিয়মিত নির্দেশনা
ফলাফলভিত্তিক ফিডব্যাক
পুনরাবৃত্তি ও রিভিশনের সুযোগ', 'আধুনিক শিক্ষার সাফল্যের সঙ্গে ইসলামি মূল্যবোধে গড়ে ওঠাই আমাদের লক্ষ্য।
কুরআন ও আরবি পাঠের ধারাবাহিকতা
ইসলাম শিক্ষার মৌলিক বিষয়
জামাতে নামাজের অভ্যাস
নৈতিকতা ও আত্মশৃঙ্খলা', false, 0, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- ষষ্ঠ শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('six', 'ষষ্ঠ শ্রেণি', 'মাধ্যমিক পর্যায়ের শুরুতে সব বিষয়ের ভিত শক্ত করা হয়। নতুন বিষয়, বড় সিলেবাস ও ভিন্ন প্রশ্নধারার সঙ্গে শিক্ষার্থীদের ধীরে ধীরে অভ্যস্ত করা হয়।
বাংলা, ইংরেজি ও গণিতে ভিত মজবুতকরণ
বিজ্ঞান ও তথ্যপ্রযুক্তির ধারণা
নোট তৈরি ও নিজে পড়ার কৌশল
নিয়মিত পরীক্ষা ও মূল্যায়ন', 'ষষ্ঠ শ্রেণিতে বিষয়ভিত্তিক শিক্ষকের পাঠদানে প্রতিটি বিষয়ে গভীরতা আনা হয়।
বিষয়ভিত্তিক শিক্ষক
শিক্ষা চার্ট ও মডেল
অনুশীলনী ও প্রশ্নব্যাংক
সাজানো শ্রেণিকক্ষ
নিয়মিত ফিডব্যাক
দলগত আলোচনা ও উপস্থাপনা', 'আধুনিক মাধ্যমিক শিক্ষার সঙ্গে ইসলামি শিক্ষার সমন্বয়ে চরিত্রবান শিক্ষার্থী গড়ে তোলা হয়।
কুরআন ও হাদিসের প্রাথমিক পাঠ
আরবি ভাষা শিক্ষা
ফিকহ ও আকাইদের মৌলিক ধারণা
নামাজ ও ইসলামি জীবনাচরণ', false, 1, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- সপ্তম শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('seven', 'সপ্তম শ্রেণি', 'গণিত ও বিজ্ঞানে গভীরতা বাড়ানোর পাশাপাশি বাংলা ও ইংরেজি লেখার দক্ষতা উন্নত করা হয়। শিক্ষার্থীদের বিশ্লেষণী চিন্তা ও নিজে সমস্যা সমাধানের ক্ষমতা গড়ে তোলা হয়।
গণিতে ধাপে ধাপে সমস্যা সমাধান
বিজ্ঞানে পরীক্ষা ও পর্যবেক্ষণভিত্তিক শেখা
রচনা, অনুচ্ছেদ ও সৃজনশীল লেখা
পরীক্ষার মাধ্যমে অগ্রগতি যাচাই', 'সপ্তম শ্রেণির কক্ষে আলোচনা, অনুশীলন ও প্রশ্নোত্তরের মাধ্যমে পাঠকে সক্রিয় রাখা হয়।
বিষয়ভিত্তিক পাঠদান
বিজ্ঞান ও গণিতের সহায়ক উপকরণ
প্রশ্নব্যাংক ও অনুশীলনী
পরিষ্কার পাঠের পরিবেশ
শিক্ষকের নিয়মিত মূল্যায়ন
উপস্থাপনা ও দলগত কাজ', 'আধুনিক শিক্ষার অগ্রগতির সঙ্গে ইসলামি জ্ঞান ও আখলাকের চর্চা সমানভাবে এগিয়ে যায়।
কুরআন তিলাওয়াত ও অর্থ বোঝার চেষ্টা
আরবি ব্যাকরণের প্রাথমিক পাঠ
সীরাত ও ইসলামি ইতিহাস
নৈতিকতা ও সামাজিক দায়িত্ব', false, 2, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- অষ্টম শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('eight', 'অষ্টম শ্রেণি', 'মাধ্যমিকের গুরুত্বপূর্ণ ধাপ হিসেবে অষ্টম শ্রেণিতে সিলেবাস শেষ করা, পুনরাবৃত্তি ও মডেল টেস্টের ওপর বিশেষ গুরুত্ব দেওয়া হয়, যাতে নবম শ্রেণির জন্য শক্ত প্রস্তুতি তৈরি হয়।
সব বিষয়ে পূর্ণাঙ্গ সিলেবাস সম্পন্ন
নিয়মিত মডেল টেস্ট ও মূল্যায়ন
দুর্বল অধ্যায়ে পুনরায় পাঠদান
পরীক্ষার সময় ব্যবস্থাপনার কৌশল', 'অষ্টম শ্রেণিতে ফলাফলভিত্তিক নির্দেশনায় প্রতিটি শিক্ষার্থীর অগ্রগতি নজরে রাখা হয়।
বিষয়ভিত্তিক শিক্ষক
মডেল প্রশ্ন ও প্রশ্নব্যাংক
রিভিশন ক্লাসের সুযোগ
পরীক্ষার উপযোগী পরিবেশ
নিয়মিত ফলাফল বিশ্লেষণ
শিক্ষকের ব্যক্তিগত পরামর্শ', 'আধুনিক শিক্ষায় দক্ষতার পাশাপাশি ইসলামি মূল্যবোধ ও আত্মশৃঙ্খলা গড়ে তোলা হয়।
কুরআন ও হাদিস অধ্যয়ন
আরবি ও ইসলাম শিক্ষার গভীর পাঠ
নামাজ ও ইবাদতের অভ্যাস
চরিত্র, সততা ও দায়িত্ববোধ', false, 3, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- নবম শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('nine', 'নবম শ্রেণি', 'দাখিল/এসএসসি প্রস্তুতির প্রথম বছর হিসেবে বিভাগ অনুযায়ী বিষয়ভিত্তিক গভীর পাঠদান করা হয়। ধারণা পরিষ্কার করা, বোর্ড প্রশ্নের ধারা বোঝা ও নিয়মিত অনুশীলনই এই শ্রেণির মূল লক্ষ্য।
বিভাগ অনুযায়ী বিষয়ভিত্তিক পাঠদান
বোর্ড প্রশ্নের ধারা অনুযায়ী অনুশীলন
বিজ্ঞান/মানবিক/ব্যবসায় শিক্ষায় বিশেষ যত্ন
সাপ্তাহিক ও মাসিক পরীক্ষা', 'নবম শ্রেণিতে অভিজ্ঞ বিষয়ভিত্তিক শিক্ষকের তত্ত্বাবধানে পরীক্ষামুখী প্রস্তুতি এগিয়ে যায়।
অভিজ্ঞ বিষয়ভিত্তিক শিক্ষক
বোর্ড প্রশ্ন ও প্রশ্নব্যাংক
অনুশীলনী ও নোট
শান্ত ও মনোযোগী পরিবেশ
নিয়মিত মূল্যায়ন ও ফিডব্যাক
দুর্বল বিষয়ে আলাদা নির্দেশনা', 'আধুনিক বোর্ড পরীক্ষার প্রস্তুতির সঙ্গে ইসলামি শিক্ষা ও নৈতিক জীবন গঠনের সমন্বয় থাকে।
কুরআন ও হাদিসের পাঠ
আরবি ভাষা ও সাহিত্য
ইসলামি আকিদা ও ফিকহ
নামাজ, আখলাক ও আত্মশৃঙ্খলা', false, 4, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;


-- দশম শ্রেণি
INSERT INTO "ClassDetail" ("key", "name", "teachingSystem", "classroomItems", "islamicIntegration", "active", "sortOrder", "updatedAt")
VALUES ('ten', 'দশম শ্রেণি', 'দাখিল/এসএসসি পরীক্ষার চূড়ান্ত প্রস্তুতির বছর। সিলেবাস শেষ করে অধ্যায়ভিত্তিক রিভিশন, মডেল টেস্ট, উত্তর লেখার কৌশল ও ভুল সংশোধনের মাধ্যমে শিক্ষার্থীদের পরীক্ষার জন্য সম্পূর্ণ প্রস্তুত করা হয়।
পূর্ণ সিলেবাস ও অধ্যায়ভিত্তিক রিভিশন
নিয়মিত মডেল টেস্ট ও বোর্ড প্রশ্ন অনুশীলন
উত্তর লেখা ও সময় ব্যবস্থাপনার কৌশল
ফলাফল বিশ্লেষণ করে ব্যক্তিগত নির্দেশনা', 'দশম শ্রেণির কক্ষে পরীক্ষাকেন্দ্রিক শৃঙ্খলা ও মনোযোগী পরিবেশ বজায় রাখা হয়।
অভিজ্ঞ বিষয়ভিত্তিক শিক্ষক
মডেল টেস্ট ও প্রশ্নব্যাংক
রিভিশন ও সাজেশনভিত্তিক অনুশীলন
পরীক্ষার উপযোগী পরিবেশ
উত্তরপত্র মূল্যায়ন ও ফিডব্যাক
ব্যক্তিগত পরামর্শের সুযোগ', 'বোর্ড পরীক্ষায় সাফল্যের পাশাপাশি ইসলামি মূল্যবোধে গড়ে ওঠা শিক্ষার্থীই আমাদের প্রত্যাশা।
কুরআন ও হাদিস অধ্যয়নের ধারাবাহিকতা
আরবি ও ইসলাম শিক্ষার পূর্ণাঙ্গ পাঠ
নামাজ ও ইবাদতে নিয়মিত থাকা
সততা, ধৈর্য ও দায়িত্ববোধ', false, 5, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "teachingSystem" = CASE WHEN "ClassDetail"."teachingSystem" = '' THEN EXCLUDED."teachingSystem" ELSE "ClassDetail"."teachingSystem" END,
  "classroomItems" = CASE WHEN "ClassDetail"."classroomItems" = '' THEN EXCLUDED."classroomItems" ELSE "ClassDetail"."classroomItems" END,
  "islamicIntegration" = CASE WHEN "ClassDetail"."islamicIntegration" = '' THEN EXCLUDED."islamicIntegration" ELSE "ClassDetail"."islamicIntegration" END;
