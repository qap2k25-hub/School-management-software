-- Batch-next (2026-12-22): class-group-card demo flag + fee mode,
-- green-gold admission-strip text.
-- Idempotent by design (IF NOT EXISTS everywhere): the runtime heal
-- (ensureBatchSchema in backend/src/lib/tenant.ts) applies the same
-- DDL to central + tenant databases on first use, so this migration
-- must also succeed on a database the heal already touched, and vice
-- versa. No data is seeded or changed: existing cards become demo
-- (isDemo default true) with feeMode 'auto', and the strip fields
-- start empty (= current auto behaviour).

-- ClassGroupCard: isDemo (existing rows = demo; admin-created cards
-- are main, any edit converts a demo card to main) and feeMode
-- ('auto' | 'hidden' | 'custom'; the existing fee column holds the
-- custom text, exposed by the API as feeText).
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "feeMode" TEXT NOT NULL DEFAULT 'auto';

-- BannerSettings: green-gold red admission strip badge + line,
-- admin-editable; empty = auto ('ভর্তি চলছে!' + class range/session).
ALTER TABLE "BannerSettings" ADD COLUMN IF NOT EXISTS "stripBadge" TEXT NOT NULL DEFAULT '';
ALTER TABLE "BannerSettings" ADD COLUMN IF NOT EXISTS "stripText" TEXT NOT NULL DEFAULT '';
