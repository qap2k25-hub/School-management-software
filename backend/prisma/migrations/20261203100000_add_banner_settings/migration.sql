-- Add the BannerSettings table for the HTML admission banner text. Single
-- row (id=1); the admin edits it from the banner-settings panel
-- (/banner-settings) and the homepage reads it from
-- /api/public/banner-settings. No row is seeded — with no row the API
-- returns the built-in defaults, so the banner keeps working before the
-- admin ever saves.
CREATE TABLE "BannerSettings" (
    "id" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "line1" TEXT NOT NULL DEFAULT 'আদর্শ কোচিং বিভাগে',
    "badge" TEXT NOT NULL DEFAULT 'ভর্তি চলছে!',
    "line3" TEXT NOT NULL DEFAULT 'পঞ্চম শ্রেণী থেকে দশম শ্রেণী পর্যন্ত',
    "greenLabel" TEXT NOT NULL DEFAULT 'ভর্তি হতে',
    "greenText" TEXT NOT NULL DEFAULT 'ভর্তি হতে যোগাযোগ করুন',
    "redLabel" TEXT NOT NULL DEFAULT 'কল করুন',
    "phone" TEXT NOT NULL DEFAULT '০১৭৭৬-৯৯৭৬৮৮',
    "showPhoto" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BannerSettings_pkey" PRIMARY KEY ("id")
);
