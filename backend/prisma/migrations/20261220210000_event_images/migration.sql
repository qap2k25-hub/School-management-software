-- Multiple photos per event (2026-12-20): images holds every photo
-- (base64 data URLs), the first one is the cover and stays mirrored
-- in the existing image column for backward compatibility.
ALTER TABLE "Event" ADD COLUMN "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
