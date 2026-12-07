-- Student login (2026-12-07): students log in with their Student ID
-- (uniqueId, e.g. QAP-0007) and the guardian's mobile number as the
-- password — no OTP/SMS, no running cost. Student gains `passwordHash`
-- (empty for existing students; the login route backfills it on the first
-- successful mobile-match login, so no admin work is needed). New
-- StudentPayment rows hold online fee submissions (bKash/Nagad
-- send-money + TrxID) as PENDING until the admin approves them from
-- /student-payments. StudentSession holds the student login sessions
-- (opaque tokens, sha256 digest only — same pattern as Session).

ALTER TABLE "Student" ADD COLUMN "passwordHash" TEXT NOT NULL DEFAULT '';

CREATE TABLE "StudentPayment" (
  "id" SERIAL NOT NULL,
  "studentId" INTEGER NOT NULL,
  "month" TEXT NOT NULL,
  "amount" INTEGER NOT NULL DEFAULT 0,
  "method" TEXT NOT NULL DEFAULT '',
  "trxId" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "note" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentPayment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StudentPayment_studentId_idx" ON "StudentPayment"("studentId");
CREATE INDEX "StudentPayment_status_idx" ON "StudentPayment"("status");
ALTER TABLE "StudentPayment" ADD CONSTRAINT "StudentPayment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "StudentSession" (
  "id" SERIAL NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "studentId" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StudentSession_tokenHash_key" ON "StudentSession"("tokenHash");
CREATE INDEX "StudentSession_studentId_idx" ON "StudentSession"("studentId");
ALTER TABLE "StudentSession" ADD CONSTRAINT "StudentSession_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
