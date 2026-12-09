-- Result system, Phase 1 (2026-12-09): exams + per-subject full marks
-- + per-student marks. Marks only — no GPA / grades / positions.
--   Exam: created by the admin only (no auto-generation, no schedule);
--     type 'weekly' | 'monthly' | 'model', status 'active' | 'disabled'
--     (disabled = rejects new marks, hidden from the student view).
--     publishStatus 'draft' | 'scheduled' | 'published' + publishAt:
--     students see an exam only once published (or scheduled with
--     publishAt passed) — time-based visibility, no cron/job.
--   ExamSubject: full marks per subject, set by the admin per exam.
--   ExamMark: ONE mark per student per subject per exam
--     (@@unique([examId, studentId, subject])); re-entry UPDATES it.
-- Every new table uses "id" SERIAL NOT NULL (plain INTEGER NOT NULL
-- broke StudySheet/MonthlyDiscount ids — never repeat that).
-- Develop only: NOT applied to the live Neon database until deploy to main.

-- CreateTable
CREATE TABLE "Exam" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "className" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "examDate" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'active',
    "publishStatus" TEXT NOT NULL DEFAULT 'draft',
    "publishAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamSubject" (
    "id" SERIAL NOT NULL,
    "examId" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "fullMarks" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamSubject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamMark" (
    "id" SERIAL NOT NULL,
    "examId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "marks" INTEGER NOT NULL,
    "enteredBy" INTEGER NOT NULL DEFAULT 0,
    "enteredByType" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamMark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Exam_className_idx" ON "Exam"("className");

-- CreateIndex
CREATE INDEX "Exam_type_idx" ON "Exam"("type");

-- CreateIndex
CREATE UNIQUE INDEX "ExamSubject_examId_subject_key" ON "ExamSubject"("examId", "subject");

-- CreateIndex
CREATE INDEX "ExamSubject_examId_idx" ON "ExamSubject"("examId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamMark_examId_studentId_subject_key" ON "ExamMark"("examId", "studentId", "subject");

-- CreateIndex
CREATE INDEX "ExamMark_examId_idx" ON "ExamMark"("examId");

-- CreateIndex
CREATE INDEX "ExamMark_studentId_idx" ON "ExamMark"("studentId");

-- AddForeignKey
ALTER TABLE "ExamSubject" ADD CONSTRAINT "ExamSubject_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamMark" ADD CONSTRAINT "ExamMark_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamMark" ADD CONSTRAINT "ExamMark_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
