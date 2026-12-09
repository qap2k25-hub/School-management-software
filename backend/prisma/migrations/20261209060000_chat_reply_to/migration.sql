-- Swipe-to-reply (2026-12-09): ChatMessage.replyToId — optional
-- self-reference to the message being replied to (same class room).
-- onDelete: SET NULL — deleting the quoted message (admin moderation)
-- keeps the reply, which then renders without a quote instead of
-- breaking. The quoted message is resolved at read time; a reply to a
-- missing/wrong-class message is rejected by the send endpoint.
-- Develop only: NOT applied to the live Neon database until deploy to main.

ALTER TABLE "ChatMessage" ADD COLUMN "replyToId" INTEGER;

ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "ChatMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "ChatMessage_replyToId_idx" ON "ChatMessage"("replyToId");
