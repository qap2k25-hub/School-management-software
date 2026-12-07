-- Student class chat + push notifications (2026-12-07): per-class group
-- chat for logged-in students (text only, 3-second polling while the chat
-- view is open and the tab is visible), unread tracking per student per
-- class (dashboard bell), and Web Push subscriptions (VAPID — free, no
-- Firebase, no SMS). VAPID keys live in Setting key 'vapid' as JSON
-- {publicKey, privateKey}, generated on first use; the private key never
-- leaves the server. Admins read all rooms and delete any message from
-- /chats (the deleter is written to the server log).

CREATE TABLE "ChatMessage" (
  "id" SERIAL NOT NULL,
  "classKey" TEXT NOT NULL,
  "studentId" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ChatMessage_classKey_createdAt_idx" ON "ChatMessage"("classKey", "createdAt");
CREATE INDEX "ChatMessage_studentId_idx" ON "ChatMessage"("studentId");
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ChatRead" (
  "id" SERIAL NOT NULL,
  "studentId" INTEGER NOT NULL,
  "classKey" TEXT NOT NULL,
  "lastReadMessageId" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ChatRead_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ChatRead_studentId_classKey_key" ON "ChatRead"("studentId", "classKey");
ALTER TABLE "ChatRead" ADD CONSTRAINT "ChatRead_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PushSubscription" (
  "id" SERIAL NOT NULL,
  "studentId" INTEGER NOT NULL,
  "endpoint" TEXT NOT NULL,
  "keys" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX "PushSubscription_studentId_idx" ON "PushSubscription"("studentId");
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
