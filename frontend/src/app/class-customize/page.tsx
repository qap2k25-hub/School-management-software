'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  api,
  type ApiResult,
  type ClassDetailAdmin,
  type ClassDetailInput,
  type ClassFeatureAdmin,
  type ClassSectionAdmin,
  type ClassSectionInput,
} from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { ADMIN_DIVISIONS, divisionLabel, type DivisionKey } from '@/lib/divisions';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { useBootstrap } from '@/components/BootstrapProvider';
import { toBn } from '@/lib/utils';
import '../../components/batch10.css';

// Per-class customization — every class's public detail page
// (/class/[key]), item by item, from the admin panel (the same pattern
// as /division-customize: class pills on top, the class's own fields,
// then its lists with reorder / add / delete / active). Pick a class
// above, then edit below. The DB is the only source (2026-12-13): the
// form prefills from the class's DB row only, and a section with no
// rows is hidden on the public page.
//
// Adding a class: the "+ নতুন শ্রেণি" form creates a new class (any
// lowercase key, e.g. 'four') with the default sections seeded, so its
// detail page works immediately — and the coaching page's batch cards
// render from the API, so the new class appears there automatically.
// No code change and no deploy is needed to add a class.
type SectionKind = 'accordion' | 'exclusive' | 'syllabus' | 'faq';

// Batch-10 class-detail additions (saved in the same saveClassDetail
// payload): which division the class belongs to, an intro video link,
// the class teacher + the class's teachers, and a book-cover image per
// subject (data URL, ≤1 MB — same pattern as event/video photos).
interface SubjectBook {
  subject: string;
  image: string;
}

// A class-group card, as far as this page needs it: ONLY classes put
// inside a card (any division) are shown/editable here, grouped under
// their card (mockup admin-class-customize-filtered-v1). A class in
// no card is hidden until it is added to a card.
interface GroupCardLite {
  id: number;
  name: string;
  division: string;
  classKeys: string[];
  sortOrder: number;
}
interface ClassExtra {
  division: string;
  videoUrl: string;
  classTeacherId: number | null;
  teacherIds: number[];
  subjectBooks: SubjectBook[];
}
const emptyExtra = (): ClassExtra => ({
  division: '',
  videoUrl: '',
  classTeacherId: null,
  teacherIds: [],
  subjectBooks: [],
});
const MAX_BOOK_IMAGE_BYTES = 1024 * 1024;

// Read the batch-10 fields off a class-detail row, tolerating alias
// names (teacher objects vs ids, JSON-string lists) from the backend.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extraFromRow(d: any): ClassExtra {
  const idOf = (v: unknown): number | null => {
    if (typeof v === 'number' && v > 0) return v;
    if (typeof v === 'string' && /^\d+$/.test(v)) return Number(v);
    if (v && typeof v === 'object') {
      const o = v as { id?: unknown; row?: unknown };
      return idOf(o.id ?? o.row);
    }
    return null;
  };
  const listOf = (v: unknown): unknown[] => {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string' && v.trim()) {
      try {
        const parsed = JSON.parse(v);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return v.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }
    return [];
  };
  const booksRaw = listOf(d?.subjectImages ?? d?.subjectBooks ?? d?.bookImages ?? d?.subjectBookImages);
  return {
    division: String(d?.division ?? ''),
    videoUrl: String(d?.videoUrl ?? d?.video ?? ''),
    classTeacherId: idOf(d?.classTeacherId ?? d?.classTeacher),
    teacherIds: listOf(d?.teacherIds ?? d?.teachers)
      .map(idOf)
      .filter((n): n is number => n != null),
    subjectBooks: booksRaw
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((b: any) => ({
        subject: String(b?.subject ?? b?.name ?? ''),
        image: String(b?.image ?? b?.imageUrl ?? b?.photo ?? ''),
      }))
      .filter((b: SubjectBook) => b.subject),
  };
}

const SECTION_LABELS: Record<SectionKind, { title: string; f1: string; f2: string; add: string; empty: string }> = {
  accordion: { title: 'কী কী থাকছে', f1: 'শিরোনাম', f2: 'বিবরণ', add: 'আইটেম যোগ করুন', empty: 'এই শ্রেণিতে এখনো কোনো অ্যাকর্ডিয়ন আইটেম যোগ করা হয়নি — সাইটে এই অংশটি দেখাবে না।' },
  exclusive: { title: 'কোর্স এক্সক্লুসিভ ফিচার', f1: 'শিরোনাম', f2: 'বিবরণ', add: 'ফিচার যোগ করুন', empty: 'এই শ্রেণিতে এখনো কোনো এক্সক্লুসিভ ফিচার যোগ করা হয়নি — সাইটে এই অংশটি দেখাবে না।' },
  syllabus: { title: 'কোর্স সিলেবাস', f1: 'বিষয়', f2: 'টপিক / বিবরণ', add: 'বিষয় যোগ করুন', empty: 'এই শ্রেণিতে এখনো কোনো সিলেবাসের বিষয় যোগ করা হয়নি — সাইটে এই অংশটি দেখাবে না।' },
  faq: { title: 'সচরাচর জিজ্ঞাসা', f1: 'প্রশ্ন', f2: 'উত্তর', add: 'প্রশ্ন যোগ করুন', empty: 'এই শ্রেণিতে এখনো কোনো প্রশ্নোত্তর যোগ করা হয়নি — সাইটে এই অংশটি দেখাবে না।' },
};

const sectionApi = (kind: SectionKind) => {
  switch (kind) {
    case 'accordion':
      return { list: api.listClassAccordion, create: api.createClassAccordion, update: api.updateClassAccordion, remove: api.deleteClassAccordion };
    case 'exclusive':
      return { list: api.listClassExclusive, create: api.createClassExclusive, update: api.updateClassExclusive, remove: api.deleteClassExclusive };
    case 'syllabus':
      return { list: api.listClassSyllabus, create: api.createClassSyllabus, update: api.updateClassSyllabus, remove: api.deleteClassSyllabus };
    case 'faq':
      return { list: api.listClassFaq, create: api.createClassFaq, update: api.updateClassFaq, remove: api.deleteClassFaq };
  }
};

// Blank form — prefill comes from the DB row only (load() below); a
// class with no row starts empty. A blank paymentInfo on a NEW class
// takes the template text server-side (Setting JSON, see
// backend routes/classDetails.ts).
const emptyDetail = (key: string): ClassDetailInput => ({
  key,
  name: '',
  subjects: '',
  description: '',
  bannerDescription: '',
  fee: 0,
  group: '',
  paymentInfo: '',
  teachingSystem: '',
  classroomItems: '',
  islamicIntegration: '',
  active: true,
});

