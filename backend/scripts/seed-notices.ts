// Seed/update script for the notice board (run against the Neon DB).
// - Sets the institution address Setting 'ঠিকানা' to the new form.
// - Seeds the 4 real notices from the approved v4 template.
// Idempotent: the address is upserted; a notice is skipped when a notice
// with the same title already exists (no duplicates).
// Usage (from backend/):  npx tsx scripts/seed-notices.ts
// It reads DATABASE_URL from backend/.env — never print or log it.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const NOTICES = [
  {
    title: 'নবম শ্রেণির ক্লাস বন্ধ',
    body: 'মাদ্রাসা ও স্কুল পরীক্ষার কারণে নবম শ্রেণির ক্লাস ৬ ডিসেম্বর ২০২৬ পর্যন্ত বন্ধ থাকবে।',
    date: '2026-11-30', category: 'জরুরি', downloadable: true,
  },
  {
    title: 'বকেয়া বেতন পরিশোধ',
    body: 'সকল বকেয়া বেতন ৫ ডিসেম্বর ২০২৬-এর মধ্যে পরিশোধ করতে হবে।',
    date: '2026-11-30', category: 'বকেয়া', downloadable: false,
  },
  {
    title: 'পঞ্চম থেকে দশম শ্রেণিতে ভর্তি চলছে',
    body: 'ভর্তির জন্য অফিসে যোগাযোগ করুন - ০১৭৭৬-৯৯৭৬৮৮।',
    date: '2026-12-01', category: 'ভর্তি', downloadable: false,
  },
  {
    title: 'অষ্টম শ্রেণির রুটিন প্রকাশিত',
    body: '১৫-৩১ ডিসেম্বর ২০২৬-এর সকালের রুটিন প্রকাশিত হয়েছে।',
    date: '2026-12-01', category: 'রুটিন', downloadable: false,
  },
];

async function main() {
  await prisma.setting.upsert({
    where: { key: 'ঠিকানা' },
    update: { value: 'শিবপুর, আটঘরিয়া, পাবনা' },
    create: { key: 'ঠিকানা', value: 'শিবপুর, আটঘরিয়া, পাবনা' },
  });
  console.log('Setting ঠিকানা set to the new address.');
  let created = 0, skipped = 0;
  for (const n of NOTICES) {
    const existing = await prisma.notice.findFirst({ where: { title: n.title } });
    if (existing) {
      console.log('skip (exists):', n.title);
      skipped++;
      continue;
    }
    await prisma.notice.create({
      data: { ...n, active: true },
    });
    console.log('created:', n.title);
    created++;
  }
  console.log(`done. created=${created} skipped=${skipped}`);
}

main()
  .catch((e) => { console.error('seed-notices failed:', e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
