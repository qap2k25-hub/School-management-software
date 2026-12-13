-- Division-wise class lists in the DB (2026-12-13, Batch 1).
-- User rule: no institution input data in code — class lists and fees
-- live in the database and are editable from admin. Seed values are
-- exactly the current live values, so nothing changes visually on
-- deploy except the madrasa division gains its 12 classes.
--   coaching: Five..Ten (labels পঞ্চম..দশম, sortOrder 5..10),
--             fees 500/600/700/800/1000/1000 (only inserted if a row
--             is missing — an admin-set fee is never overwritten).
--   madrasa:  Play, Nursery, One..Ten (labels প্লে, নার্সারি, প্রথম..
--             দশম, sortOrder 1..12), FeeSetup rows with monthlyFee 0
--             (admin sets the real fees later; nothing invented).
--   quran / computer: no classes seeded — admin adds them.
-- FeeSetup / MonthlyDiscount / Subject also gain a division column
-- (default 'coaching' for existing rows): the same className (Five)
-- exists in several divisions with possibly different fees, subjects
-- and discounts, so uniqueness/lookup must be per division.
-- All inserts are ON CONFLICT DO NOTHING (idempotent).

-- ---- ClassList: division / labelBn / sortOrder / active ----
ALTER TABLE "ClassList" ADD COLUMN "division" TEXT NOT NULL DEFAULT 'coaching';
ALTER TABLE "ClassList" ADD COLUMN "labelBn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassList" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ClassList" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
DROP INDEX IF EXISTS "ClassList_name_key";
CREATE UNIQUE INDEX "ClassList_division_name_key" ON "ClassList"("division", "name");
CREATE INDEX "ClassList_division_sortOrder_idx" ON "ClassList"("division", "sortOrder");

-- Backfill existing (coaching) rows with label + order. Only fills
-- blanks, so an admin-edited label is never overwritten.
UPDATE "ClassList" SET "labelBn" = 'পঞ্চম', "sortOrder" = 5 WHERE "division" = 'coaching' AND "name" = 'Five' AND "labelBn" = '';
UPDATE "ClassList" SET "labelBn" = 'ষষ্ঠ', "sortOrder" = 6 WHERE "division" = 'coaching' AND "name" = 'Six' AND "labelBn" = '';
UPDATE "ClassList" SET "labelBn" = 'সপ্তম', "sortOrder" = 7 WHERE "division" = 'coaching' AND "name" = 'Seven' AND "labelBn" = '';
UPDATE "ClassList" SET "labelBn" = 'অষ্টম', "sortOrder" = 8 WHERE "division" = 'coaching' AND "name" = 'Eight' AND "labelBn" = '';
UPDATE "ClassList" SET "labelBn" = 'নবম', "sortOrder" = 9 WHERE "division" = 'coaching' AND "name" = 'Nine' AND "labelBn" = '';
UPDATE "ClassList" SET "labelBn" = 'দশম', "sortOrder" = 10 WHERE "division" = 'coaching' AND "name" = 'Ten' AND "labelBn" = '';

-- Seed any missing coaching classes (current live list).
INSERT INTO "ClassList" ("division", "name", "labelBn", "sortOrder", "active", "note", "createdAt", "updatedAt") VALUES
  ('coaching', 'Five', 'পঞ্চম', 5, true, '', NOW(), NOW()),
  ('coaching', 'Six', 'ষষ্ঠ', 6, true, '', NOW(), NOW()),
  ('coaching', 'Seven', 'সপ্তম', 7, true, '', NOW(), NOW()),
  ('coaching', 'Eight', 'অষ্টম', 8, true, '', NOW(), NOW()),
  ('coaching', 'Nine', 'নবম', 9, true, '', NOW(), NOW()),
  ('coaching', 'Ten', 'দশম', 10, true, '', NOW(), NOW())
ON CONFLICT ("division", "name") DO NOTHING;

