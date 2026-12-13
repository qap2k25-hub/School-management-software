-- Banner generator texture + text colours (2026-12-13): gradient texture
-- key for the banner middle background and per-part text colour overrides
-- (empty = template colour).
ALTER TABLE "GeneratedBanner" ADD COLUMN "texture" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "GeneratedBanner" ADD COLUMN "eyebrowColor" TEXT NOT NULL DEFAULT '';
ALTER TABLE "GeneratedBanner" ADD COLUMN "titleColor" TEXT NOT NULL DEFAULT '';
ALTER TABLE "GeneratedBanner" ADD COLUMN "accentColor" TEXT NOT NULL DEFAULT '';
ALTER TABLE "GeneratedBanner" ADD COLUMN "itemsColor" TEXT NOT NULL DEFAULT '';
