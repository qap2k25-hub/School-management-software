-- Daily unique visitors (2026-12-15) for the green-gold homepage
-- "Live Visitor" badge: one row per visitor per Dhaka day per
-- institution; visitorKey is a sha256 hash, never the raw id.
CREATE TABLE "DailyVisitor" (
    "id" SERIAL NOT NULL,
    "institutionId" INTEGER NOT NULL DEFAULT 0,
    "date" TEXT NOT NULL,
    "visitorKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DailyVisitor_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DailyVisitor_institutionId_date_visitorKey_key" ON "DailyVisitor"("institutionId", "date", "visitorKey");
CREATE INDEX "DailyVisitor_institutionId_date_idx" ON "DailyVisitor"("institutionId", "date");
