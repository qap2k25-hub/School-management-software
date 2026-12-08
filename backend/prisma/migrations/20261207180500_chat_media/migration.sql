-- Class chat media (mockup #5, approved 2026-12-07): photo + voice messages.
-- kind: 'TEXT' (default, all existing rows), 'IMAGE', 'AUDIO'.
-- mediaUrl: base64 data URL (image jpeg/png/webp, audio webm/mp4/mpeg/ogg).
-- caption: optional photo caption (max 500 chars, enforced server-side).
-- audioDuration: voice length in whole seconds (1-120), NULL otherwise.

ALTER TABLE "ChatMessage" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'TEXT';
ALTER TABLE "ChatMessage" ADD COLUMN "mediaUrl" TEXT;
ALTER TABLE "ChatMessage" ADD COLUMN "caption" TEXT;
ALTER TABLE "ChatMessage" ADD COLUMN "audioDuration" INTEGER;
