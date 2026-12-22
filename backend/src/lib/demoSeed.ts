// Demo data for a NEW institution (2026-12-19, Rakibul's order:
// "QAP er websites a j demo chilo oi ghulo diye dao, tara oi demo
// dekhe bujhe kothai kon information bosate hobe ta thik korbe").
//
// A freshly provisioned tenant database used to start completely
// blank, so the customer could not tell where anything goes. This
// seeds the same KIND of demo content QAP's site carries — class
// list, sample fees, admission fee heads, notices, events,
// testimonials, teachers, division/class page texts, homepage
// sample lines, demo students — but never QAP's real name, phone,
// address or photos. Every sample text is marked ডেমো / নমুনা so it
// is obvious it must be replaced with the institution's own data.
//
// Fill-only-where-blank: this also runs from the owner panel's
// "ডেমো ডেটা বসাও" button on an already-live institution (e.g.
// Madrasah Ihyaus Sunnah, provisioned before this existed), so it
// must NEVER overwrite or delete real data:
//   - a Setting / DivisionInfo / ClassDetail field is filled only
//     when it is currently blank (a ৳0 fee counts as blank);
//   - list content (notices, events, testimonials, teachers,
//     directors, students, routine…) is seeded only when that
//     table/section is completely empty;
//   - class/fee/head rows are created only when missing.
// Running it twice therefore changes nothing the second time.
import type { PrismaClient } from '@prisma/client';
import { SETTING_KEYS, CLASS_TEMPLATE_KEY } from './siteSettings';
import { DIVISION_PROGRAMS } from './helpers';
import { DEMO_DIRECTOR_NAME, demoDirectorCleanupDone } from './tenant';

export interface DemoSeedInput {
  institutionName: string;
  coreDivision: string; // 'madrasa' | 'school' | 'kindergarten'
  divisions: Record<string, boolean>; // owner switches
  type?: string; // 'salafi_qawmi' | 'alia_coaching_cadet' (2026-12-20)
}

export type DemoSeedSummary = Record<string, number>;

const DIVISION_KEYS = ['coaching', 'madrasa', 'quran', 'computer'] as const;
type DivisionKey = (typeof DIVISION_KEYS)[number];

interface DemoClass {
  name: string;
  labelBn: string;
  sortOrder: number;
  monthlyFee: number; // sample fee (নমুনা) — admin changes it
}

// Sample class lists per division, mirroring QAP's seeded lists
// (madrasa Play–Ten, coaching Five–Ten) with sample fees like the
// green-gold class-page samples. Quran/computer had no QAP list, so
// they get a small generic demo list the admin can rename/delete.
const DEMO_CLASSES: Record<DivisionKey, DemoClass[]> = {
  madrasa: [
    { name: 'Play', labelBn: 'প্লে', sortOrder: 1, monthlyFee: 500 },
    { name: 'Nursery', labelBn: 'নার্সারি', sortOrder: 2, monthlyFee: 500 },
    { name: 'One', labelBn: 'প্রথম', sortOrder: 3, monthlyFee: 500 },
    { name: 'Two', labelBn: 'দ্বিতীয়', sortOrder: 4, monthlyFee: 500 },
    { name: 'Three', labelBn: 'তৃতীয়', sortOrder: 5, monthlyFee: 500 },
    { name: 'Four', labelBn: 'চতুর্থ', sortOrder: 6, monthlyFee: 500 },
    { name: 'Five', labelBn: 'পঞ্চম', sortOrder: 7, monthlyFee: 500 },
    { name: 'Six', labelBn: 'ষষ্ঠ', sortOrder: 8, monthlyFee: 600 },
    { name: 'Seven', labelBn: 'সপ্তম', sortOrder: 9, monthlyFee: 700 },
    { name: 'Eight', labelBn: 'অষ্টম', sortOrder: 10, monthlyFee: 800 },
    { name: 'Nine', labelBn: 'নবম', sortOrder: 11, monthlyFee: 1000 },
    { name: 'Ten', labelBn: 'দশম', sortOrder: 12, monthlyFee: 1000 },
  ],
  coaching: [
    { name: 'Five', labelBn: 'পঞ্চম', sortOrder: 5, monthlyFee: 500 },
    { name: 'Six', labelBn: 'ষষ্ঠ', sortOrder: 6, monthlyFee: 600 },
    { name: 'Seven', labelBn: 'সপ্তম', sortOrder: 7, monthlyFee: 700 },
    { name: 'Eight', labelBn: 'অষ্টম', sortOrder: 8, monthlyFee: 800 },
    { name: 'Nine', labelBn: 'নবম', sortOrder: 9, monthlyFee: 1000 },
    { name: 'Ten', labelBn: 'দশম', sortOrder: 10, monthlyFee: 1000 },
  ],
  quran: [
    { name: 'Qaida', labelBn: 'কায়দা', sortOrder: 1, monthlyFee: 300 },
    { name: 'Ampara', labelBn: 'আমপারা', sortOrder: 2, monthlyFee: 300 },
    { name: 'Quran', labelBn: 'কোরআন শরীফ', sortOrder: 3, monthlyFee: 400 },
  ],
  computer: [
    { name: 'Basic', labelBn: 'বেসিক কোর্স', sortOrder: 1, monthlyFee: 1000 },
    { name: 'Advanced', labelBn: 'অ্যাডভান্সড কোর্স', sortOrder: 2, monthlyFee: 1500 },
  ],
};

