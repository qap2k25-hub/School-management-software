-- Class chat presence + typing (WhatsApp-style redesign, 2026-12-07):
-- one row per student per class. lastSeenAt is refreshed on every
-- messages poll (3s while the chat is open and the tab is visible), so
-- the header can show how many classmates are online (lastSeenAt within
-- 15s). isTyping is set by POST /api/student/chat/typing and treated as
-- expired when updatedAt is older than ~5s. Rows are bounded (one per
-- student per class) and cascade-deleted with the student.

CREATE TABLE "ChatPresence" (
  "id" SERIAL NOT NULL,
  "studentId" INTEGER NOT NULL,
  "classKey" TEXT NOT NULL,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "isTyping" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ChatPresence_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ChatPresence_studentId_classKey_key" ON "ChatPresence"("studentId", "classKey");
CREATE INDEX "ChatPresence_classKey_idx" ON "ChatPresence"("classKey");
ALTER TABLE "ChatPresence" ADD CONSTRAINT "ChatPresence_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
