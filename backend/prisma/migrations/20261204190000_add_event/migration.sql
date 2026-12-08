-- Add the Event table for the homepage Events marquee (below the notice
-- board, above the testimonials). Two rows of event photos scroll forever
-- in opposite directions, like Ten Minute School's gallery wall. The admin
-- adds / changes / reorders the photos from the events panel (/events);
-- the public homepage loads the active ones from /api/public/events. The
-- image is a base64 data URL (uploaded, ≤1MB). No rows are seeded — with
-- no active events the homepage falls back to the site's own images as
-- placeholders. NOTE: updatedAt has no DEFAULT in Prisma's schema (it is
-- set client-side on update), so any seed rows would have to set it
-- explicitly; there are none here.
CREATE TABLE "Event" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "eventDate" TEXT NOT NULL DEFAULT '',
    "image" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);
