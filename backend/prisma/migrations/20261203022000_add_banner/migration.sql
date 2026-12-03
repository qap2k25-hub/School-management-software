-- Add the Banner table for uploaded homepage banners (image banners below
-- the header). The admin uploads a banner image from the banners panel
-- (/banners); the active one is shown on the public homepage INSTEAD of the
-- built-in HTML admission banner. Only one banner is active at a time.
-- The image is stored as a base64 data URL (Vercel has no persistent
-- filesystem). No rows are seeded — with no active banner the HTML
-- admission banner is the fallback.
CREATE TABLE "Banner" (
    "id" SERIAL NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "linkUrl" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Banner_pkey" PRIMARY KEY ("id")
);
