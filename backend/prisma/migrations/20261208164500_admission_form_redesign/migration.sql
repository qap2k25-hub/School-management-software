-- Admission form redesign (2026-12-08, user-approved demos): the online
-- form becomes 5 steps (শিক্ষার্থী, পিতা-মাতা, আচরণ, ঠিকানা, পেমেন্ট).
-- New fields the form now collects; old columns are NOT removed (existing
-- rows and the manual add-student form may still use them — the new form
-- simply stops collecting prevClass, mobile relations, etc.).
--   Admission.gender / bloodGroup / currentInstitution: step 1 fields.
--   Admission.fatherOccupation / motherOccupation / fatherWhatsapp:
--     step 2 fields (পিতা/মাতার পেশা, পিতার হোয়াটসঅ্যাপ).
--   Admission.behavior: JSON map of the 5 kept behavior answers, e.g.
--     {"mobile":"কম","behavior":"অনেক ভালো","obeys":"সবসময়",
--      "study":"খুব আগ্রহী","religion":"খুব আগ্রহী"}.
--   Admission.birthCertDoc / passportPhotoDoc: base64 data URLs of the
--     two document uploads (≤1MB each, like the student photo).
--   Student.gender / bloodGroup / currentInstitution / fatherOccupation /
--     motherOccupation / fatherWhatsapp: copied from the admission on
--     approval, so the auto-created student keeps them.
-- Develop only: this migration is NOT applied to the live Neon database
-- until the user says to deploy to main.

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "bloodGroup" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "currentInstitution" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "fatherOccupation" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "fatherWhatsapp" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "gender" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "motherOccupation" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Admission" ADD COLUMN     "behavior" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "birthCertDoc" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "bloodGroup" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "currentInstitution" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "fatherOccupation" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "fatherWhatsapp" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "gender" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "motherOccupation" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "passportPhotoDoc" TEXT NOT NULL DEFAULT '';
