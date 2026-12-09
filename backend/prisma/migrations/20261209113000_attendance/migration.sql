-- Attendance system, Phase 1 (2026-12-09): teacher login + class
-- assignment, attendance settings, per-day attendance records, RFID
-- cards. Data + backend only — no frontend in this phase.
--   Teacher.passwordHash / active: login for the existing HR Teacher
--     (empty hash = cannot log in); no second teacher table.
--   TeacherClass: which classes a teacher may mark attendance for.
--   TeacherSession: opaque teacher login tokens (sha256 digest only).
--   AttendanceSetting: single row (id=1), BannerSettings pattern.
--   AttendanceRecord: ONE row per student per day
--     (@@unique([studentId, date])); re-marking UPDATES, never duplicates.
--   RfidCard: one card per student (studentId unique).
-- Every new table uses "id" SERIAL NOT NULL (plain INTEGER NOT NULL
-- broke StudySheet/MonthlyDiscount ids — never repeat that).
-- Develop only: NOT applied to the live Neon database until deploy to main.

-- AlterTable
ALTER TABLE "Teacher" ADD COLUMN     "passwordHash" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "TeacherClass" (
    "id" SERIAL NOT NULL,
    "teacherId" INTEGER NOT NULL,
    "className" TEXT NOT NULL,
    "division" TEXT NOT NULL DEFAULT 'আদর্শ কোচিং',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeacherClass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherSession" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "teacherId" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeacherSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceSetting" (
    "id" SERIAL NOT NULL,
    "lateAfterMinutes" INTEGER NOT NULL DEFAULT 15,
    "startTime" TEXT NOT NULL DEFAULT '07:00',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttendanceSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceRecord" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "className" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "time" TEXT NOT NULL DEFAULT '',
    "markedBy" INTEGER NOT NULL DEFAULT 0,
    "markedByType" TEXT NOT NULL DEFAULT '',
    "markedVia" TEXT NOT NULL DEFAULT 'manual',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RfidCard" (
    "id" SERIAL NOT NULL,
    "cardUid" TEXT NOT NULL,
    "studentId" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RfidCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TeacherClass_teacherId_className_key" ON "TeacherClass"("teacherId", "className");
CREATE INDEX "TeacherClass_teacherId_idx" ON "TeacherClass"("teacherId");
CREATE UNIQUE INDEX "TeacherSession_tokenHash_key" ON "TeacherSession"("tokenHash");
CREATE INDEX "TeacherSession_teacherId_idx" ON "TeacherSession"("teacherId");
CREATE UNIQUE INDEX "AttendanceRecord_studentId_date_key" ON "AttendanceRecord"("studentId", "date");
CREATE INDEX "AttendanceRecord_className_date_idx" ON "AttendanceRecord"("className", "date");
CREATE INDEX "AttendanceRecord_date_idx" ON "AttendanceRecord"("date");
CREATE UNIQUE INDEX "RfidCard_cardUid_key" ON "RfidCard"("cardUid");
CREATE UNIQUE INDEX "RfidCard_studentId_key" ON "RfidCard"("studentId");

-- AddForeignKey
ALTER TABLE "TeacherClass" ADD CONSTRAINT "TeacherClass_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeacherSession" ADD CONSTRAINT "TeacherSession_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RfidCard" ADD CONSTRAINT "RfidCard_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
