-- Add the AdmissionStep table for the "ভর্তি প্রক্রিয়া" (Admission
-- Process) section of every public division page (coaching, madrasa,
-- quran, computer). The section is the Ten Minute School checklist card:
-- a white rounded card where each step is a green circled checkmark +
-- flowing regular text. The admin edits the step text and adds new steps
-- from /admission-steps; the public division page loads the active ones
-- from /api/public/admission-steps?division=. The text is one flowing
-- line per step ("title — description"). Seeded from the hardcoded steps
-- in frontend/src/lib/divisions.ts (STD_STEPS for madrasa/quran/coaching,
-- its own 4 steps for computer). NOTE: updatedAt has no DEFAULT in
-- Prisma's schema (it is set client-side on update), so the seed rows set
-- createdAt/updatedAt explicitly.
CREATE TABLE "AdmissionStep" (
    "id" SERIAL NOT NULL,
    "division" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdmissionStep_pkey" PRIMARY KEY ("id")
);

INSERT INTO "AdmissionStep" ("division", "text", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('madrasa', 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('madrasa', 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('quran', 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'যোগাযোগ — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) যোগাযোগ করুন।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('coaching', 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত ভর্তি ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'কোর্স নির্বাচন — অফিসে এসে অথবা ফোনে (০১৭৭৬-৯৯৭৬৮৮) পছন্দের কোর্স সম্পর্কে জানুন।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'ভর্তি ফরম — অফিস থেকে ভর্তি ফরম সংগ্রহ করে সঠিকভাবে পূরণ করুন।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'কাগজপত্র জমা — প্রয়োজনীয় কাগজপত্রসহ পূরণকৃত ফরম অফিস চলাকালীন জমা দিন।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('computer', 'ফি জমা ও ভর্তি নিশ্চিত — নির্ধারিত কোর্স ফি জমা দিয়ে ভর্তি নিশ্চিত করুন এবং রশিদ সংগ্রহ করুন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
