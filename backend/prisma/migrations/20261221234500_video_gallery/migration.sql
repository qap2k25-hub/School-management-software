-- Video gallery (2026-12-21): homepage section below the events —
-- YouTube/Facebook links with optional custom thumbnail + duration
-- label, fully admin-editable. Hand-written, id SERIAL.
-- Existing tenant databases get the same table healed in place by
-- ensureTenantSchema (lib/tenant.ts); fresh provisioning too.
CREATE TABLE IF NOT EXISTS "VideoGallery" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "url" TEXT NOT NULL DEFAULT '',
    "platform" TEXT NOT NULL DEFAULT 'youtube',
    "thumbnail" TEXT NOT NULL DEFAULT '',
    "duration" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VideoGallery_pkey" PRIMARY KEY ("id")
);
