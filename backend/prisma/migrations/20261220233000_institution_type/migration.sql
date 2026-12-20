-- Institution structure type (Rakibul, 2026-12-20): one codebase,
-- two structures — 'salafi_qawmi' (e.g. Madrasah Ihyaus Sunnah) vs
-- 'alia_coaching_cadet' (e.g. QAP, Ekdanta Cadet). Existing rows
-- default to alia_coaching_cadet; institution 3 is Madrasah
-- Ihyaus Sunnah (Salafi/Qawmi).
ALTER TABLE "Institution" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'alia_coaching_cadet';
UPDATE "Institution" SET "type" = 'salafi_qawmi' WHERE "id" = 3;
