-- Exam fee + sheet fee (2026-12-08, approved mockup v4): monthly exam
-- and sheet fees for coaching-division students, per-class setup in
-- FeeSetup (default ৳0 — dormant until the admin sets amounts),
-- per-student overrides on Student (null = class default), monthly
-- discounts in MonthlyDiscount, and multi-month online payments
-- (StudentPayment.months — one request, one TrxID, one combined receipt).
ALTER TABLE "FeeSetup" ADD COLUMN "examFee" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "FeeSetup" ADD COLUMN "sheetFee" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Student" ADD COLUMN "examFeeOverride" INTEGER;
ALTER TABLE "Student" ADD COLUMN "examFeeWaived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Student" ADD COLUMN "sheetFeeOverride" INTEGER;
ALTER TABLE "Student" ADD COLUMN "sheetFeeWaived" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "MonthlyDiscount" (
    "id" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "className" TEXT NOT NULL,
    "feeType" TEXT NOT NULL,
    "percent" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyDiscount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MonthlyDiscount_month_className_feeType_key" ON "MonthlyDiscount"("month", "className", "feeType");
CREATE INDEX "MonthlyDiscount_month_idx" ON "MonthlyDiscount"("month");

ALTER TABLE "StudentPayment" ADD COLUMN "months" TEXT NOT NULL DEFAULT '';
-- Partial payment per component (2026-12-08): JSON map month → covered
-- component keys; '' = all due components of the covered months.
ALTER TABLE "StudentPayment" ADD COLUMN "components" TEXT NOT NULL DEFAULT '';
