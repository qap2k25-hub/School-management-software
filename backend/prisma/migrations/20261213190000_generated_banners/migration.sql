-- Generated banners (ব্যানার জেনারেটর, 2026-12-13): admin-designed ribbon
-- banners from /banner-generator. One active at a time; endsAt auto-hides.
-- items: JSON text array of {icon, text}.
CREATE TABLE "GeneratedBanner" (
    "id" SERIAL NOT NULL,
    "template" TEXT NOT NULL DEFAULT 'b1',
    "eyebrow" TEXT NOT NULL DEFAULT '',
    "titleMain" TEXT NOT NULL DEFAULT '',
    "titleAccent" TEXT NOT NULL DEFAULT '',
    "titleSuffix" TEXT NOT NULL DEFAULT '',
    "items" TEXT NOT NULL DEFAULT '[]',
    "logoIcon" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "buttonText" TEXT NOT NULL DEFAULT '',
    "linkUrl" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT false,
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GeneratedBanner_pkey" PRIMARY KEY ("id")
);
