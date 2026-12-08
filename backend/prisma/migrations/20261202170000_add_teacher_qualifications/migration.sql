-- Add teacher qualifications (শিক্ষাগত যোগ্যতা) for the public teachers section.
ALTER TABLE "Teacher" ADD COLUMN "qualifications" TEXT NOT NULL DEFAULT '';

-- Demo values the user provided for MD. Rakibul Islam (shown when his name is
-- tapped on the public teachers section; the admin can change them later).
UPDATE "Teacher"
SET "qualifications" = 'অনার্স (অধ্যয়নরত), রাষ্ট্রবিজ্ঞান বিভাগ, সরকারি এডওয়ার্ড কলেজ, পাবনা; ফাযিল (ডিগ্রী), ইসলামিক স্টাডিজ, ইসলামি আরবি বিশ্ববিদ্যালয়',
    "mobile" = '০১৩০০-৯৪৯২৫১'
WHERE "name" ILIKE '%Rakibul%';
