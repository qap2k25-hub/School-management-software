-- One-time admission fee heads (2026-12-13).
-- AdmissionFeeHead: per division+class itemised heads for the
-- admission lump sum (admin-editable; seeded ৳0, no invented amounts).
-- StudentAdmissionCharge: one snapshot per student of the heads as
-- charged at admission; paid/due derive from Payment rows with head
-- 'ভর্তির এককালীন ফি'. StudentPayment.admissionAmount lets a student
-- pay the admission due online (alone or with monthly components).

CREATE TABLE "AdmissionFeeHead" (
    "id" SERIAL NOT NULL,
    "division" TEXT NOT NULL,
    "className" TEXT NOT NULL,
    "nameBn" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL DEFAULT '',
    "amount" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdmissionFeeHead_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdmissionFeeHead_division_className_idx" ON "AdmissionFeeHead"("division", "className");

CREATE TABLE "StudentAdmissionCharge" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "division" TEXT NOT NULL DEFAULT '',
    "className" TEXT NOT NULL DEFAULT '',
    "heads" TEXT NOT NULL DEFAULT '[]',
    "total" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentAdmissionCharge_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentAdmissionCharge_studentId_key" ON "StudentAdmissionCharge"("studentId");

ALTER TABLE "StudentAdmissionCharge" ADD CONSTRAINT "StudentAdmissionCharge_studentId_fkey"
    FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StudentPayment" ADD COLUMN "admissionAmount" INTEGER NOT NULL DEFAULT 0;

-- Seed the 5 default heads (৳0 — admin sets real amounts) for every
-- madrasa class in the DB class list. Guarded with NOT EXISTS so a
-- re-run / partial state never duplicates a head.
INSERT INTO "AdmissionFeeHead" ("division", "className", "nameBn", "nameEn", "amount", "sortOrder", "active", "createdAt", "updatedAt")
SELECT 'madrasa', c."name", h."nameBn", h."nameEn", 0, h."sortOrder", true, NOW(), NOW()
FROM "ClassList" c
CROSS JOIN (VALUES
    ('ভর্তি ফি', 'Admission Fee', 1),
    ('সেশন চার্জ', 'Session Charge', 2),
    ('পরীক্ষার ফি', 'Exam Fee', 3),
    ('ডায়েরি ও আইডি কার্ড', 'Diary & ID Card', 4),
    ('অন্যান্য', 'Others', 5)
) AS h("nameBn", "nameEn", "sortOrder")
WHERE c."division" = 'madrasa'
  AND NOT EXISTS (
    SELECT 1 FROM "AdmissionFeeHead" x
    WHERE x."division" = 'madrasa'
      AND x."className" = c."name"
      AND x."nameBn" = h."nameBn"
  );
