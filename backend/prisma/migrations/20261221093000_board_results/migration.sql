-- Board exam results (2026-12-21): homepage division -> exam tabs
-- -> year cards, fully admin-editable. Hand-written, id SERIAL.
CREATE TABLE IF NOT EXISTS "BoardResult" (
    "id" SERIAL NOT NULL,
    "division" TEXT NOT NULL DEFAULT 'madrasa',
    "examType" TEXT NOT NULL DEFAULT '',
    "year" INTEGER NOT NULL DEFAULT 0,
    "students" INTEGER NOT NULL DEFAULT 0,
    "scholarship" TEXT NOT NULL DEFAULT '',
    "gradeAPlus" INTEGER NOT NULL DEFAULT 0,
    "gradeA" INTEGER NOT NULL DEFAULT 0,
    "gradeAMinus" INTEGER NOT NULL DEFAULT 0,
    "gradeB" INTEGER NOT NULL DEFAULT 0,
    "gradeC" INTEGER NOT NULL DEFAULT 0,
    "gradeF" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BoardResult_pkey" PRIMARY KEY ("id")
);
