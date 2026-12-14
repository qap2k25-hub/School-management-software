-- Principal card image (2026-12-14): the green-gold homepage founder
-- card is a designed picture (headline, photo, name plate, slogan
-- badge baked in — v76 preview), not CSS. The Setting row
-- 'প্রতিষ্ঠান প্রধানের কার্ড ছবি' holds its path or an uploaded data
-- URL (admin Settings → সাধারণ তথ্য); blank keeps the CSS founder
-- card rebuilt from director photo/name/role.
--
-- Seed guard: '/principal-card.jpg' is Quest Academy Pabna's own card
-- (Rakibul Islam's photo), so it is seeded ONLY when this database's
-- institution name is QAP's — another institution's database never
-- receives his picture. Fill-only-where-blank: an admin-set value is
-- never overwritten.
INSERT INTO "Setting" ("key", "value", "createdAt", "updatedAt")
SELECT 'প্রতিষ্ঠান প্রধানের কার্ড ছবি', '/principal-card.jpg', NOW(), NOW()
WHERE EXISTS (
  SELECT 1 FROM "Setting"
  WHERE ("key" = 'প্রতিষ্ঠানের নাম' AND "value" LIKE '%অনুসন্ধানী শিক্ষালয়%')
     OR ("key" = 'প্রতিষ্ঠানের ইংরেজি নাম' AND "value" LIKE '%Quest Academy Pabna%')
)
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
WHERE "Setting"."value" = '';
