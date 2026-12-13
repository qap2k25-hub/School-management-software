-- Staff salary payments + staff daily attendance (2026-12-13),
-- Faculty & Staff menu step 2. Teacher payments keep using
-- TeacherSalary; staff payments land in SalaryPayment.
CREATE TABLE "SalaryPayment" (
    "id" SERIAL NOT NULL,
    "personType" TEXT NOT NULL DEFAULT 'staff',
    "staffId" INTEGER,
    "personName" TEXT NOT NULL DEFAULT '',
    "month" TEXT NOT NULL DEFAULT '',
    "amount" INTEGER NOT NULL DEFAULT 0,
    "paidAt" TEXT NOT NULL DEFAULT '',
    "method" TEXT NOT NULL DEFAULT 'নগদ',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryPayment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SalaryPayment_month_idx" ON "SalaryPayment"("month");
CREATE INDEX "SalaryPayment_staffId_idx" ON "SalaryPayment"("staffId");

CREATE TABLE "StaffAttendance" (
    "id" SERIAL NOT NULL,
    "staffId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffAttendance_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StaffAttendance_staffId_date_key" ON "StaffAttendance"("staffId", "date");
CREATE INDEX "StaffAttendance_date_idx" ON "StaffAttendance"("date");
ALTER TABLE "StaffAttendance" ADD CONSTRAINT "StaffAttendance_staffId_fkey"
    FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
