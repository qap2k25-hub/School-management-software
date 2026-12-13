-- Teacher division set (2026-12-13): a teacher may belong to several
-- divisions at once. divisions is a JSON array of division keys
-- (["coaching","madrasa"]) stored as text. Existing teachers default
-- to coaching only; rows whose legacy department already holds a
-- division program value (the old teachers form stored it there)
-- keep that division.
ALTER TABLE "Teacher" ADD COLUMN "divisions" TEXT NOT NULL DEFAULT '["coaching"]';

UPDATE "Teacher" SET "divisions" = '["madrasa"]' WHERE "department" = 'Modern Madrasa';
UPDATE "Teacher" SET "divisions" = '["quran"]' WHERE "department" = 'Quran Training';
UPDATE "Teacher" SET "divisions" = '["computer"]' WHERE "department" = 'Computer Training';
