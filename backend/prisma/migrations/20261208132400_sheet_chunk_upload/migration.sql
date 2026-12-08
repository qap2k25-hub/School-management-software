-- Chunked sheet upload (2026-12-08): PDFs up to 30MB are ~40MB base64
-- and can never fit in one POST (Vercel ~4.5MB request limit, 10MB
-- express.json limit). Same pattern as the long-voice upload
-- (ChatVoiceUpload / ChatVoiceChunk): the admin client sends ~1MB
-- pieces, then finalizes; the server assembles the bytes into ONE
-- StudySheet PDF and deletes the pieces. Chunks are only a transport
-- detail — the stored sheet is never split into parts.
CREATE TABLE "SheetUpload" (
    "id" TEXT NOT NULL,
    "adminId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SheetUpload_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SheetChunk" (
    "id" TEXT NOT NULL,
    "uploadId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "data" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SheetChunk_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SheetChunk_uploadId_chunkIndex_key" ON "SheetChunk"("uploadId", "chunkIndex");
CREATE INDEX "SheetChunk_uploadId_chunkIndex_idx" ON "SheetChunk"("uploadId", "chunkIndex");
