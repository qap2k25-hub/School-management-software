-- Add an optional description to Event, shown in the tap-to-open popup
-- on the homepage Events marquee. The admin writes it in the /events
-- form ("বিবরণ"); tapping a photo opens a popup with the photo, title,
-- date and this description. Nullable so existing rows need no backfill.
ALTER TABLE "Event" ADD COLUMN "description" TEXT;