// One-time admission fee heads (same five QAP seeds), sample amounts.
const DEMO_ADMISSION_HEADS = [
  { nameBn: 'ভর্তি ফি', nameEn: 'Admission Fee', amount: 1000, sortOrder: 1 },
  { nameBn: 'সেশন চার্জ', nameEn: 'Session Charge', amount: 500, sortOrder: 2 },
  { nameBn: 'পরীক্ষার ফি', nameEn: 'Exam Fee', amount: 300, sortOrder: 3 },
  { nameBn: 'ডায়েরি ও আইডি কার্ড', nameEn: 'Diary & ID Card', amount: 200, sortOrder: 4 },
  { nameBn: 'অন্যান্য', nameEn: 'Others', amount: 0, sortOrder: 5 },
];

const DEMO_PHONE = '01700-000000'; // clearly a sample number

function bnDigits(n: number): string {
  return String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
}

// Today in Asia/Dhaka as YYYY-MM-DD (+ its year).
function dhakaToday(): { date: string; year: string; month: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, year: get('year'), month: get('month') };
}

function coreDivisionNameBn(coreDivision: string): string {
  if (coreDivision === 'school') return 'স্কুল বিভাগ';
  if (coreDivision === 'kindergarten') return 'কিন্ডারগার্টেন বিভাগ';
  return 'মাদ্রাসা বিভাগ';
}

function divisionNameBn(key: DivisionKey, coreDivision: string): string {
  if (key === 'madrasa') return coreDivisionNameBn(coreDivision);
  if (key === 'coaching') return 'আদর্শ কোচিং বিভাগ';
  if (key === 'quran') return 'নূরানী কোরআন শিক্ষা';
  return 'কম্পিউটার ট্রেনিং';
}

function subjectsFor(key: DivisionKey, className: string): string[] {
  if (key === 'quran') return ['কায়দা', 'আমপারা', 'কোরআন তিলাওয়াত', 'দোয়া ও মাসআলা'];
  if (key === 'computer') return ['কম্পিউটার বেসিক', 'টাইপিং', 'MS Word', 'MS Excel'];
  const senior = ['Six', 'Seven', 'Eight', 'Nine', 'Ten'].includes(className);
  const base = ['বাংলা', 'ইংরেজি', 'গণিত'];
  if (key === 'madrasa') base.push('আরবি', 'কোরআন');
  if (senior) base.push('বিজ্ঞান', 'সমাজবিজ্ঞান');
  else base.push('পরিবেশ পরিচিতি');
  return base;
}

