// Scratch helper: move an exam's publishAt into the past WITHOUT
// touching publishStatus (simulates wall-clock time passing for a
// scheduled exam). Usage: EXAM_ID=<id> npx tsx scripts/scratch-set-publish-past.ts
// SCRATCH DB ONLY — never run against live Neon.
import { prisma } from '../src/lib/prisma';

async function main() {
  const id = parseInt(process.env.EXAM_ID || '', 10);
  if (!id) throw new Error('EXAM_ID env required');
  const past = new Date(Date.now() - 60 * 60 * 1000);
  const saved = await prisma.exam.update({
    where: { id },
    data: { publishAt: past },
    include: { subjects: true },
  });
  console.log(JSON.stringify({ id: saved.id, publishStatus: saved.publishStatus, publishAt: saved.publishAt?.toISOString() }));
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
