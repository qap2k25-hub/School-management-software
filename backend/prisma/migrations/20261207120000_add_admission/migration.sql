-- Online admission applications (ভর্তির আবেদন ফরম, 2026-12-07).
-- New model Admission: the public two-step form (/admission?class=<key>)
-- collects the paper form's fields (names in 3 languages, guardian, both
-- addresses, DOB, previous institution, nationality, religion, 3 mobiles,
-- passport photo, stream per the 5–8 / 9–10 rules) and the payment
-- (form fee ৳100 + one month's class fee, bKash/Nagad send-money + TrxID
-- or cash at the office). The admin reviews them in /admissions; approving
-- auto-creates the Student and records the payment as cleared (see
-- routes/admissions.ts). Student gains the same PDF fields so the
-- auto-created student carries its full data and the admin manual
-- add-student form can enter them directly, plus admissionId linking back
-- to the Admission row it came from (null for manual adds).
-- NOTE: updatedAt has no DEFAULT in Prisma's schema, so the seed rows set
-- createdAt/updatedAt explicitly (there are no seed rows here).

CREATE TABLE "Admission" (
    "id" SERIAL NOT NULL,
    "classKey" TEXT NOT NULL,
    "division" TEXT NOT NULL DEFAULT 'আদর্শ কোচিং',
    "stream" TEXT NOT NULL DEFAULT '',
    "institution" TEXT NOT NULL DEFAULT '',
    "section" TEXT NOT NULL DEFAULT '',
    "studentNameBn" TEXT NOT NULL,
    "studentNameEn" TEXT NOT NULL DEFAULT '',
    "studentNameAr" TEXT NOT NULL DEFAULT '',
    "fatherNameBn" TEXT NOT NULL DEFAULT '',
    "fatherNameEn" TEXT NOT NULL DEFAULT '',
    "fatherNameAr" TEXT NOT NULL DEFAULT '',
    "motherNameBn" TEXT NOT NULL DEFAULT '',
    "motherNameEn" TEXT NOT NULL DEFAULT '',
    "motherNameAr" TEXT NOT NULL DEFAULT '',
    "guardianName" TEXT NOT NULL DEFAULT '',
    "guardianRelation" TEXT NOT NULL DEFAULT '',
    "permVillage" TEXT NOT NULL DEFAULT '',
    "permPostOffice" TEXT NOT NULL DEFAULT '',
    "permUpazila" TEXT NOT NULL DEFAULT '',
    "permDistrict" TEXT NOT NULL DEFAULT '',
    "curVillage" TEXT NOT NULL DEFAULT '',
    "curPostOffice" TEXT NOT NULL DEFAULT '',
    "curUpazila" TEXT NOT NULL DEFAULT '',
    "curDistrict" TEXT NOT NULL DEFAULT '',
    "dob" TEXT NOT NULL DEFAULT '',
    "prevInstitution" TEXT NOT NULL DEFAULT '',
    "prevClass" TEXT NOT NULL DEFAULT '',
    "nationality" TEXT NOT NULL DEFAULT '',
    "religion" TEXT NOT NULL DEFAULT '',
    "mobile1" TEXT NOT NULL DEFAULT '',
    "mobile1Relation" TEXT NOT NULL DEFAULT '',
    "mobile2" TEXT NOT NULL DEFAULT '',
    "mobile2Relation" TEXT NOT NULL DEFAULT '',
    "mobile3" TEXT NOT NULL DEFAULT '',
    "mobile3Relation" TEXT NOT NULL DEFAULT '',
    "photo" TEXT NOT NULL DEFAULT '',
    "paymentMethod" TEXT NOT NULL DEFAULT '',
    "trxId" TEXT NOT NULL DEFAULT '',
    "formFee" INTEGER NOT NULL DEFAULT 100,
    "monthlyFee" INTEGER NOT NULL DEFAULT 0,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "studentId" INTEGER,
    "receiptNo" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Admission_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Admission_status_idx" ON "Admission"("status");
CREATE INDEX "Admission_classKey_idx" ON "Admission"("classKey");

-- Student gains the admission-form fields (same columns as Admission, so an
-- approved application copies straight across) plus admissionId. Existing
-- rows get the defaults ('' / null) — no data is lost.
ALTER TABLE "Student" ADD COLUMN "nameEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "nameAr" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "fatherName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "fatherNameEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "fatherNameAr" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "motherName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "motherNameEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "motherNameAr" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "guardianName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "guardianRelation" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "permVillage" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "permPostOffice" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "permUpazila" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "permDistrict" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "curVillage" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "curPostOffice" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "curUpazila" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "curDistrict" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "prevInstitution" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "prevClass" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "nationality" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "religion" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "mobile2" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "mobile2Relation" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "mobile3" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "mobile3Relation" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "photo" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "admissionId" INTEGER;
