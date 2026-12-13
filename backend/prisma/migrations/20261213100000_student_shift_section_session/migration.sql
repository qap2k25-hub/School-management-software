-- Student-list fields (2026-12-13, approved mockup): শিফট (সকাল/বিকেল),
-- সেকশন (ক/খ/গ/ঘ) and সেশন (শিক্ষাবর্ষ, e.g. '2026'). Group reuses the
-- existing "division" column ('Science'/'Arts', now also 'Commerce')
-- and অবস্থা reuses "status" ('সক্রিয়'/'নিষ্ক্রিয়'), so those need no
-- new columns. Existing students default to '' (not set) and keep
-- working; the admin fills the fields in from the edit form.
ALTER TABLE "Student" ADD COLUMN "shift" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "section" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Student" ADD COLUMN "sessionYear" TEXT NOT NULL DEFAULT '';
