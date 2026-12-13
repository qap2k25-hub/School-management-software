-- Teacher/staff extra form fields (2026-12-13, reference staff form):
-- biometric/RFID card id on Teacher; employee id, biometric id,
-- address and photo on Staff (Teacher already had the other three).
ALTER TABLE "Teacher" ADD COLUMN "biometricId" TEXT NOT NULL DEFAULT '';

ALTER TABLE "Staff" ADD COLUMN "employeeId" TEXT;
ALTER TABLE "Staff" ADD COLUMN "biometricId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Staff" ADD COLUMN "address" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Staff" ADD COLUMN "photo" TEXT NOT NULL DEFAULT '';

CREATE UNIQUE INDEX "Staff_employeeId_key" ON "Staff"("employeeId");
