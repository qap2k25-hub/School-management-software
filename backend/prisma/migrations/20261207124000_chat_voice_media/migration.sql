-- Long voice notes (up to 30 min, one bubble — user chose this over
-- 2-minute splits, 2026-12-07): chunked upload + separate byte storage
-- + streaming playback. ChatVoiceMedia holds the assembled audio bytes
-- (BYTEA) for one message; ChatVoiceUpload/ChatVoiceChunk hold the
-- in-progress upload pieces until finalize deletes them.
-- A 30-min recording at 32kbps is ~7MB; total cap enforced server-side
-- is 20MB.

CREATE TABLE "ChatVoiceMedia" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatVoiceMedia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChatVoiceMedia_messageId_key" ON "ChatVoiceMedia"("messageId");

CREATE TABLE "ChatVoiceUpload" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "classKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatVoiceUpload_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ChatVoiceChunk" (
    "id" TEXT NOT NULL,
    "uploadId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "data" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatVoiceChunk_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChatVoiceChunk_uploadId_chunkIndex_key" ON "ChatVoiceChunk"("uploadId", "chunkIndex");
CREATE INDEX "ChatVoiceChunk_uploadId_chunkIndex_idx" ON "ChatVoiceChunk"("uploadId", "chunkIndex");
