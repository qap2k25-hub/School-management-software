-- Waived tuition months (2026-12-13): madrasa/core tuition is billed
-- from January of the student's session year regardless of admission
-- month; the principal may waive specific months. JSON text list of
-- "YYYY-MM" strings on the student record; empty = nothing waived.
ALTER TABLE "Student" ADD COLUMN "waivedMonths" TEXT NOT NULL DEFAULT '[]';
