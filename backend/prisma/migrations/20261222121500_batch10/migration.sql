-- Batch 10 (2026-12-22): class group cards + ClassDetail extras.
-- Idempotent by design (IF NOT EXISTS everywhere): the runtime heal
-- (ensureBatchSchema in backend/src/lib/tenant.ts) applies the same
-- DDL to central + tenant databases on first use, so this migration
-- must also succeed on a database the heal already touched, and vice
-- versa. No data is seeded or changed.

-- ClassDetail: division key, class video, class teacher, teacher
-- list (JSON text number[]) and subject images (JSON text
-- [{ subject, image }]).
ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "division" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "videoUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "classTeacherId" INTEGER;
ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "teacherIds" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "subjectImages" TEXT NOT NULL DEFAULT '[]';

-- ClassGroupCard: admin-defined level/batch cards per division.
-- classKeys is JSON text: string[] of ClassDetail.key, in card order.
CREATE TABLE IF NOT EXISTS "ClassGroupCard" (
    "id" SERIAL NOT NULL,
    "division" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "classKeys" TEXT NOT NULL DEFAULT '[]',
    "image" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT '',
    "gradient" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT '',
    "fee" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassGroupCard_pkey" PRIMARY KEY ("id")
);

-- Columns for a table created by an earlier partial heal/migration.
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "division" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "subtitle" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "classKeys" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "image" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "color" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "color" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "gradient" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "icon" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "fee" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "ClassGroupCard_division_sortOrder_idx"
    ON "ClassGroupCard" ("division", "sortOrder");
