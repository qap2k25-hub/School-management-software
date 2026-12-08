-- Pro-rated admission-month fee (user rule, 2026-12-07).
-- Admitted 1st–10th → full monthly fee; 11th–20th → 70% (30% less);
-- 21st or later → no fixed rule, the office decides the amount at
-- approval. Admission gains `proration` ('full' | 'reduced' | 'office');
-- its monthlyFee is the ADMISSION MONTH's fee after pro-rating (0 for
-- 'office' until the admin sets it at approval). Student gains
-- `admissionMonthFee` (nullable): the fee owed for the admission month
-- only. buildLedger uses it for the admission month, so a 70% payment
-- shows as fully paid instead of a part-payment with 30% still due.
-- Null = full monthly fee (all existing students are unaffected).

ALTER TABLE "Admission" ADD COLUMN "proration" TEXT NOT NULL DEFAULT 'full';
ALTER TABLE "Student" ADD COLUMN "admissionMonthFee" INTEGER;
