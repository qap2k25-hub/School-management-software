-- Money/settings/contact data out of code into the DB (2026-12-13, Batch 2).
-- User rule: no institution input data in code. Every value below is
-- exactly the current live value that used to be hardcoded, so nothing
-- changes visually or behaviourally on deploy. Inserts fill only
-- missing/blank rows — an admin-edited value is never overwritten.
-- All of it is editable afterwards from admin → সেটিংস (banner text
-- from /banner-settings, attendance from /attendance/settings, routine
-- times/range from the routine page + settings).

-- ---- Setting: institution identity / contact / slogan / goal ----
INSERT INTO "Setting" ("key", "value", "createdAt", "updatedAt") VALUES
  ('প্রতিষ্ঠানের নাম', 'অনুসন্ধানী শিক্ষালয় পাবনা', NOW(), NOW()),
  ('প্রতিষ্ঠানের ইংরেজি নাম', 'Quest Academy Pabna', NOW(), NOW()),
  ('ঠিকানা', 'শিবপুর, আটঘরিয়া, পাবনা', NOW(), NOW()),
  ('প্রতিষ্ঠানের ইংরেজি ঠিকানা', 'Shibpur, Atgharia, Pabna', NOW(), NOW()),
  ('মোবাইল নম্বর', '০১৭৭৬-৯৯৭৬৮৮', NOW(), NOW()),
  ('ইমেইল', 'qap2k25@gmail.com', NOW(), NOW()),
  ('শিক্ষাবর্ষ', '2026', NOW(), NOW()),
  ('স্লোগান', 'সুপ্ত প্রতিভা বিকাশের সোপান – অনুসন্ধান', NOW(), NOW()),
  ('লক্ষ্য উদ্দেশ্য', 'অনুসন্ধানী পাঠদানের মাধ্যমে শিক্ষার্থীদের দুর্বলতা কাটিয়ে সুপ্ত প্রতিভার বিকাশ ঘটানো এবং কাঙ্ক্ষিত সাফল্য ও নৈতিক উৎকর্ষ সাধনের মাধ্যমে তাদের যোগ্য নাগরিক হিসেবে গড়ে তোলা।', NOW(), NOW()),
  ('SMS সেন্ডার আইডি', 'QAP', NOW(), NOW())
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
WHERE "Setting"."value" = '';

-- ---- Setting: admission form fee + send-money numbers ----
-- ভর্তি ফরম ফি was the hardcoded FORM_FEE=100. The legacy 'ভর্তি ফি'
-- setting is deliberately untouched.
INSERT INTO "Setting" ("key", "value", "createdAt", "updatedAt") VALUES
  ('ভর্তি ফরম ফি', '100', NOW(), NOW()),
  ('বিকাশ সেন্ড মানি নম্বর', '01776997688', NOW(), NOW()),
  ('নগদ সেন্ড মানি নম্বর', '01776997688', NOW(), NOW())
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
WHERE "Setting"."value" = '';

-- ---- Setting: social links + map coordinates ----
-- Facebook is the real current URL. Instagram/YouTube/TikTok/Twitter
-- were dead '#' links in the footer — seeded empty, and the footer now
-- hides empty icons (Facebook + WhatsApp stay, as before).
INSERT INTO "Setting" ("key", "value", "createdAt", "updatedAt") VALUES
  ('ফেসবুক লিংক', 'https://www.facebook.com/Questacademypabna', NOW(), NOW()),
  ('ম্যাপ অক্ষাংশ', '24.0569908', NOW(), NOW()),
  ('ম্যাপ দ্রাঘিমাংশ', '89.3527286', NOW(), NOW())
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
WHERE "Setting"."value" = '';

INSERT INTO "Setting" ("key", "value", "createdAt", "updatedAt") VALUES
  ('ইনস্টাগ্রাম লিংক', '', NOW(), NOW()),
  ('ইউটিউব লিংক', '', NOW(), NOW()),
  ('টিকটক লিংক', '', NOW(), NOW()),
  ('টুইটার লিংক', '', NOW(), NOW())
ON CONFLICT ("key") DO NOTHING;

-- ---- Setting: admission-month proration policy (11 / 21 / 70) ----
INSERT INTO "Setting" ("key", "value", "createdAt", "updatedAt") VALUES
  ('প্রোরেশন কম শুরুর দিন', '11', NOW(), NOW()),
  ('প্রোরেশন অফিস শুরুর দিন', '21', NOW(), NOW()),
  ('প্রোরেশন শতাংশ', '70', NOW(), NOW())
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
WHERE "Setting"."value" = '';

-- ---- BannerSettings: seed the single row with the live banner text ----
INSERT INTO "BannerSettings" ("id", "isActive", "line1", "badge", "line3", "greenLabel", "greenText", "redLabel", "phone", "showPhoto", "createdAt", "updatedAt") VALUES
  (1, true, 'আদর্শ কোচিং বিভাগে', 'ভর্তি চলছে!', 'পঞ্চম শ্রেণী থেকে দশম শ্রেণী পর্যন্ত', 'ভর্তি হতে', 'ভর্তি হতে যোগাযোগ করুন', 'কল করুন', '০১৭৭৬-৯৯৭৬৮৮', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

-- ---- AttendanceSetting: seed the single row (07:00 + 15 min) ----
INSERT INTO "AttendanceSetting" ("id", "lateAfterMinutes", "startTime", "updatedAt") VALUES
  (1, 15, '07:00', NOW())
ON CONFLICT ("id") DO NOTHING;

-- ---- RoutineMeta: range + global period times ----
INSERT INTO "RoutineMeta" ("key", "value", "createdAt", "updatedAt") VALUES
  ('rangeDays', '17', NOW(), NOW()),
  ('rangeStart', '2026-12-15', NOW(), NOW()),
  ('periodTimes', '[{"period":1,"start":"07:10","end":"07:50"},{"period":2,"start":"07:51","end":"08:30"},{"period":3,"start":"08:31","end":"09:10"}]', NOW(), NOW())
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
WHERE "RoutineMeta"."value" = '';

-- ---- Column defaults: blank/0 (values live in the seeded rows) ----
ALTER TABLE "Admission" ALTER COLUMN "formFee" SET DEFAULT 0;
ALTER TABLE "BannerSettings" ALTER COLUMN "isActive" SET DEFAULT false;
ALTER TABLE "BannerSettings" ALTER COLUMN "line1" SET DEFAULT '';
ALTER TABLE "BannerSettings" ALTER COLUMN "badge" SET DEFAULT '';
ALTER TABLE "BannerSettings" ALTER COLUMN "line3" SET DEFAULT '';
ALTER TABLE "BannerSettings" ALTER COLUMN "greenLabel" SET DEFAULT '';
ALTER TABLE "BannerSettings" ALTER COLUMN "greenText" SET DEFAULT '';
ALTER TABLE "BannerSettings" ALTER COLUMN "redLabel" SET DEFAULT '';
ALTER TABLE "BannerSettings" ALTER COLUMN "phone" SET DEFAULT '';
ALTER TABLE "BannerSettings" ALTER COLUMN "showPhoto" SET DEFAULT false;
ALTER TABLE "AttendanceSetting" ALTER COLUMN "lateAfterMinutes" SET DEFAULT 0;
ALTER TABLE "AttendanceSetting" ALTER COLUMN "startTime" SET DEFAULT '';
