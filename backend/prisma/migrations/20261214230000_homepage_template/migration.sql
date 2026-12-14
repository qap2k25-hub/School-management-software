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
