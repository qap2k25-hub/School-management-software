-- Non-teaching staff (কর্মচারী, 2026-12-13) under Faculty & Staff.
-- divisions: JSON text array of division keys, same convention as
-- Teacher.divisions. status: 'সক্রিয়' | 'নিষ্ক্রিয়' (student convention).
CREATE TABLE "Staff" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL DEFAULT '',
    "designation" TEXT NOT NULL DEFAULT '',
    "mobile" TEXT NOT NULL DEFAULT '',
    "joiningDate" TEXT NOT NULL DEFAULT '',
    "monthlySalary" INTEGER NOT NULL DEFAULT 0,
    "divisions" TEXT NOT NULL DEFAULT '["madrasa"]',
    "status" TEXT NOT NULL DEFAULT 'সক্রিয়',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Staff_pkey" PRIMARY KEY ("id")
);
