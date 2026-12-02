-- Notice board: per-notice category + downloadable toggle.
-- The admin sets, per notice, whether it is downloadable; a downloadable
-- notice shows a "PDF ডাউনলোড" button on the public board, others show none.

-- AlterTable
ALTER TABLE "Notice" ADD COLUMN "category" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Notice" ADD COLUMN "downloadable" BOOLEAN NOT NULL DEFAULT false;

-- Data: institution address — drop "বাজার" (whole-website address change).
-- Idempotent: only updates the row if it still holds the old value.
UPDATE "Setting" SET "value" = 'শিবপুর, আটঘরিয়া, পাবনা', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'ঠিকানা' AND "value" = 'শিবপুর বাজার, আটঘরিয়া, পাবনা';

-- Data: seed the 4 real notices shown in the approved v4 template.
-- Idempotent: each INSERT runs only when no notice with that title exists.
INSERT INTO "Notice" ("title", "body", "date", "active", "category", "downloadable", "createdAt", "updatedAt")
SELECT 'নবম শ্রেণির ক্লাস বন্ধ', 'মাদ্রাসা ও স্কুল পরীক্ষার কারণে নবম শ্রেণির ক্লাস ৬ ডিসেম্বর ২০২৬ পর্যন্ত বন্ধ থাকবে।', '2026-11-30', true, 'জরুরি', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Notice" WHERE "title" = 'নবম শ্রেণির ক্লাস বন্ধ');

INSERT INTO "Notice" ("title", "body", "date", "active", "category", "downloadable", "createdAt", "updatedAt")
SELECT 'বকেয়া বেতন পরিশোধ', 'সকল বকেয়া বেতন ৫ ডিসেম্বর ২০২৬-এর মধ্যে পরিশোধ করতে হবে।', '2026-11-30', true, 'বকেয়া', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Notice" WHERE "title" = 'বকেয়া বেতন পরিশোধ');

INSERT INTO "Notice" ("title", "body", "date", "active", "category", "downloadable", "createdAt", "updatedAt")
SELECT 'পঞ্চম থেকে দশম শ্রেণিতে ভর্তি চলছে', 'ভর্তির জন্য অফিসে যোগাযোগ করুন - ০১৭৭৬-৯৯৭৬৮৮।', '2026-12-01', true, 'ভর্তি', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Notice" WHERE "title" = 'পঞ্চম থেকে দশম শ্রেণিতে ভর্তি চলছে');

INSERT INTO "Notice" ("title", "body", "date", "active", "category", "downloadable", "createdAt", "updatedAt")
SELECT 'অষ্টম শ্রেণির রুটিন প্রকাশিত', '১৫-৩১ ডিসেম্বর ২০২৬-এর সকালের রুটিন প্রকাশিত হয়েছে।', '2026-12-01', true, 'রুটিন', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "Notice" WHERE "title" = 'অষ্টম শ্রেণির রুটিন প্রকাশিত');
