-- Fix missing id defaults (2026-12-08): the hand-written migrations for
-- StudySheet (20261208053000_study_sheets) and MonthlyDiscount
-- (20261208083723_exam_sheet_fees) declared "id" INTEGER NOT NULL with no
-- default, while the Prisma schema declares @default(autoincrement()) and
-- the routes create rows without an id. Every sheet upload and every new
-- monthly discount failed with:
--   Invalid `prisma.<model>.create()` invocation:
--   Null constraint violation on the fields: (`id`)
-- This adds the SERIAL-style sequence default both tables should have had
-- (sequence named <Table>_id_seq, owned by the column, default nextval).
-- Both tables are provably empty: their only write paths always threw the
-- error above, so no row can exist — the setval() calls therefore start
-- each sequence at 1 (MAX(id) is NULL → COALESCE 0 → +1 = 1, is_called=false
-- → next nextval() returns 1; in general MAX+1 with is_called=false makes
-- the next id MAX+1).
-- CORRECTION (2026-12-08): the setval() calls originally used
-- COALESCE(MAX(id), 0) with is_called=true; for an empty table that passes
-- 0, and setval() with is_called=true requires a value >= 1, so the
-- migration failed (P3018) and rolled back. The +1 / false form above is
-- the correct one.
-- BannerSettings has the same INTEGER id shape but is NOT broken: its route
-- always passes id: 1 explicitly, so it is left untouched.

-- StudySheet
CREATE SEQUENCE "StudySheet_id_seq";
ALTER TABLE "StudySheet" ALTER COLUMN "id" SET DEFAULT nextval('"StudySheet_id_seq"'::regclass);
ALTER SEQUENCE "StudySheet_id_seq" OWNED BY "StudySheet"."id";
SELECT setval('"StudySheet_id_seq"', COALESCE((SELECT MAX("id") FROM "StudySheet"), 0) + 1, false);

-- MonthlyDiscount (same flaw, same fix)
CREATE SEQUENCE "MonthlyDiscount_id_seq";
ALTER TABLE "MonthlyDiscount" ALTER COLUMN "id" SET DEFAULT nextval('"MonthlyDiscount_id_seq"'::regclass);
ALTER SEQUENCE "MonthlyDiscount_id_seq" OWNED BY "MonthlyDiscount"."id";
SELECT setval('"MonthlyDiscount_id_seq"', COALESCE((SELECT MAX("id") FROM "MonthlyDiscount"), 0) + 1, false);