const emptySections = (): Record<SectionKind, ClassSectionAdmin[]> => ({
  accordion: [],
  exclusive: [],
  syllabus: [],
  faq: [],
});

const emptyDrafts = (): Record<SectionKind, Record<number, { f1: string; f2: string }>> => ({
  accordion: {},
  exclusive: {},
  syllabus: {},
  faq: {},
});

const emptyNew = (): Record<SectionKind, { f1: string; f2: string }> => ({
  accordion: { f1: '', f2: '' },
  exclusive: { f1: '', f2: '' },
  syllabus: { f1: '', f2: '' },
  faq: { f1: '', f2: '' },
});

export default function ClassCustomizePage() {
  const { t, lang } = useLang();
  const { switches } = useDivisionSwitches();
  const { bootstrap } = useBootstrap();
  const allTeachers = bootstrap?.teachers ?? [];
  const [extra, setExtra] = useState<ClassExtra>(emptyExtra);
  const [classes, setClasses] = useState<ClassDetailAdmin[]>([]);
  const [groupCards, setGroupCards] = useState<GroupCardLite[]>([]);
  const [ready, setReady] = useState(false);
  const [classKey, setClassKey] = useState<string>('');
  const [detail, setDetail] = useState<ClassDetailInput>(() => emptyDetail(''));
  const [detailSaved, setDetailSaved] = useState(false);
  const [features, setFeatures] = useState<ClassFeatureAdmin[]>([]);
  const [featureDrafts, setFeatureDrafts] = useState<Record<number, string>>({});
  const [newFeature, setNewFeature] = useState('');
  const [sections, setSections] = useState<Record<SectionKind, ClassSectionAdmin[]>>(emptySections);
  const [sectionDrafts, setSectionDrafts] = useState<Record<SectionKind, Record<number, { f1: string; f2: string }>>>(emptyDrafts);
  const [newSection, setNewSection] = useState<Record<SectionKind, { f1: string; f2: string }>>(emptyNew);
  const [showAddClass, setShowAddClass] = useState(false);
  const [newClass, setNewClass] = useState<ClassDetailInput>({
    key: '', name: '', subjects: '', description: '', fee: 0,
    group: '', paymentInfo: '', active: true,
  });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const loadClasses = async (): Promise<ClassDetailAdmin[]> => {
    const r = await api.listClassDetails();
    if (r.ok) {
      setClasses(r.data);
      return r.data;
    }
    setErr(r.error);
    return classes;
  };

  // All divisions' class-group cards (no division filter): they decide
  // which classes this page shows at all.
  const loadCards = async (): Promise<GroupCardLite[]> => {
    const r = await api.listClassGroupCards();
    if (r.ok) {
      const list = [...r.data]
        .map((c) => ({
          id: c.id,
          name: c.name,
          division: c.division,
          classKeys: Array.isArray(c.classKeys) ? c.classKeys : [],
          sortOrder: c.sortOrder ?? 0,
        }))
        .sort((x, y) => x.division.localeCompare(y.division) || x.sortOrder - y.sortOrder || x.id - y.id);
      setGroupCards(list);
      return list;
    }
    setErr(r.error);
    return groupCards;
  };

  // Classes grouped by card, in card order. A class in several cards
  // shows once, under the first card; a class in no card (or a card
  // key with no class row) is not shown.
  const groupClasses = (cards: GroupCardLite[], all: ClassDetailAdmin[]) => {
    const byKey = new Map(all.map((c) => [c.key, c]));
    const seen = new Set<string>();
    let duplicates = 0;
    const groups = cards.map((card) => {
      const shown: ClassDetailAdmin[] = [];
      card.classKeys.forEach((key) => {
        const cls = byKey.get(key);
        if (!cls) return;
        if (seen.has(key)) {
          duplicates += 1;
          return;
        }
        seen.add(key);
        shown.push(cls);
      });
      return { card, shown };
    });
    return { groups, shownKeys: seen, duplicates };
  };

  const load = async (key: string) => {
    const [rDetail, rFeatures, rAcc, rExc, rSyl, rFaq] = await Promise.all([
      api.getClassDetail(key),
      api.listClassFeatures(key),
      api.listClassAccordion(key),
      api.listClassExclusive(key),
      api.listClassSyllabus(key),
      api.listClassFaq(key),
    ]);
    if (rDetail.ok && rDetail.data) {
      const d = rDetail.data;
      setDetail({
        key, name: d.name, subjects: d.subjects,
        description: d.description, bannerDescription: d.bannerDescription || '', fee: d.fee, group: d.group,
        paymentInfo: d.paymentInfo, active: d.active,
        teachingSystem: d.teachingSystem || '',
        classroomItems: d.classroomItems || '',
        islamicIntegration: d.islamicIntegration || '',
      });
      // Subject rows for the বিষয়সমূহ ও বইয়ের ছবি editor: the saved
      // subjectImages first (name + book image, in saved order), then
      // any subject named in the বিষয়সমূহ line that has no saved row
      // yet (legacy classes), so nothing silently disappears. The
      // containment guard stops a saved name containing ' ও ' from
      // re-appearing as split fragments of the line.
      const fromRow = extraFromRow(d);
      const rows: SubjectBook[] = [...fromRow.subjectBooks];
      String(d.subjects || '')
        .split(/[,،]|\s+ও\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((name) => {
          const known = rows.some(
            (b) => b.subject === name || b.subject.includes(name) || name.includes(b.subject),
          );
          if (!known) rows.push({ subject: name, image: '' });
        });
      setExtra({ ...fromRow, subjectBooks: rows });
      setDetailSaved(true);
    } else {
      setDetail(emptyDetail(key));
      setExtra(emptyExtra());
      setDetailSaved(false);
    }
    if (rFeatures.ok) {
      const list = [...rFeatures.data].sort((a, b) => a.sortOrder - b.sortOrder || a.row - b.row);
      setFeatures(list);
      const fd: Record<number, string> = {};
      list.forEach((x) => { fd[x.row] = x.text; });
      setFeatureDrafts(fd);
    }
    const sectionResults: [SectionKind, ApiResult<ClassSectionAdmin[]>][] = [
      ['accordion', rAcc],
      ['exclusive', rExc],
      ['syllabus', rSyl],
      ['faq', rFaq],
    ];
    const nextSections = emptySections();
    const nextDrafts = emptyDrafts();
    sectionResults.forEach(([kind, r]) => {
      if (r.ok) {
        const list = [...r.data].sort((a, b) => a.sortOrder - b.sortOrder || a.row - b.row);
        nextSections[kind] = list;
        list.forEach((x) => { nextDrafts[kind][x.row] = { f1: x.f1, f2: x.f2 }; });
      }
    });
    setSections(nextSections);
    setSectionDrafts(nextDrafts);
    if (!rDetail.ok) setErr(rDetail.error);
    else if (!rFeatures.ok) setErr(rFeatures.error);
  };

  useEffect(() => {
    (async () => {
      const [list, cards] = await Promise.all([loadClasses(), loadCards()]);
      // First class of the first card that has one — never a class
      // that is in no card.
      const { groups } = groupClasses(cards, list);
      const first = groups.find((g) => g.shown.length)?.shown[0];
      if (first) {
        setClassKey(first.key);
        await load(first.key);
      }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickClass = (key: string) => {
    setClassKey(key);
    setErr('');
    setMsg('');
    setNewFeature('');
    setNewSection(emptyNew());
    load(key);
  };

  const saveDetail = async () => {
    if (!detail.name.trim()) {
      setErr(t('শ্রেণির নাম দিন।'));
      return;
    }
    // Subject rows: an empty name is never saved — the admin either
    // writes the name or removes the row with ✕.
    if (extra.subjectBooks.some((b) => !b.subject.trim())) {
      setErr(t('বিষয়ের নাম খালি রাখা যাবে না — নাম লিখুন, অথবা ✕ চেপে বিষয়টি বাদ দিন।'));
      return;
    }
    const subjectNames = extra.subjectBooks.map((b) => b.subject.trim());
    if (new Set(subjectNames).size !== subjectNames.length) {
      setErr(t('একই বিষয়ের নাম দুইবার আছে — একটি বাদ দিন বা নাম বদলে দিন।'));
      return;
    }
    const classTeacher = allTeachers.find((x) => x.row === extra.classTeacherId);
    const subjectBooks = extra.subjectBooks.map((b) => ({ subject: b.subject.trim(), image: b.image }));
    const r = await api.saveClassDetail({
      ...detail,
      name: detail.name.trim(),
      // The বিষয়সমূহ line follows the subject rows, so a renamed /
      // added / removed subject stays that way after a reload.
      subjects: subjectNames.join(', '),
      description: detail.description.trim(),
      bannerDescription: (detail.bannerDescription || '').trim(),
      group: detail.group.trim(),
      paymentInfo: detail.paymentInfo.trim(),
      teachingSystem: (detail.teachingSystem || '').trim(),
      classroomItems: (detail.classroomItems || '').trim(),
      islamicIntegration: (detail.islamicIntegration || '').trim(),
      fee: Number(detail.fee) || 0,
      // Batch-10 fields ride the same class-detail update payload.
      // Aliases included so the backend naming can settle either way.
      division: extra.division,
      videoUrl: extra.videoUrl.trim(),
      classTeacherId: extra.classTeacherId,
      classTeacher: classTeacher ? classTeacher.nameBn || classTeacher.name : '',
      teacherIds: extra.teacherIds,
      teachers: extra.teacherIds,
      subjectImages: subjectBooks,
      subjectBooks,
      bookImages: subjectBooks,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('শ্রেণির তথ্য সংরক্ষিত হয়েছে।'));
    setDetailSaved(true);
    loadClasses();
    load(classKey);
  };

  const deleteClass = async () => {
    if (!detailSaved) return;
    if (!confirm(t('এই শ্রেণিটি মুছবেন? এর সব তথ্য ও তালিকা মুছে যাবে।'))) return;
    const row = classes.find((c) => c.key === classKey)?.row;
    if (!row) return;
    const r = await api.deleteClassDetail(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('শ্রেণি মুছা হয়েছে।'));
    const [list, cards] = await Promise.all([loadClasses(), loadCards()]);
    const { groups } = groupClasses(cards, list);
    const next = groups.find((g) => g.shown.length)?.shown[0];
    if (next) pickClass(next.key);
    else setClassKey('');
  };

  const addClass = async () => {
    const key = newClass.key.trim().toLowerCase();
    if (!/^[a-z][a-z0-9-]{0,29}$/.test(key)) {
      setErr(t('শ্রেণির কী ইংরেজি ছোট হাতের অক্ষরে দিন (যেমন: four)।'));
      return;
    }
    if (!newClass.name.trim()) {
      setErr(t('শ্রেণির নাম দিন।'));
      return;
    }
    const r = await api.createClassDetail({
      ...newClass,
      key,
      name: newClass.name.trim(),
      subjects: newClass.subjects.trim(),
      description: newClass.description.trim(),
      group: newClass.group.trim(),
      paymentInfo: newClass.paymentInfo.trim(),
      fee: Number(newClass.fee) || 0,
    });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    // A brand-new class is in no card yet, so it does not appear here
    // until it is added to a class-group card.
    setMsg(t('নতুন শ্রেণি যোগ হয়েছে — ক্লাস গ্রুপ কার্ডে যোগ করলেই এখানে দেখাবে।'));
    setShowAddClass(false);
    setNewClass({
      key: '', name: '', subjects: '', description: '', fee: 0,
      group: '', paymentInfo: '', active: true,
    });
    await Promise.all([loadClasses(), loadCards()]);
  };

  // Generic reorder: swap sortOrder with the neighbour above/below.
  const moveFeature = async (index: number, dir: -1 | 1) => {
    const a = features[index];
    const b = features[index + dir];
    if (!a || !b) return;
    const r1 = await api.updateClassFeature(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await api.updateClassFeature(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load(classKey);
  };

  const delFeature = async (row: number) => {
    if (!confirm(t('এই বৈশিষ্ট্যটি মুছবেন?'))) return;
    const r = await api.deleteClassFeature(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('মুছা হয়েছে।'));
    load(classKey);
  };

  const toggleFeature = async (item: ClassFeatureAdmin) => {
    const r = await api.updateClassFeature(item.row, { active: !item.active });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load(classKey);
  };

  const saveFeature = async (row: number) => {
    const cur = features.find((x) => x.row === row);
    const text = (featureDrafts[row] || '').trim();
    if (!cur || text === cur.text) return;
    if (!text) {
      setErr(t('বৈশিষ্ট্যের লেখা দিন।'));
      setFeatureDrafts((d) => ({ ...d, [row]: cur.text }));
      return;
    }
    const r = await api.updateClassFeature(row, { text });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('আপডেট হয়েছে।'));
    load(classKey);
  };

  const addFeature = async () => {
    const text = newFeature.trim();
    if (!text) {
      setErr(t('বৈশিষ্ট্যের লেখা দিন।'));
      return;
    }
    const r = await api.createClassFeature({ classKey, text, active: true });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('যোগ হয়েছে।'));
    setNewFeature('');
    load(classKey);
  };

  // ---- Generic section-list handlers (accordion / exclusive / syllabus / faq) ----
  const moveSection = async (kind: SectionKind, index: number, dir: -1 | 1) => {
    const list = sections[kind];
    const a = list[index];
    const b = list[index + dir];
    if (!a || !b) return;
    const apis = sectionApi(kind);
    const r1 = await apis.update(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await apis.update(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load(classKey);
  };

  const delSection = async (kind: SectionKind, row: number) => {
    if (!confirm(t('এই আইটেমটি মুছবেন?'))) return;
    const r = await sectionApi(kind).remove(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('মুছা হয়েছে।'));
    load(classKey);
  };

  const toggleSection = async (kind: SectionKind, item: ClassSectionAdmin) => {
    const r = await sectionApi(kind).update(item.row, { active: !item.active });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load(classKey);
  };

  const saveSection = async (kind: SectionKind, row: number) => {
    const cur = sections[kind].find((x) => x.row === row);
    const draft = sectionDrafts[kind][row] || { f1: '', f2: '' };
    const f1 = draft.f1.trim();
    const f2 = draft.f2.trim();
    if (!cur || (f1 === cur.f1 && f2 === cur.f2)) return;
    if (!f1) {
      setErr(t('শিরোনামের লেখা দিন।'));
      setSectionDrafts((d) => ({ ...d, [kind]: { ...d[kind], [row]: { f1: cur.f1, f2: cur.f2 } } }));
      return;
    }
    const r = await sectionApi(kind).update(row, { f1, f2 });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('আপডেট হয়েছে।'));
    load(classKey);
  };

  const addSection = async (kind: SectionKind) => {
    const draft = newSection[kind];
    const f1 = draft.f1.trim();
    const f2 = draft.f2.trim();
    if (!f1) {
      setErr(t('শিরোনামের লেখা দিন।'));
      return;
    }
    const body: ClassSectionInput = { classKey, f1, f2, active: true };
    const r = await sectionApi(kind).create(body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('যোগ হয়েছে।'));
    setNewSection((n) => ({ ...n, [kind]: { f1: '', f2: '' } }));
    load(classKey);
  };

  // Subject rows (বিষয়সমূহ ও বইয়ের ছবি): name is editable, ✕ removes
  // the row, ＋ adds one; each row keeps its own book-cover image.
  // Rows save as the subjectImages array in saveDetail.
  const setSubjectName = (index: number, subject: string) =>
    setExtra((v) => ({
      ...v,
      subjectBooks: v.subjectBooks.map((b, i) => (i === index ? { ...b, subject } : b)),
    }));

  const setSubjectImage = (index: number, image: string) =>
    setExtra((v) => ({
      ...v,
      subjectBooks: v.subjectBooks.map((b, i) => (i === index ? { ...b, image } : b)),
    }));

  const removeSubject = (index: number) =>
    setExtra((v) => ({ ...v, subjectBooks: v.subjectBooks.filter((_, i) => i !== index) }));

  const addSubjectRow = () => {
    const index = extra.subjectBooks.length;
    setExtra((v) => ({ ...v, subjectBooks: [...v.subjectBooks, { subject: '', image: '' }] }));
    window.setTimeout(() => {
      document.getElementById(`cc-subject-name-${index}`)?.focus();
    }, 50);
  };

  const uploadBookImage = (index: number, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErr(t('শুধু ছবি আপলোড করা যাবে।'));
      return;
    }
    if (file.size > MAX_BOOK_IMAGE_BYTES) {
      setErr(t('ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSubjectImage(index, String(reader.result || ''));
      setErr('');
      setMsg(t('বইয়ের ছবি বসানো হয়েছে — নিচের “তথ্য সংরক্ষণ করুন” চাপলে সেভ হবে।'));
    };
    reader.onerror = () => setErr(t('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  };

  const toggleTeacher = (row: number) =>
    setExtra((v) => ({
      ...v,
      teacherIds: v.teacherIds.includes(row)
        ? v.teacherIds.filter((n) => n !== row)
        : [...v.teacherIds, row],
    }));

  const fieldStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10, resize: 'vertical' };

  // Only classes inside a class-group card are shown, grouped by card.
  const { groups, shownKeys, duplicates } = groupClasses(groupCards, classes);
  const visibleGroups = groups.filter((g) => g.shown.length > 0);
  const hiddenClasses = classes.filter((c) => !shownKeys.has(c.key));
  const hasShownClass = visibleGroups.length > 0 && shownKeys.has(classKey);
  const classLabel = classes.find((c) => c.key === classKey)?.name || detail.name || classKey;
  const bn = (n: number) => toBn(n, lang === 'en' ? 'en' : 'bn');

  const renderSectionEditor = (kind: SectionKind) => {
    const labels = SECTION_LABELS[kind];
    const list = sections[kind];
    return (
      <div key={kind}>
        <h2 style={{ fontSize: 16, margin: '22px 0 10px' }}>{t(labels.title)}</h2>
        {list.length === 0 ? (
          <EmptyState kind="generic">{t(labels.empty)}</EmptyState>
        ) : (
          <div className="notice-list">
            {list.map((x, i) => (
              <article className="notice-card" key={x.row}>
                <label>{t(labels.f1)}</label>
                <input
                  value={sectionDrafts[kind][x.row]?.f1 ?? x.f1}
                  onChange={(e) => setSectionDrafts((d) => ({ ...d, [kind]: { ...d[kind], [x.row]: { f1: e.target.value, f2: d[kind][x.row]?.f2 ?? x.f2 } } }))}
                  onBlur={() => saveSection(kind, x.row)}
                  style={fieldStyle}
                />
                <div style={{ height: 10 }} />
                <label>{t(labels.f2)}</label>
                <textarea
                  value={sectionDrafts[kind][x.row]?.f2 ?? x.f2}
                  onChange={(e) => setSectionDrafts((d) => ({ ...d, [kind]: { ...d[kind], [x.row]: { f1: d[kind][x.row]?.f1 ?? x.f1, f2: e.target.value } } }))}
                  onBlur={() => saveSection(kind, x.row)}
                  rows={2}
                  style={fieldStyle}
                />
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
                    <input type="checkbox" style={{ width: 'auto' }} checked={x.active} onChange={() => toggleSection(kind, x)} />
                    {t('সক্রিয়')}
                  </label>
                  <span style={{ flex: 1 }} />
                  <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => moveSection(kind, i, -1)}>
                    ↑ {t('উপরে তুলুন')}
                  </button>
                  <button type="button" className="btn small secondary" disabled={i === list.length - 1} onClick={() => moveSection(kind, i, 1)}>
                    ↓ {t('নিচে নামান')}
                  </button>
                  <button type="button" className="btn small danger" onClick={() => delSection(kind, x.row)}>{t('মুছুন')}</button>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="card" style={{ marginTop: 16 }}>
          <label>{t(labels.f1)}</label>
          <input
            value={newSection[kind].f1}
            onChange={(e) => setNewSection((n) => ({ ...n, [kind]: { ...n[kind], f1: e.target.value } }))}
            style={fieldStyle}
          />
          <div style={{ height: 10 }} />
          <label>{t(labels.f2)}</label>
          <textarea
            value={newSection[kind].f2}
            onChange={(e) => setNewSection((n) => ({ ...n, [kind]: { ...n[kind], f2: e.target.value } }))}
            rows={2}
            style={fieldStyle}
          />
          <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>{t('একই কার্ডের নাম দিলে সেই শ্রেণিগুলো এক কার্ডে আসবে। এক কার্ডে সর্বোচ্চ ৪টি শ্রেণি। ফাঁকা রাখলে নিজে থেকে কার্ডে ভাগ হবে।')}</p>
          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn" onClick={() => addSection(kind)}>{t(labels.add)}</button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ক্লাস কাস্টমাইজ')}</h1>
      <p className="muted">
        {t('যে শ্রেণিতে ঢুকবেন, সেই শ্রেণির পেজের সবকিছু এখান থেকে বদলানো যায় — নাম, বিষয়, বিবরণ, মাসিক বেতন, ব্যাচ, পেমেন্টের তথ্য আর নিচের তালিকাগুলো। কোনো অংশে কিছু না থাকলে সাইটে সেই অংশটি দেখাবে না। নতুন শ্রেণি (যেমন চতুর্থ শ্রেণি) এখান থেকেই যোগ করা যায় — কোডিং বা ডিপ্লয় লাগে না।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      {/* Yellow notice: only card classes are shown here. */}
      <div
        style={{
          display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap',
          background: '#fff8e1', border: '1.5px solid #f0d48a', borderRadius: 16,
          padding: '14px 18px', fontSize: 15.5, lineHeight: 1.65, marginBottom: 16,
        }}
      >
        <span
          aria-hidden
          style={{
            flex: '0 0 auto', width: 28, height: 28, borderRadius: '50%',
            background: '#f5b301', color: '#231a00', display: 'grid', placeItems: 'center',
            fontSize: 16, lineHeight: 1,
          }}
        >
          i
        </span>
        <span style={{ flex: '1 1 240px', minWidth: 0 }}>
          <strong>{t('শুধু কার্ডে যোগ করা শ্রেণি দেখানো হচ্ছে')}</strong>
          {' — '}
          {t('ক্লাস গ্রুপ কার্ডে যে শ্রেণিগুলো যোগ করেছেন, শুধু সেগুলোই এখানে এসেছে — বাকি শ্রেণি এখানে দেখাবে না।')}
        </span>
        <Link href="/class-group-cards" style={{ color: '#0a7a43', fontWeight: 600, whiteSpace: 'nowrap', lineHeight: 1.65 }}>
          {t('ক্লাস গ্রুপ কার্ডে যান')} ›
        </Link>
      </div>

      {!ready ? (
        <div className="card" style={{ marginBottom: 16 }}>{t('লোড হচ্ছে…')}</div>
      ) : groupCards.length === 0 ? (
        <div className="card" style={{ marginBottom: 16, textAlign: 'center', padding: '28px 18px' }}>
          <h2 style={{ fontSize: 17, margin: '0 0 8px', lineHeight: 1.6 }}>
            {t('এখনো কোনো ক্লাস গ্রুপ কার্ড তৈরি করা হয়নি')}
          </h2>
          <p className="muted" style={{ margin: '0 auto 16px', maxWidth: 560, lineHeight: 1.65 }}>
            {t('আগে ক্লাস গ্রুপ কার্ড তৈরি করে তাতে শ্রেণি যোগ করুন — তারপর সেই শ্রেণিগুলো এখানে সম্পাদনা করা যাবে।')}
          </p>
          <Link href="/class-group-cards" className="btn" style={{ display: 'inline-block', textDecoration: 'none', lineHeight: 1.65 }}>
            ＋ {t('ক্লাস গ্রুপ কার্ড তৈরি করুন')}
          </Link>
        </div>
      ) : visibleGroups.length === 0 ? (
        <div className="card" style={{ marginBottom: 16, textAlign: 'center', padding: '28px 18px' }}>
          <h2 style={{ fontSize: 17, margin: '0 0 8px', lineHeight: 1.6 }}>
            {t('কার্ডে যোগ করা কোনো শ্রেণি পাওয়া যায়নি')}
          </h2>
          <p className="muted" style={{ margin: '0 auto 16px', maxWidth: 560, lineHeight: 1.65 }}>
            {t('ক্লাস গ্রুপ কার্ডে শ্রেণি যোগ করুন — যোগ করলেই সেই শ্রেণিগুলো এখানে সম্পাদনা করা যাবে।')}
          </p>
          <Link href="/class-group-cards" className="btn" style={{ display: 'inline-block', textDecoration: 'none', lineHeight: 1.65 }}>
            {t('ক্লাস গ্রুপ কার্ডে যান')} ›
          </Link>
        </div>
      ) : (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: 16, margin: '0 0 4px', lineHeight: 1.6 }}>{t('কোন শ্রেণি সম্পাদনা করবেন?')}</h2>
          <p className="muted" style={{ margin: '0 0 14px', lineHeight: 1.65 }}>
            {t('কার্ড অনুযায়ী সাজানো — কার্ডের নামের নিচে সেই কার্ডের শ্রেণিগুলো।')}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 14 }}>
            {visibleGroups.map(({ card, shown }) => (
              <div
                key={card.id}
                style={{ border: '2px solid #e2eae2', borderRadius: 16, padding: '14px 16px', background: '#fbfdfb', minWidth: 0 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap', marginBottom: 10, lineHeight: 1.6 }}>
                  <strong style={{ fontSize: 16, overflowWrap: 'anywhere' }}>{card.name}</strong>
                  <span className="muted" style={{ fontSize: 13 }}>
                    ({t('কার্ড')} · {t(divisionLabel(card.division as DivisionKey, switches.coreDivision))})
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {shown.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      className={c.key === classKey ? 'btn small' : 'btn small secondary'}
                      style={{ lineHeight: 1.6, maxWidth: '100%', overflowWrap: 'anywhere' }}
                      onClick={() => pickClass(c.key)}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {duplicates > 0 && (
            <p className="muted" style={{ margin: '12px 0 0', lineHeight: 1.65 }}>
              {t('একই শ্রেণি একাধিক কার্ডে থাকলে প্রথম কার্ডের নিচে একবারই দেখানো হচ্ছে।')}
            </p>
          )}
          {hiddenClasses.length > 0 && (
            <div
              style={{
                marginTop: 14, background: '#f4f6f4', border: '1.5px dashed #c4d2c6',
                borderRadius: 14, padding: '12px 16px', fontSize: 14.5, lineHeight: 1.65,
                display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center',
              }}
            >
              <span style={{ flex: '1 1 240px', minWidth: 0, overflowWrap: 'anywhere' }}>
                🔒 <strong>{hiddenClasses.map((c) => c.name).join(', ')}</strong>
                {' '}
                {t('এখনো কোনো কার্ডে যোগ করা হয়নি, তাই এখানে দেখাচ্ছে না। কার্ডে যোগ করলেই অটো এখানে চলে আসবে।')}
              </span>
              <Link href="/class-group-cards" style={{ color: '#0a7a43', fontWeight: 600, whiteSpace: 'nowrap' }}>
                {t('ক্লাস গ্রুপ কার্ডে যান')} ›
              </Link>
            </div>
          )}
        </div>
      )}

      <div style={{ marginBottom: 16 }}>
        <button
          type="button"
          className="btn small secondary"
          onClick={() => setShowAddClass(!showAddClass)}
        >
          + {t('নতুন শ্রেণি')}
        </button>
      </div>

      {showAddClass && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>{t('নতুন শ্রেণি যোগ করুন')}</h2>
          <label>{t('শ্রেণির কী (ইংরেজি ছোট হাতের অক্ষরে, যেমন: four)')}</label>
          <input
            value={newClass.key}
            onChange={(e) => setNewClass((v) => ({ ...v, key: e.target.value }))}
            placeholder="four"
            style={fieldStyle}
          />
          <div style={{ height: 10 }} />
          <label>{t('শ্রেণির নাম')}</label>
          <input
            value={newClass.name}
            onChange={(e) => setNewClass((v) => ({ ...v, name: e.target.value }))}
            placeholder={t('চতুর্থ শ্রেণি')}
            style={fieldStyle}
          />
          <div style={{ height: 10 }} />
          <label>{t('বিষয়সমূহ')}</label>
          <input
            value={newClass.subjects}
            onChange={(e) => setNewClass((v) => ({ ...v, subjects: e.target.value }))}
            placeholder={t('বাংলা, ইংরেজি, গণিত ও বিজ্ঞান')}
            style={fieldStyle}
          />
          <div style={{ height: 10 }} />
          <label>{t('বিবরণ')}</label>
          <textarea
            value={newClass.description}
            onChange={(e) => setNewClass((v) => ({ ...v, description: e.target.value }))}
            rows={2}
            style={fieldStyle}
          />
          <div style={{ height: 10 }} />
          <label>{t('মাসিক বেতন (টাকা)')}</label>
          <input
            type="number"
            min={0}
            value={newClass.fee}
            onChange={(e) => setNewClass((v) => ({ ...v, fee: Number(e.target.value) || 0 }))}
            style={fieldStyle}
          />
          <div style={{ height: 10 }} />
          <label>{t('গ্রুপ / কার্ডের নাম (বিভাগ পেজে কোন কার্ডে দেখাবে — যেমন: ক্লাস প্লে–২)')}</label>
          <input
            value={newClass.group}
            onChange={(e) => setNewClass((v) => ({ ...v, group: e.target.value }))}
            placeholder={t('কার্ডের নাম লিখুন')}
            style={fieldStyle}
          />
          <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>{t('একই কার্ডের নাম দিলে সেই শ্রেণিগুলো এক কার্ডে আসবে। এক কার্ডে সর্বোচ্চ ৪টি শ্রেণি। ফাঁকা রাখলে নিজে থেকে কার্ডে ভাগ হবে।')}</p>
          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn" onClick={addClass}>{t('শ্রেণি যোগ করুন')}</button>
          </div>
        </div>
      )}

      {ready && hasShownClass && (
        <>
      <h2 style={{ fontSize: 16, margin: '0 0 10px', lineHeight: 1.6 }}>{classLabel}</h2>

      {/* ---- শ্রেণির তথ্য ---- */}
      <h2 style={{ fontSize: 16, margin: '18px 0 10px' }}>{t('শ্রেণির তথ্য')}</h2>
      <div className="card">
        <label>{t('শ্রেণির নাম')}</label>
        <input value={detail.name} onChange={(e) => setDetail((v) => ({ ...v, name: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('বিবরণ (ব্যানারের নিচের লেখা)')}</label>
        <textarea value={detail.description} onChange={(e) => setDetail((v) => ({ ...v, description: e.target.value }))} rows={3} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('ব্যানারের লেখা (নতুন টেমপ্লেট — শ্রেণির নামের নিচে এক লাইন)')}</label>
        <textarea value={detail.bannerDescription || ''} onChange={(e) => setDetail((v) => ({ ...v, bannerDescription: e.target.value }))} rows={2} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('মাসিক বেতন (টাকা)')}</label>
        <input
          type="number"
          min={0}
          value={detail.fee}
          onChange={(e) => setDetail((v) => ({ ...v, fee: Number(e.target.value) || 0 }))}
          style={fieldStyle}
        />
        <div style={{ height: 10 }} />
        <label>{t('গ্রুপ / কার্ডের নাম (বিভাগ পেজে কোন কার্ডে দেখাবে — যেমন: ক্লাস প্লে–২)')}</label>
        <input value={detail.group} onChange={(e) => setDetail((v) => ({ ...v, group: e.target.value }))} placeholder={t('কার্ডের নাম লিখুন')} style={fieldStyle} />
        <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>{t('একই কার্ডের নাম দিলে সেই শ্রেণিগুলো এক কার্ডে আসবে। এক কার্ডে সর্বোচ্চ ৪টি শ্রেণি। ফাঁকা রাখলে নিজে থেকে কার্ডে ভাগ হবে।')}</p>
        <div style={{ height: 10 }} />
        <label>{t('যেভাবে পেমেন্ট করবেন (পেজের নিচের লেখা)')}</label>
        <textarea value={detail.paymentInfo} onChange={(e) => setDetail((v) => ({ ...v, paymentInfo: e.target.value }))} rows={2} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('পাঠদানের সিস্টেম (নতুন টেমপ্লেট — প্রতি লাইনে একটি করে বিষয়)')}</label>
        <textarea value={detail.teachingSystem || ''} onChange={(e) => setDetail((v) => ({ ...v, teachingSystem: e.target.value }))} rows={4} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('শ্রেণিকক্ষে যা যা থাকছে (নতুন টেমপ্লেট — প্রতি লাইনে একটি করে বিষয়)')}</label>
        <textarea value={detail.classroomItems || ''} onChange={(e) => setDetail((v) => ({ ...v, classroomItems: e.target.value }))} rows={4} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('আধুনিক শিক্ষার পাশাপাশি ইসলামি শিক্ষার সমন্বয় (নতুন টেমপ্লেট — প্রতি লাইনে একটি করে বিষয়)')}</label>
        <textarea value={detail.islamicIntegration || ''} onChange={(e) => setDetail((v) => ({ ...v, islamicIntegration: e.target.value }))} rows={4} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <div className="adm-cc-grid">
          <div className="adm-cc-field">
            <label>{t('বিভাগ (এই শ্রেণি কোন বিভাগের)')}</label>
            <select
              value={extra.division}
              onChange={(e) => setExtra((v) => ({ ...v, division: e.target.value }))}
              style={fieldStyle}
            >
              <option value="">{t('নির্ধারিত নয়')}</option>
              {ADMIN_DIVISIONS.filter((d) => switches[d.key] || d.key === extra.division).map((d) => (
                <option key={d.key} value={d.key}>
                  {t(divisionLabel(d.key as DivisionKey, switches.coreDivision))}
                </option>
              ))}
            </select>
          </div>
          <div className="adm-cc-field">
            <label>{t('ক্লাস টিচার (শ্রেণি শিক্ষক)')}</label>
            <select
              value={extra.classTeacherId ?? ''}
              onChange={(e) => setExtra((v) => ({ ...v, classTeacherId: e.target.value ? Number(e.target.value) : null }))}
              style={fieldStyle}
            >
              <option value="">{t('নির্ধারিত নয়')}</option>
              {allTeachers.map((x) => (
                <option key={x.row} value={x.row}>
                  {x.nameBn || x.name}{x.designation ? ` — ${x.designation}` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ height: 10 }} />
        <label>{t('ভিডিও লিংক (YouTube / Facebook — শ্রেণির পেজে দেখাবে, খালি রাখলে দেখাবে না)')}</label>
        <input
          type="url"
          value={extra.videoUrl}
          onChange={(e) => setExtra((v) => ({ ...v, videoUrl: e.target.value }))}
          placeholder="https://www.youtube.com/watch?v=…"
          style={fieldStyle}
        />
        <div style={{ height: 10 }} />
        <label>{t('এই শ্রেণির শিক্ষকগণ (ট্যাপ করে বেছে নিন)')}</label>
        {allTeachers.length === 0 ? (
          <p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>{t('কোনো শিক্ষক পাওয়া যায়নি — আগে শিক্ষক যোগ করুন।')}</p>
        ) : (
          <div className="adm-cc-teachers">
            {allTeachers.map((x) => {
              const on = extra.teacherIds.includes(x.row);
              return (
                <label key={x.row} className={`adm-cc-teacher${on ? ' on' : ''}`}>
                  <input type="checkbox" checked={on} onChange={() => toggleTeacher(x.row)} />
                  {x.nameBn || x.name}
                </label>
              );
            })}
          </div>
        )}
        <div style={{ height: 10 }} />
        {/* Subjects: editable name + book image per subject, add/remove.
            Grid: phone 2, tablet 3, desktop 4 columns (styled-jsx —
            globals.css/batch10.css are not edited here). */}
        <style jsx>{`
          .cc-subjects { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 6px; }
          @media (min-width: 640px) { .cc-subjects { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
          @media (min-width: 1024px) { .cc-subjects { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; } }
          .cc-subject { position: relative; border: 1.5px solid #dfe7df; border-radius: 18px; padding: 16px 12px 14px; background: #fbfdfb; min-width: 0; box-sizing: border-box; text-align: center; }
          .cc-subject-num { position: absolute; top: 10px; left: 12px; width: 26px; height: 26px; border-radius: 50%; background: #e7f0e8; color: #0a5c33; display: grid; place-items: center; font-size: 14px; line-height: 1; }
          .cc-subject-del { position: absolute; top: 8px; right: 10px; width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid #f0c9c9; background: #fdf1f1; color: #b3261e; font-size: 15px; line-height: 1; cursor: pointer; font-family: inherit; padding: 0; }
          .cc-subject-label { display: block; font-size: 13.5px; color: #5b6b60; margin: 16px 0 5px; line-height: 1.6; padding: 0 22px; }
          .cc-subject-input { width: 100%; box-sizing: border-box; font-family: inherit; font-size: 16.5px; text-align: center; color: inherit; border: 1.5px solid #d5e0d7; border-radius: 10px; padding: 7px 6px; background: #fff; line-height: 1.65; min-width: 0; }
          .cc-subject-input:focus { outline: 2px solid #0a7a43; outline-offset: 1px; border-color: #0a7a43; }
          .cc-subject-cover { margin-top: 12px; border: 2px dashed #c9d8cc; border-radius: 12px; min-height: 104px; display: grid; place-items: center; color: #8a9a8e; font-size: 15px; line-height: 1.6; background: #fff; text-align: center; padding: 10px; box-sizing: border-box; overflow-wrap: anywhere; }
          .cc-subject-img { margin-top: 12px; width: 100%; max-width: 140px; aspect-ratio: 3 / 4; object-fit: cover; border-radius: 12px; border: 1px solid #dfe7df; display: block; margin-left: auto; margin-right: auto; background: #eef2ee; }
          .cc-subject-upload { margin-top: 11px; display: block; width: 100%; box-sizing: border-box; cursor: pointer; border-radius: 999px; padding: 9px 8px; font-size: 15px; line-height: 1.6; background: #e3edf7; color: #17456e; text-align: center; overflow-wrap: anywhere; }
          .cc-subject-upload input { display: none; }
          .cc-addtile { border: 2px dashed #b9d2bf; border-radius: 18px; background: #f2f8f3; display: grid; place-items: center; text-align: center; padding: 22px 12px; cursor: pointer; min-height: 100%; min-width: 0; box-sizing: border-box; font-family: inherit; width: 100%; }
          .cc-addtile-plus { width: 54px; height: 54px; border-radius: 50%; background: #0a7a43; color: #fff; font-size: 30px; line-height: 1; display: grid; place-items: center; margin: 0 auto 10px; }
          .cc-addtile-title { font-size: 17px; line-height: 1.6; color: #0a5c33; overflow-wrap: anywhere; }
          .cc-addtile-sub { font-size: 14px; line-height: 1.6; color: #5b6b60; margin-top: 2px; overflow-wrap: anywhere; }
        `}</style>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>
          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <h3 style={{ fontSize: 16, margin: 0, lineHeight: 1.6, color: 'inherit' }}>{t('বিষয়সমূহ ও বইয়ের ছবি')}</h3>
            <p className="muted" style={{ margin: '2px 0 0', lineHeight: 1.65 }}>
              {t('বিষয়ের নামের ঘরে ট্যাপ করে নাম বদলানো যাবে। ✕ চাপলে বিষয় বাদ যাবে, শেষের কার্ড থেকে নতুন বিষয় যোগ করা যাবে।')}
            </p>
          </div>
          <button type="button" className="btn small" style={{ lineHeight: 1.6 }} onClick={addSubjectRow}>
            ＋ {t('নতুন বিষয় যোগ করুন')}
          </button>
        </div>
        {extra.subjectBooks.length === 0 && (
          <p className="muted" style={{ fontSize: 13.5, margin: '10px 0 0', lineHeight: 1.65 }}>
            {t('এখনো কোনো বিষয় যোগ করা হয়নি।')}
          </p>
        )}
        <div className="cc-subjects">
          {extra.subjectBooks.map((row, index) => (
            <div className="cc-subject" key={index}>
              <span className="cc-subject-num">{bn(index + 1)}</span>
              <button
                type="button"
                className="cc-subject-del"
                title={t('এই বিষয় বাদ দিন')}
                aria-label={t('এই বিষয় বাদ দিন')}
                onClick={() => removeSubject(index)}
              >
                ✕
              </button>
              <label className="cc-subject-label" htmlFor={`cc-subject-name-${index}`}>
                {t('বিষয়ের নাম')} ✎
              </label>
              <input
                id={`cc-subject-name-${index}`}
                className="cc-subject-input"
                type="text"
                value={row.subject}
                placeholder={t('বিষয়ের নাম লিখুন')}
                onChange={(e) => setSubjectName(index, e.target.value)}
              />
              {row.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="cc-subject-img" src={row.image} alt={row.subject} />
              ) : (
                <div className="cc-subject-cover">{t('বইয়ের ছবি নেই')}</div>
              )}
              <label className="cc-subject-upload">
                {row.image ? t('ছবি বদলান') : t('ছবি আপলোড করুন')}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    uploadBookImage(index, e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {row.image && (
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn small danger" style={{ lineHeight: 1.6 }} onClick={() => setSubjectImage(index, '')}>
                    {t('ছবি সরান')}
                  </button>
                </div>
              )}
            </div>
          ))}
          <button type="button" className="cc-addtile" onClick={addSubjectRow}>
            <span>
              <span className="cc-addtile-plus">＋</span>
              <span className="cc-addtile-title" style={{ display: 'block' }}>{t('নতুন বিষয় যোগ করুন')}</span>
              <span className="cc-addtile-sub" style={{ display: 'block' }}>
                {t('নাম লিখে বইয়ের ছবি দিলেই শ্রেণির পেজে দেখাবে')}
              </span>
            </span>
          </button>
        </div>
        <p className="adm-cc-hint">{t('ছবি সর্বোচ্চ ১ MB। ছবি বসানোর পর নিচের “তথ্য সংরক্ষণ করুন” চাপলেই সেভ হবে।')}</p>
        <div style={{ height: 10 }} />
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={detail.active} onChange={(e) => setDetail((v) => ({ ...v, active: e.target.checked }))} />
          {t('সক্রিয় (পেজে দেখাবে)')}
        </label>
        <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={saveDetail}>{t('তথ্য সংরক্ষণ করুন')}</button>
          {detailSaved && (
            <button type="button" className="btn danger" onClick={deleteClass}>{t('শ্রেণি মুছুন')}</button>
          )}
          {!detailSaved ? <span className="muted" style={{ marginLeft: 10, fontSize: 13 }}>{t('এখনো সংরক্ষিত হয়নি — সংরক্ষণ না করা পর্যন্ত সাইটে এই শ্রেণির পেজ দেখাবে না।')}</span> : null}
        </div>
      </div>

      {/* ---- এই ক্লাসে যা থাকছে ---- */}
      <h2 style={{ fontSize: 16, margin: '22px 0 10px' }}>{t('এই ক্লাসে যা থাকছে')}</h2>
      {features.length === 0 ? (
        <EmptyState kind="generic">{t('এই শ্রেণিতে এখনো কোনো বৈশিষ্ট্য যোগ করা হয়নি — সাইটে এই অংশটি দেখাবে না।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {features.map((x, i) => (
            <article className="notice-card" key={x.row}>
              <textarea
                value={featureDrafts[x.row] ?? x.text}
                onChange={(e) => setFeatureDrafts((d) => ({ ...d, [x.row]: e.target.value }))}
                onBlur={() => saveFeature(x.row)}
                rows={2}
                style={fieldStyle}
              />
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={x.active} onChange={() => toggleFeature(x)} />
                  {t('সক্রিয়')}
                </label>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => moveFeature(i, -1)}>
                  ↑ {t('উপরে তুলুন')}
                </button>
                <button type="button" className="btn small secondary" disabled={i === features.length - 1} onClick={() => moveFeature(i, 1)}>
                  ↓ {t('নিচে নামান')}
                </button>
                <button type="button" className="btn small danger" onClick={() => delFeature(x.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="card" style={{ marginTop: 16 }}>
        <label>{t('নতুন বৈশিষ্ট্য')}</label>
        <textarea value={newFeature} onChange={(e) => setNewFeature(e.target.value)} rows={2} style={fieldStyle} />
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={addFeature}>{t('বৈশিষ্ট্য যোগ করুন')}</button>
        </div>
      </div>

      {renderSectionEditor('accordion')}
      {renderSectionEditor('exclusive')}
      {renderSectionEditor('syllabus')}
      {renderSectionEditor('faq')}
        </>
      )}
    </div>
  );
}