-- Seed the madrasa division's 12 classes.
INSERT INTO "ClassList" ("division", "name", "labelBn", "sortOrder", "active", "note", "createdAt", "updatedAt") VALUES
  ('madrasa', 'Play', 'প্লে', 1, true, '', NOW(), NOW()),
  ('madrasa', 'Nursery', 'নার্সারি', 2, true, '', NOW(), NOW()),
  ('madrasa', 'One', 'প্রথম', 3, true, '', NOW(), NOW()),
  ('madrasa', 'Two', 'দ্বিতীয়', 4, true, '', NOW(), NOW()),
  ('madrasa', 'Three', 'তৃতীয়', 5, true, '', NOW(), NOW()),
  ('madrasa', 'Four', 'চতুর্থ', 6, true, '', NOW(), NOW()),
  ('madrasa', 'Five', 'পঞ্চম', 7, true, '', NOW(), NOW()),
  ('madrasa', 'Six', 'ষষ্ঠ', 8, true, '', NOW(), NOW()),
  ('madrasa', 'Seven', 'সপ্তম', 9, true, '', NOW(), NOW()),
  ('madrasa', 'Eight', 'অষ্টম', 10, true, '', NOW(), NOW()),
  ('madrasa', 'Nine', 'নবম', 11, true, '', NOW(), NOW()),
  ('madrasa', 'Ten', 'দশম', 12, true, '', NOW(), NOW())
ON CONFLICT ("division", "name") DO NOTHING;

-- ---- FeeSetup: per-division fees ----
ALTER TABLE "FeeSetup" ADD COLUMN "division" TEXT NOT NULL DEFAULT 'coaching';
DROP INDEX IF EXISTS "FeeSetup_className_key";
CREATE UNIQUE INDEX "FeeSetup_division_className_key" ON "FeeSetup"("division", "className");
CREATE INDEX "FeeSetup_division_idx" ON "FeeSetup"("division");

-- Coaching fees: insert only if missing (current live amounts).
INSERT INTO "FeeSetup" ("division", "className", "monthlyFee", "admissionFee", "otherFee", "examFee", "sheetFee", "note", "createdAt", "updatedAt") VALUES
  ('coaching', 'Five', 500, 0, 0, 0, 0, '', NOW(), NOW()),
  ('coaching', 'Six', 600, 0, 0, 0, 0, '', NOW(), NOW()),
  ('coaching', 'Seven', 700, 0, 0, 0, 0, '', NOW(), NOW()),
  ('coaching', 'Eight', 800, 0, 0, 0, 0, '', NOW(), NOW()),
  ('coaching', 'Nine', 1000, 0, 0, 0, 0, '', NOW(), NOW()),
  ('coaching', 'Ten', 1000, 0, 0, 0, 0, '', NOW(), NOW())
ON CONFLICT ("division", "className") DO NOTHING;

-- Madrasa fees: ৳0 until the admin sets them (no invented amounts).
INSERT INTO "FeeSetup" ("division", "className", "monthlyFee", "admissionFee", "otherFee", "examFee", "sheetFee", "note", "createdAt", "updatedAt") VALUES
  ('madrasa', 'Play', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Nursery', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'One', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Two', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Three', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Four', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Five', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Six', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Seven', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Eight', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Nine', 0, 0, 0, 0, 0, '', NOW(), NOW()),
  ('madrasa', 'Ten', 0, 0, 0, 0, 0, '', NOW(), NOW())
ON CONFLICT ("division", "className") DO NOTHING;

-- ---- MonthlyDiscount: per-division discounts ----
ALTER TABLE "MonthlyDiscount" ADD COLUMN "division" TEXT NOT NULL DEFAULT 'coaching';
DROP INDEX IF EXISTS "MonthlyDiscount_month_className_feeType_key";
CREATE UNIQUE INDEX "MonthlyDiscount_division_month_className_feeType_key" ON "MonthlyDiscount"("division", "month", "className", "feeType");

-- ---- Subject: per-division subjects ----
ALTER TABLE "Subject" ADD COLUMN "division" TEXT NOT NULL DEFAULT 'coaching';
CREATE INDEX "Subject_division_className_idx" ON "Subject"("division", "className");
