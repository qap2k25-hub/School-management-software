-- Study sheets (2026-12-08, approved mockup v1): class study sheets (PDFs)
-- teachers give. PDF bytes live in the table (BYTEA, same pattern as
-- ChatVoiceMedia) — no new storage service. Students see only their own
-- class's sheets; the admin uploads/manages them from /sheets.
CREATE TABLE "StudySheet" (
    "id" INTEGER NOT NULL,
    "className" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
    "data" BYTEA NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "date" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudySheet_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StudySheet_className_sortOrder_createdAt_idx" ON "StudySheet"("className", "sortOrder", "createdAt");
