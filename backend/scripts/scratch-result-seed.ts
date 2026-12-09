// Scratch seed for the result-system e2e test (SCRATCH DB ONLY —
// never run against live Neon). Creates clearly-marked DEMO data:
// an admin, one teacher (Nine only), two Nine students + one Ten
// student. Run with: DATABASE_URL=<scratch> npx tsx scripts/scratch-result-seed.ts
import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/lib/auth';

async function main() {
  const adminPw = await hashPassword('scratch-admin-123');
  await prisma.user.create({
    data: { name: 'Scratch Admin', username: 'scratchadmin', passwordHash: adminPw, role: 'SUPER_ADMIN', active: true },
  });
  const teacherPw = await hashPassword('teacher-123');
  const teacher = await prisma.teacher.create({
    data: {
      name: 'DEMO Teacher Nine', mobile: '01700000001', monthlySalary: 0,
      employeeId: 'QAP-T-DEMO', passwordHash: teacherPw, active: true,
    },
  });
  await prisma.teacherClass.create({ data: { teacherId: teacher.id, className: 'Nine' } });

  const mkStudent = async (uniqueId: string, name: string, roll: string, className: string, mobile: string) => {
    const pw = await hashPassword(mobile);
    return prisma.student.create({
      data: {
        name, roll, className, mobile, monthlyFee: 0, status: 'সক্রিয়',
        uniqueId, passwordHash: pw,
      },
    });
  };
  const s1 = await mkStudent('QAP-DEMO-001', 'DEMO Student One', '1', 'Nine', '01700000011');
  const s2 = await mkStudent('QAP-DEMO-002', 'DEMO Student Two', '2', 'Nine', '01700000012');
  const s3 = await mkStudent('QAP-DEMO-003', 'DEMO Student Three', '1', 'Ten', '01700000013');
  console.log(JSON.stringify({ teacherId: teacher.id, s1: s1.id, s2: s2.id, s3: s3.id }));
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
