-- Facebook auto-thumbnail (2026-12-22): Facebook's own cover is
-- fetched server-side from the video page's og:image on save and
-- stored as a base64 data URL (the signed og:image URL expires,
-- so it cannot be hot-linked). A custom thumbnail overrides it.
-- Existing tenant databases get the same column healed in place
-- by ensureVideoGalleryTable (lib/tenant.ts).
ALTER TABLE "VideoGallery" ADD COLUMN IF NOT EXISTS "autoThumbnail" TEXT NOT NULL DEFAULT '';
