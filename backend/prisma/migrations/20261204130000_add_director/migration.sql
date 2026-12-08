-- Add the Director table for the homepage Director Panel (above the notice
-- board). The admin edits directors from the directors panel (/directors):
-- name, role, mobile, qualifications and photo. The public homepage loads
-- them from /api/public/directors; tapping a card expands it to show the
-- educational qualifications and the mobile with a WhatsApp link. The photo
-- is a base64 data URL (uploaded, ≤500KB) or a /directors/*.jpg path; empty
-- shows the name's first letter. Qualifications are newline-separated, one
-- per line (chr(10) joins them here).
CREATE TABLE "Director" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT '',
    "mobile" TEXT NOT NULL DEFAULT '',
    "qualifications" TEXT NOT NULL DEFAULT '',
    "photo" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Director_pkey" PRIMARY KEY ("id")
);

-- The three directors from the admission leaflet, in panel order (Tawhidul
-- in the middle so he starts centred in the carousel). Rakibul's photo is
-- the existing /directors/rakibul.jpg file and his mobile is on file;
-- Tawhidul and Abu Talha have no photo or mobile on file yet (the admin
-- adds them from /directors when available). NOTE: updatedAt has no DEFAULT
-- in Prisma's schema (it is set client-side on update), so the seed rows
-- must set it explicitly — otherwise the INSERT fails with a NOT NULL
-- violation on "updatedAt".
INSERT INTO "Director" ("name", "role", "mobile", "qualifications", "photo", "active", "sortOrder", "createdAt", "updatedAt") VALUES
('মোঃ রাকিবুল ইসলাম', 'নির্বাহী পরিচালক', '01300949251', 'অনার্স (অধ্যয়নরত), রাষ্ট্রবিজ্ঞান বিভাগ, সরকারি এডওয়ার্ড কলেজ, পাবনা' || chr(10) || 'ফাযিল (ডিগ্রী), ইসলামিক স্টাডিজ, ইসলামি আরবি বিশ্ববিদ্যালয়', '/directors/rakibul.jpg', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('তাওহীদুল ইসলাম', 'মধ্যপরিচালক', '', 'অনার্স (অধ্যয়নরত), আল-কুরআন ও ইসলামিক স্টাডিজ, ইসলামি বিশ্ববিদ্যালয়, কুষ্টিয়া' || chr(10) || 'কামিল, ইসলামি আরবি বিশ্ববিদ্যালয়, ঢাকা', '', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('আবু তালহা মুহাম্মদ সিগাতুল্লাহ', 'ব্যবস্থাপনা পরিচালক', '', 'ফাযিল (অধ্যয়নরত), তাহা ইসলামিয়া ফাযিল (ডিগ্রী) মাদ্রাসা, শিবপুর, আটঘরিয়া, পাবনা', '', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
