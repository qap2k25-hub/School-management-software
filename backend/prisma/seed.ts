// QAP backend seed — loads prisma/seed-data.json (snapshot of the Sheet data
// as of 2026-11-29, same file the AI Studio reference server used).
// Re-running this script RESETS all tables to the seed snapshot.
//   npm run prisma:seed
import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

type SeedData = {
  settings: Record<string, string>;
  students: any[];
  payments: any[];
  teachers: any[];
  feeSetup: any[];
  subjects: any[];
  feeCategories: any[];
  expenseCategories: any[];
  expenses: any[];
  teacherSalaries: any[];
  routineRows: any[];
  classes: string[];
};

async function main() {
  const file = path.join(__dirname, 'seed-data.json');
  const data: SeedData = JSON.parse(fs.readFileSync(file, 'utf-8'));

  // Wipe in FK-safe order.
  await prisma.payment.deleteMany();
  await prisma.teacherSalary.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.routineCell.deleteMany();
  await prisma.student.deleteMany();
  await prisma.teacher.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.feeSetup.deleteMany();
  await prisma.feeCategory.deleteMany();
  await prisma.expenseCategory.deleteMany();
  await prisma.classList.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.routineMeta.deleteMany();

  // Settings: routine range keys live in RoutineMeta, everything else in Setting.
  for (const [key, value] of Object.entries(data.settings)) {
    if (key === 'রুটিনের দিন সংখ্যা') {
      await prisma.routineMeta.create({ data: { key: 'rangeDays', value: String(value) } });
    } else if (key === 'রুটিনের শুরুর তারিখ') {
      await prisma.routineMeta.create({ data: { key: 'rangeStart', value: String(value) } });
    } else {
      await prisma.setting.create({ data: { key, value: String(value ?? '') } });
    }
  }

  for (const name of data.classes) {
    await prisma.classList.create({ data: { name, note: '' } });
  }

  for (const f of data.feeSetup) {
    await prisma.feeSetup.create({
      data: {
        className: f.className,
        monthlyFee: Number(f.monthlyFee) || 0,
        admissionFee: Number(f.admissionFee) || 0,
        otherFee: Number(f.otherFee) || 0,
        note: f.note || '',
      },
    });
  }

  for (const c of data.feeCategories) {
    await prisma.feeCategory.create({
      data: { name: c.name, status: c.status || 'সক্রিয়', description: c.description || '' },
    });
  }
  for (const c of data.expenseCategories) {
    await prisma.expenseCategory.create({
      data: { name: c.name, status: c.status || 'সক্রিয়', description: c.description || '' },
    });
  }

  for (const s of data.subjects) {
    await prisma.subject.create({
      data: { name: s.name, code: s.code || '', className: s.className || '', type: s.type || 'Theory' },
    });
  }

  const studentIdByNameRoll = new Map<string, number>();
  for (const st of data.students) {
    const created = await prisma.student.create({
      data: {
        name: st.name,
        className: st.className,
        roll: String(st.roll ?? ''),
        mobile: st.mobile || '',
        monthlyFee: Number(st.monthlyFee) || 0,
        admissionDate: st.admissionDate || '',
        status: st.status || 'সক্রিয়',
        division: st.division || '',
        program: st.program || '',
        course: st.course || '',
        uniqueId: st.uniqueId || '',
        institution: st.institution || '',
        dob: st.dob || '',
      },
    });
    studentIdByNameRoll.set(`${st.name}|${st.roll}`, created.id);
  }

  for (const t of data.teachers) {
    await prisma.teacher.create({
      data: {
        name: t.name,
        mobile: String(t.mobile || '').replace(/\s+/g, ''),
        monthlySalary: Number(t.monthlySalary) || 0,
        employeeId: t.employeeId ? String(t.employeeId) : null,
        email: t.email || '',
        designation: t.designation || '',
        department: t.department || '',
        joiningDate: t.joiningDate || '',
        gender: t.gender || '',
        bloodGroup: t.bloodGroup || '',
        address: t.address || '',
        photo: t.photo || '',
      },
    });
  }

  for (const p of data.payments) {
    const isVoid = p.status === 'বাতিল';
    await prisma.payment.create({
      data: {
        receiptNo: String(p.receiptNo),
        date: p.date || '',
        studentId: studentIdByNameRoll.get(`${p.studentName}|${p.roll}`) ?? null,
        studentName: p.studentName || '',
        roll: String(p.roll ?? ''),
        className: p.className || '',
        month: p.month || '',
        amount: Number(p.amount) || 0,
        method: p.method || 'নগদ',
        note: p.note || '',
        head: p.head || 'Tuition Fee',
        status: isVoid ? 'বাতিল' : '',
        void: isVoid,
      },
    });
  }

  for (const e of data.expenses || []) {
    await prisma.expense.create({
      data: {
        date: e.date || '',
        description: e.description || '',
        head: e.head || '',
        amount: Number(e.amount) || 0,
        note: e.note || '',
        vendor: e.vendor || '',
        method: e.method || '',
        voucherNo: e.voucherNo || '',
        refNo: e.refNo || '',
      },
    });
  }

  for (const r of data.routineRows) {
    await prisma.routineCell.create({
      data: {
        className: r.className,
        day: r.day || '',
        dayIndex: Number(r.dayIndex) || 0,
        period: Number(r.period) || 0,
        start: r.start || '',
        end: r.end || '',
        subject: r.subject || '',
        teacher: r.teacher || '',
      },
    });
  }

  const counts = {
    students: await prisma.student.count(),
    payments: await prisma.payment.count(),
    paymentsActive: await prisma.payment.count({ where: { void: false } }),
    teachers: await prisma.teacher.count(),
    subjects: await prisma.subject.count(),
    feeSetup: await prisma.feeSetup.count(),
    feeCategories: await prisma.feeCategory.count(),
    expenseCategories: await prisma.expenseCategory.count(),
    routineCells: await prisma.routineCell.count(),
    classes: await prisma.classList.count(),
    settings: await prisma.setting.count(),
    routineMeta: await prisma.routineMeta.count(),
  };
  console.log('[seed] done:', JSON.stringify(counts));
}

main()
  .catch((e) => {
    console.error('[seed] failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