export async function seedDemoData(
  client: PrismaClient,
  input: DemoSeedInput,
): Promise<DemoSeedSummary> {
  const summary: DemoSeedSummary = {};
  const add = (key: string, n: number) => {
    if (n > 0) summary[key] = (summary[key] || 0) + n;
  };
  const onDivisions = DIVISION_KEYS.filter((k) => input.divisions[k]);
  // Structure type (2026-12-20): owner switches decide what is on;
  // with no switch on, a Salafi/Qawmi institution seeds madrasa+quran,
  // Alia/coaching/cadet seeds the core madrasa division.
  const divisions = onDivisions.length > 0
    ? onDivisions
    : input.type === 'salafi_qawmi'
      ? (['madrasa', 'quran'] as DivisionKey[])
      : (['madrasa'] as DivisionKey[]);
  const today = dhakaToday();
  const instName = (input.institutionName || '').trim();

  // ---------- Settings (homepage sample lines) ----------
  // Filled only where blank/missing. Send-money numbers are left
  // blank on purpose — a sample bKash/Nagad number could take real
  // payments to the wrong place.
  const demoSettings: Record<string, string> = {
    [SETTING_KEYS.instituteName]: instName,
    [SETTING_KEYS.instituteNameEn]: /[A-Za-z]/.test(instName) ? instName : '',
    [SETTING_KEYS.address]: 'ডেমো ঠিকানা — এখানে প্রতিষ্ঠানের ঠিকানা বসান',
    [SETTING_KEYS.phone]: DEMO_PHONE,
    [SETTING_KEYS.email]: 'demo@example.com',
    [SETTING_KEYS.session]: today.year,
    [SETTING_KEYS.slogan]: 'ডেমো স্লোগান — এখানে প্রতিষ্ঠানের স্লোগান বসান',
    [SETTING_KEYS.goalText]:
      'ডেমো লেখা: এখানে প্রতিষ্ঠানের লক্ষ্য ও উদ্দেশ্য লিখুন। অ্যাডমিন প্যানেলের Settings থেকে এই লেখা বদলে নিজেদের লক্ষ্য-উদ্দেশ্য বসান।',
    [SETTING_KEYS.principalMessage]:
      'ডেমো লেখা: আসসালামু আলাইকুম। এখানে প্রতিষ্ঠান প্রধানের বাণী লিখুন — অ্যাডমিন প্যানেলের Settings থেকে বদলে নিজের কথা বসান।',
    [SETTING_KEYS.admissionFormFee]: '100',
    [SETTING_KEYS.prorationReducedFromDay]: '11',
    [SETTING_KEYS.prorationOfficeFromDay]: '21',
    [SETTING_KEYS.prorationPercent]: '70',
    [CLASS_TEMPLATE_KEY]: JSON.stringify({
      features: [
        'ডেমো: প্রতিদিনের পড়া প্রতিদিন আদায়',
        'ডেমো: সাপ্তাহিক পরীক্ষা ও রেজাল্ট',
        'ডেমো: অভিভাবকের সাথে নিয়মিত যোগাযোগ',
      ],
      featuresSsc: [
        'ডেমো: বোর্ড প্রশ্নের অনুশীলন',
        'ডেমো: মডেল টেস্ট ও রিভিশন ক্লাস',
      ],
      accordion: [
        { title: 'ডেমো: ক্লাসের সময়', description: 'এখানে ক্লাসের সময় লিখুন।' },
        { title: 'ডেমো: ভর্তির নিয়ম', description: 'এখানে ভর্তির নিয়ম লিখুন।' },
      ],
      exclusive: [
        { title: 'ডেমো: বিশেষ সুবিধা', description: 'এখানে এই ক্লাসের বিশেষ সুবিধা লিখুন।' },
      ],
      faq: [
        { question: 'ডেমো: ভর্তি হতে কী কী লাগবে?', answer: 'এখানে উত্তর লিখুন — যেমন জন্ম নিবন্ধনের ফটোকপি ও ছবি।' },
        { question: 'ডেমো: মাসিক ফি কত?', answer: 'এখানে এই ক্লাসের মাসিক ফি লিখুন।' },
      ],
      syllabusTopics: 'ডেমো: এখানে এই ক্লাসের সিলেবাসের বিষয়গুলো লিখুন।',
      paymentInfo: 'ডেমো: এখানে ফি পরিশোধের নিয়ম লিখুন।',
    }),
  };
  for (const [key, value] of Object.entries(demoSettings)) {
    if (!value) continue;
    const row = await client.setting.findUnique({ where: { key } });
    if (!row) {
      await client.setting.create({ data: { key, value } });
      add('settings', 1);
    } else if (!row.value.trim()) {
      await client.setting.update({ where: { key }, data: { value } });
      add('settings', 1);
    }
  }

  // ---------- Admission banner (red strip) ----------
  const banner = await client.bannerSettings.findUnique({ where: { id: 1 } });
  const demoBanner = {
    line1: 'ভর্তি চলছে (ডেমো)',
    badge: `${today.year} শিক্ষাবর্ষ`,
    line3: 'ডেমো লেখা — ব্যানার সেটিংস থেকে নিজেদের লেখা বসান',
    greenLabel: 'যোগাযোগ',
    greenText: DEMO_PHONE,
    redLabel: 'আসন সীমিত',
    phone: DEMO_PHONE,
  };
  if (!banner) {
    await client.bannerSettings.create({ data: { id: 1, isActive: true, ...demoBanner } });
    add('banner', 1);
  } else {
    const fill: Record<string, string> = {};
    for (const [k, v] of Object.entries(demoBanner)) {
      if (!String((banner as unknown as Record<string, unknown>)[k] || '').trim()) fill[k] = v;
    }
    if (Object.keys(fill).length > 0) {
      await client.bannerSettings.update({ where: { id: 1 }, data: fill });
      add('banner', 1);
    }
  }

  // ---------- Attendance start time ----------
  const att = await client.attendanceSetting.findUnique({ where: { id: 1 } });
  if (!att) {
    await client.attendanceSetting.create({
      data: { id: 1, startTime: '08:00', lateAfterMinutes: 10 },
    });
    add('attendanceSetting', 1);
  } else if (!att.startTime.trim()) {
    await client.attendanceSetting.update({ where: { id: 1 }, data: { startTime: '08:00' } });
    add('attendanceSetting', 1);
  }

  // ---------- Class list + fees + admission heads + subjects ----------
  for (const div of divisions) {
    for (const cls of DEMO_CLASSES[div]) {
      const existingClass = await client.classList.findUnique({
        where: { division_name: { division: div, name: cls.name } },
      });
      if (!existingClass) {
        await client.classList.create({
          data: {
            division: div, name: cls.name, labelBn: cls.labelBn,
            sortOrder: cls.sortOrder, active: true,
          },
        });
        add('classes', 1);
      } else if (!existingClass.labelBn.trim()) {
        await client.classList.update({
          where: { id: existingClass.id }, data: { labelBn: cls.labelBn },
        });
        add('classes', 1);
      }

      const fee = await client.feeSetup.findUnique({
        where: { division_className: { division: div, className: cls.name } },
      });
      if (!fee) {
        await client.feeSetup.create({
          data: {
            division: div, className: cls.name, monthlyFee: cls.monthlyFee,
            note: 'ডেমো ফি — নিজেদের ফি বসান',
          },
        });
        add('feeSetup', 1);
      } else if (fee.monthlyFee === 0) {
        await client.feeSetup.update({
          where: { id: fee.id },
          data: { monthlyFee: cls.monthlyFee, note: fee.note || 'ডেমো ফি — নিজেদের ফি বসান' },
        });
        add('feeSetup', 1);
      }

      for (const head of DEMO_ADMISSION_HEADS) {
        const existingHead = await client.admissionFeeHead.findFirst({
          where: { division: div, className: cls.name, nameBn: head.nameBn },
        });
        if (!existingHead) {
          await client.admissionFeeHead.create({
            data: { division: div, className: cls.name, ...head, active: true },
          });
          add('admissionFeeHeads', 1);
        } else if (existingHead.amount === 0 && head.amount > 0) {
          await client.admissionFeeHead.update({
            where: { id: existingHead.id }, data: { amount: head.amount },
          });
          add('admissionFeeHeads', 1);
        }
      }

      const subjectCount = await client.subject.count({
        where: { division: div, className: cls.name },
      });
      if (subjectCount === 0) {
        const subjects = subjectsFor(div, cls.name);
        await client.subject.createMany({
          data: subjects.map((name) => ({ division: div, name, className: cls.name })),
        });
        add('subjects', subjects.length);
      }
    }
  }

  // ---------- Division page content ----------
  // The madrasa core division carries the একাডেমিক/কিতাব demo card
  // (2026-12-19, Rakibul approved the banner image): name, class
  // range and banner image, all replaceable in Division Customize.
  // The approved banner carries Madrasah Ihyaus Sunnah's own name, so
  // only that institution gets it; other new madrasas get the generic
  // ডেমো version of the same card — never another institution's name.
  const isIhyausSunnah = /ihyaus|ইহয়াউস/i.test(instName);
  for (const div of divisions) {
    const academicKitab = div === 'madrasa' && input.coreDivision === 'madrasa';
    const nameBn = academicKitab
      ? 'একাডেমিক/কিতাব বিভাগ'
      : divisionNameBn(div, input.coreDivision);
    const demoInfo: {
      name: string; sub: string; tagline: string; about: string;
      dates: string; schedule: string; bannerImg?: string;
    } = {
      name: nameBn,
      sub: academicKitab
        ? 'প্লে থেকে উচ্চ মাধ্যমিক এবং দাওরায়ে হাদিস'
        : 'ডেমো — বিভাগের ছোট পরিচিতি এখানে বসান',
      tagline: 'ডেমো ট্যাগলাইন — এই বিভাগের আকর্ষণীয় এক লাইন লিখুন',
      about:
        `ডেমো লেখা: এখানে ${nameBn} সম্পর্কে বিস্তারিত লিখুন — কী পড়ানো হয়, কাদের জন্য, ` +
        'কীভাবে ভর্তি হতে হয়। অ্যাডমিন প্যানেলের Division Customize থেকে বদলে নিজেদের লেখা বসান।',
      dates: 'ডেমো: ভর্তির তারিখ এখানে বসান',
      schedule: 'ডেমো: সকাল ৮টা – দুপুর ১টা (নিজেদের সময় বসান)',
      ...(academicKitab
        ? {
            bannerImg: isIhyausSunnah
              ? '/demo-banner/madrasah-ihyaus-sunnah-academic-kitab.webp'
              : '/demo-banner/academic-kitab.webp',
          }
        : {}),
    };
    const info = await client.divisionInfo.findUnique({ where: { division: div } });
    if (!info) {
      await client.divisionInfo.create({ data: { division: div, ...demoInfo } });
      add('divisionInfo', 1);
    } else {
      const fill: Record<string, string> = {};
      for (const [k, v] of Object.entries(demoInfo)) {
        if (!String((info as unknown as Record<string, unknown>)[k] || '').trim()) fill[k] = v;
      }
      // Madrasah Ihyaus Sunnah may already carry the earlier generic
      // demo name/sub from a previous ডেমো ডেটা বসাও press — those are
      // demo texts, not their real data, so the approved
      // একাডেমিক/কিতাব name/range replaces exactly those defaults.
      if (academicKitab && isIhyausSunnah) {
        if (info.name.trim() === 'মাদ্রাসা বিভাগ') fill.name = demoInfo.name;
        if (info.sub.trim().startsWith('ডেমো —')) fill.sub = demoInfo.sub;
      }
      if (Object.keys(fill).length > 0) {
        await client.divisionInfo.update({ where: { division: div }, data: fill });
        add('divisionInfo', 1);
      }
    }

    if ((await client.divisionDoc.count({ where: { division: div } })) === 0) {
      const docs = [
        'ডেমো: শিক্ষার্থীর জন্ম নিবন্ধনের ফটোকপি',
        'ডেমো: পাসপোর্ট সাইজের ছবি ২ কপি',
        'ডেমো: অভিভাবকের জাতীয় পরিচয়পত্রের ফটোকপি',
      ];
      await client.divisionDoc.createMany({
        data: docs.map((text, i) => ({ division: div, text, sortOrder: i + 1 })),
      });
      add('divisionDocs', docs.length);
    }

    if ((await client.divisionCourse.count({ where: { division: div } })) === 0) {
      const courses = DEMO_CLASSES[div].map((cls, i) => ({
        division: div,
        name: `${cls.labelBn} শ্রেণি`,
        detail: 'ডেমো — এই শ্রেণির বিবরণ এখানে বসান',
        fee: `৳${bnDigits(cls.monthlyFee)}`,
        sortOrder: i + 1,
      }));
      await client.divisionCourse.createMany({ data: courses });
      add('divisionCourses', courses.length);
    }

    if ((await client.divisionFeature.count({ where: { division: div } })) === 0) {
      const features = [
        { title: 'ডেমো: অভিজ্ঞ শিক্ষক', text: 'এখানে এই বিভাগের বৈশিষ্ট্য লিখুন।' },
        { title: 'ডেমো: নিয়মিত পরীক্ষা', text: 'সাপ্তাহিক ও মাসিক পরীক্ষার ব্যবস্থা — নিজেদের মতো বদলে নিন।' },
        { title: 'ডেমো: যত্নশীল পরিবেশ', text: 'এখানে আরেকটি বৈশিষ্ট্য লিখুন।' },
      ];
      await client.divisionFeature.createMany({
        data: features.map((f, i) => ({ division: div, ...f, sortOrder: i + 1 })),
      });
      add('divisionFeatures', features.length);
    }

    if ((await client.admissionStep.count({ where: { division: div } })) === 0) {
      const steps = [
        'ডেমো: অফিসে এসে বা অনলাইনে ভর্তি ফরম পূরণ করুন',
        'ডেমো: প্রয়োজনীয় কাগজপত্র জমা দিন',
        'ডেমো: ভর্তি ফি পরিশোধ করে রসিদ নিন',
        'ডেমো: ক্লাস রুটিন বুঝে নিয়ে ক্লাস শুরু করুন',
      ];
      await client.admissionStep.createMany({
        data: steps.map((text, i) => ({ division: div, text, sortOrder: i + 1 })),
      });
      add('admissionSteps', steps.length);
    }
  }

  // ---------- Class detail pages (Play–Ten of madrasa/coaching) ----------
  const detailClasses = new Map<string, DemoClass>();
  for (const div of divisions) {
    if (div !== 'madrasa' && div !== 'coaching') continue;
    for (const cls of DEMO_CLASSES[div]) {
      if (!detailClasses.has(cls.name)) detailClasses.set(cls.name, cls);
    }
  }
  for (const cls of detailClasses.values()) {
    const key = cls.name.toLowerCase();
    const subjects = subjectsFor(divisions.includes('madrasa') ? 'madrasa' : 'coaching', cls.name);
    const demoDetail = {
      name: `${cls.labelBn} শ্রেণি`,
      subjects: subjects.join(', '),
      description:
        `ডেমো লেখা: এখানে ${cls.labelBn} শ্রেণি সম্পর্কে লিখুন — কী কী পড়ানো হয়, ` +
        'কীভাবে পড়ানো হয়। Class Customize থেকে বদলে নিজেদের লেখা বসান।',
      bannerDescription: `ডেমো: ${cls.labelBn} শ্রেণিতে ভর্তি চলছে — ব্যানারের লেখা এখানে বসান`,
      teachingSystem: 'ডেমো লেখা: এখানে পাঠদানের সিস্টেম সম্পর্কে লিখুন।',
      classroomItems: 'ডেমো লেখা: এখানে শ্রেণিকক্ষে যা যা থাকছে তা লিখুন।',
      islamicIntegration: 'ডেমো লেখা: এখানে আধুনিক ও ইসলামি শিক্ষার সমন্বয় সম্পর্কে লিখুন।',
      paymentInfo: 'ডেমো: এখানে ফি পরিশোধের নিয়ম লিখুন।',
      group: ['Five', 'Six', 'Seven', 'Eight'].includes(cls.name)
        ? 'ক্লাস ৫-৮'
        : ['Nine', 'Ten'].includes(cls.name)
          ? 'এসএসসি'
          : '',
    };
    const detail = await client.classDetail.findUnique({ where: { key } });
    if (!detail) {
      await client.classDetail.create({
        data: { key, ...demoDetail, fee: cls.monthlyFee, sortOrder: cls.sortOrder, active: true },
      });
      add('classDetails', 1);
    } else {
      const fill: Record<string, string | number> = {};
      for (const [k, v] of Object.entries(demoDetail)) {
        if (v && !String((detail as unknown as Record<string, unknown>)[k] || '').trim()) fill[k] = v;
      }
      if (detail.fee === 0) fill.fee = cls.monthlyFee;
      if (Object.keys(fill).length > 0) {
        await client.classDetail.update({ where: { key }, data: fill });
        add('classDetails', 1);
      }
    }

    if ((await client.classFeature.count({ where: { classKey: key } })) === 0) {
      const rows = [
        'ডেমো: প্রতিদিনের পড়া প্রতিদিন আদায়',
        'ডেমো: সাপ্তাহিক পরীক্ষা ও রেজাল্ট',
        'ডেমো: অভিভাবকের সাথে নিয়মিত যোগাযোগ',
      ];
      await client.classFeature.createMany({
        data: rows.map((text, i) => ({ classKey: key, text, sortOrder: i + 1 })),
      });
      add('classFeatures', rows.length);
    }
    if ((await client.classAccordion.count({ where: { classKey: key } })) === 0) {
      const rows = [
        { title: 'ডেমো: ক্লাসের সময়', description: 'এখানে ক্লাসের সময় লিখুন।' },
        { title: 'ডেমো: ভর্তির নিয়ম', description: 'এখানে ভর্তির নিয়ম লিখুন।' },
      ];
      await client.classAccordion.createMany({
        data: rows.map((r, i) => ({ classKey: key, ...r, sortOrder: i + 1 })),
      });
      add('classAccordions', rows.length);
    }
    if ((await client.classExclusive.count({ where: { classKey: key } })) === 0) {
      const rows = [
        { title: 'ডেমো: বিশেষ সুবিধা', description: 'এখানে এই ক্লাসের বিশেষ সুবিধা লিখুন।' },
      ];
      await client.classExclusive.createMany({
        data: rows.map((r, i) => ({ classKey: key, ...r, sortOrder: i + 1 })),
      });
      add('classExclusives', rows.length);
    }
    if ((await client.classSyllabus.count({ where: { classKey: key } })) === 0) {
      await client.classSyllabus.createMany({
        data: subjects.map((subject, i) => ({
          classKey: key, subject,
          topics: 'ডেমো: এই বিষয়ের অধ্যায়গুলো এখানে লিখুন।',
          sortOrder: i + 1,
        })),
      });
      add('classSyllabus', subjects.length);
    }
    if ((await client.classFaq.count({ where: { classKey: key } })) === 0) {
      const rows = [
        { question: 'ডেমো: ভর্তি হতে কী কী লাগবে?', answer: 'এখানে উত্তর লিখুন — যেমন জন্ম নিবন্ধনের ফটোকপি ও ছবি।' },
        { question: 'ডেমো: মাসিক ফি কত?', answer: `নমুনা ফি ৳${bnDigits(cls.monthlyFee)} — নিজেদের ফি বসান।` },
      ];
      await client.classFaq.createMany({
        data: rows.map((r, i) => ({ classKey: key, ...r, sortOrder: i + 1 })),
      });
      add('classFaqs', rows.length);
    }
  }

  // ---------- Notices / events / testimonials (only if empty) ----------
  if ((await client.notice.count()) === 0) {
    const notices = [
      {
        title: 'ডেমো নোটিশ: নতুন শিক্ষাবর্ষে ভর্তি চলছে',
        body: 'ডেমো লেখা: এখানে ভর্তির বিস্তারিত লিখুন — কোন কোন শ্রেণিতে, কবে পর্যন্ত, কী কী কাগজ লাগবে। নোটিশ প্যানেল থেকে বদলে নিজেদের নোটিশ বসান।',
        category: 'ভর্তি',
      },
      {
        title: 'ডেমো নোটিশ: ক্লাস রুটিন প্রকাশিত হয়েছে',
        body: 'ডেমো লেখা: এখানে রুটিন সম্পর্কে লিখুন।',
        category: 'রুটিন',
      },
      {
        title: 'ডেমো নোটিশ: অভিভাবক সভা',
        body: 'ডেমো লেখা: এখানে অভিভাবক সভার তারিখ, সময় ও স্থান লিখুন।',
        category: 'অন্যান্য',
      },
    ];
    await client.notice.createMany({
      data: notices.map((n) => ({ ...n, date: today.date, active: true })),
    });
    add('notices', notices.length);
  }

  if ((await client.event.count()) === 0) {
    const events = [
      'ডেমো ইভেন্ট: বার্ষিক ক্রীড়া প্রতিযোগিতা',
      'ডেমো ইভেন্ট: পুরস্কার বিতরণী অনুষ্ঠান',
      'ডেমো ইভেন্ট: শিক্ষা সফর',
    ];
    await client.event.createMany({
      data: events.map((title, i) => ({
        title,
        eventDate: 'ডেমো তারিখ',
        description: 'ডেমো লেখা: ইভেন্ট প্যানেল থেকে এই ইভেন্টের ছবি আপলোড করে নিজেদের বিবরণ বসান।',
        image: '',
        active: true,
        sortOrder: i + 1,
      })),
    });
    add('events', events.length);
  }

  // Board exam results (2026-12-21): ডেমো rows for the homepage
  // results section, only when the table is empty. Exam types are
  // admin-named data — these samples show where real ones go.
  if ((await client.boardResult.count()) === 0) {
    const rows = [
      { division: 'madrasa', examType: 'ডেমো: দাওরায়ে হাদিস', year: 2026, students: 18, scholarship: 'মুমতাজ-০৫', gradeAPlus: 9, gradeA: 6, gradeAMinus: 3, gradeB: 0, gradeC: 0, gradeF: 0 },
      { division: 'madrasa', examType: 'ডেমো: দাওরায়ে হাদিস', year: 2025, students: 15, scholarship: 'মুমতাজ-০৪', gradeAPlus: 7, gradeA: 5, gradeAMinus: 3, gradeB: 0, gradeC: 0, gradeF: 0 },
      { division: 'madrasa', examType: 'ডেমো: মিশকাত', year: 2026, students: 20, scholarship: 'মুমতাজ-০৬', gradeAPlus: 10, gradeA: 7, gradeAMinus: 3, gradeB: 0, gradeC: 0, gradeF: 0 },
      { division: 'madrasa', examType: 'ডেমো: দাখিল', year: 2026, students: 35, scholarship: 'ট্যালেন্টপুল-০২, সাধারণ-০৩', gradeAPlus: 20, gradeA: 9, gradeAMinus: 4, gradeB: 2, gradeC: 0, gradeF: 0 },
      { division: 'quran', examType: 'ডেমো: হিফজ', year: 2026, students: 22, scholarship: 'ট্যালেন্টপুল-০৩', gradeAPlus: 12, gradeA: 7, gradeAMinus: 3, gradeB: 0, gradeC: 0, gradeF: 0 },
      { division: 'quran', examType: 'ডেমো: নূরানী সমাপনী', year: 2026, students: 40, scholarship: 'সাধারণ-০৫', gradeAPlus: 22, gradeA: 12, gradeAMinus: 6, gradeB: 0, gradeC: 0, gradeF: 0 },
    ];
    await client.boardResult.createMany({
      data: rows.map((r, i) => ({ ...r, active: true, sortOrder: i + 1 })),
    });
    add('boardResults', rows.length);
  }

  if ((await client.testimonial.count()) === 0) {
    const rows = [
      {
        name: 'ডেমো অভিভাবক ১', classLabel: 'অভিভাবক', avatarKind: 'male', gradient: 'maroon',
        comment: 'ডেমো মন্তব্য: এখানে অভিভাবকের মতামত বসবে — Testimonials প্যানেল থেকে বদলে আসল মতামত বসান।',
      },
      {
        name: 'ডেমো অভিভাবক ২', classLabel: 'অভিভাবক', avatarKind: 'female', gradient: 'olive',
        comment: 'ডেমো মন্তব্য: শিক্ষকদের যত্ন ও নিয়মিত পরীক্ষা নিয়ে অভিভাবকের কথা এখানে লিখুন।',
      },
      {
        name: 'ডেমো শিক্ষার্থী ১', classLabel: 'নবম শ্রেণি', avatarKind: 'male', gradient: 'navy',
        comment: 'ডেমো মন্তব্য: এখানে শিক্ষার্থীর মতামত বসবে।',
      },
      {
        name: 'ডেমো শিক্ষার্থী ২', classLabel: 'দশম শ্রেণি', avatarKind: 'female', gradient: 'teal',
        comment: 'ডেমো মন্তব্য: পড়াশোনা নিয়ে শিক্ষার্থীর কথা এখানে লিখুন।',
      },
    ];
    await client.testimonial.createMany({
      data: rows.map((r, i) => ({ ...r, active: true, sortOrder: i + 1 })),
    });
    add('testimonials', rows.length);
  }

  // ---------- Directors / teachers / staff (only if empty) ----------
  // The demo director is seeded only for a brand-new institution.
  // Once the one-time cleanup marker exists (lib/tenant.ts,
  // 2026-12-22 — the card was removed from Madrasah Ihyaus
  // Sunnah's public teachers page), re-running this seed must
  // never bring it back, even into an emptied Director table.
  if ((await client.director.count()) === 0 && !(await demoDirectorCleanupDone(client))) {
    await client.director.create({
      data: {
        name: DEMO_DIRECTOR_NAME,
        role: 'পরিচালক',
        mobile: '01700000000',
        qualifications: 'ডেমো: এখানে পরিচালকের শিক্ষাগত যোগ্যতা লিখুন (প্রতি লাইনে একটি)।',
        photo: '',
        active: true,
        sortOrder: 1,
      },
    });
    add('directors', 1);
  }

  if ((await client.teacher.count()) === 0) {
    const demoTeachers = [
      { name: 'ডেমো শিক্ষক ১', department: 'বাংলা' },
      { name: 'ডেমো শিক্ষক ২', department: 'গণিত' },
      { name: 'ডেমো শিক্ষক ৩', department: 'ইংরেজি' },
    ];
    for (const [i, t] of demoTeachers.entries()) {
      await client.teacher.create({
        data: {
          name: t.name,
          nameBn: t.name,
          mobile: `0170000000${i + 1}`,
          designation: 'সহকারী শিক্ষক',
          department: t.department,
          divisions: JSON.stringify(divisions),
          qualifications: 'ডেমো: এখানে শিক্ষকের শিক্ষাগত যোগ্যতা লিখুন।',
          monthlySalary: 0,
          active: true,
        },
      });
      add('teachers', 1);
    }
  }

  if ((await client.staff.count()) === 0) {
    await client.staff.create({
      data: {
        name: 'ডেমো কর্মচারী',
        designation: 'অফিস সহকারী',
        mobile: '01700000009',
        divisions: JSON.stringify(divisions),
        status: 'সক্রিয়',
      },
    });
    add('staff', 1);
  }

  // ---------- Expense / fee categories (only if empty) ----------
  if ((await client.expenseCategory.count()) === 0) {
    const names = ['বেতন', 'বিদ্যুৎ বিল', 'ভাড়া', 'অন্যান্য'];
    await client.expenseCategory.createMany({ data: names.map((name) => ({ name })) });
    add('expenseCategories', names.length);
  }
  if ((await client.feeCategory.count()) === 0) {
    const names = ['টিউশন ফি', 'ভর্তি ফি', 'পরীক্ষার ফি', 'অন্যান্য'];
    await client.feeCategory.createMany({ data: names.map((name) => ({ name })) });
    add('feeCategories', names.length);
  }

  // ---------- Demo routine (only if completely empty) ----------
  // RoutineCell is className-scoped (no division column yet), so the
  // demo routine uses the core division's classes when it is on.
  if ((await client.routineCell.count()) === 0) {
    const routineDiv: DivisionKey = divisions.includes('madrasa')
      ? 'madrasa'
      : divisions.includes('coaching')
        ? 'coaching'
        : divisions[0];
    const dayNames = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'];
    const periods = [
      { period: 1, start: '08:00', end: '08:45' },
      { period: 2, start: '08:45', end: '09:30' },
      { period: 3, start: '09:30', end: '10:15' },
    ];
    const rows: {
      className: string; day: string; dayIndex: number; period: number;
      start: string; end: string; subject: string; teacher: string;
    }[] = [];
    for (const cls of DEMO_CLASSES[routineDiv]) {
      const subjects = subjectsFor(routineDiv, cls.name);
      dayNames.forEach((day, dayIndex) => {
        periods.forEach((p, pi) => {
          rows.push({
            className: cls.name,
            day,
            dayIndex,
            period: p.period,
            start: p.start,
            end: p.end,
            subject: subjects[(dayIndex + pi) % subjects.length],
            teacher: `ডেমো শিক্ষক ${(pi % 3) + 1}`,
          });
        });
      });
    }
    await client.routineCell.createMany({ data: rows });
    add('routineCells', rows.length);
  }

  // ---------- Demo students (only if there are none at all) ----------
  // Two per class of every ON division, clearly ডেমো-marked, like
  // QAP's demo students. Admission date is the 1st of the current
  // month so the demo dues stay small; the admin deletes them once
  // real students are entered.
  if ((await client.student.count()) === 0) {
    let serial = 0;
    const rows = [];
    for (const div of divisions) {
      for (const cls of DEMO_CLASSES[div]) {
        for (let roll = 1; roll <= 2; roll += 1) {
          serial += 1;
          rows.push({
            name: `ডেমো শিক্ষার্থী ${bnDigits(serial)}`,
            className: cls.name,
            roll: String(roll),
            mobile: `01700000${String(serial).padStart(3, '0')}`,
            monthlyFee: cls.monthlyFee,
            admissionDate: `${today.year}-${today.month}-01`,
            status: 'সক্রিয়',
            program: DIVISION_PROGRAMS[div],
            shift: 'সকাল',
            section: 'ক',
            sessionYear: today.year,
            uniqueId: `DEMO-${String(serial).padStart(4, '0')}`,
            guardianName: 'ডেমো অভিভাবক',
          });
        }
      }
    }
    await client.student.createMany({ data: rows });
    add('students', rows.length);
  }

  return summary;
}

// Parse the owner-panel divisions JSON into a switch map.
export function parseDivisionSwitches(raw: string): Record<string, boolean> {
  try {
    const parsed = JSON.parse(raw || '{}') as Record<string, unknown>;
    const out: Record<string, boolean> = {};
    for (const k of DIVISION_KEYS) out[k] = parsed[k] === true;
    return out;
  } catch {
    return { madrasa: true };
  }
}
