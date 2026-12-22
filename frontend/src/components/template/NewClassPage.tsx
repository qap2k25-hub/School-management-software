'use client';

// New template (green-gold) class page — full redesign per approved
// mockup class-page-10ms-style-v16.html (2026-12-22): narrow
// green-black top card (badge, class name + gold sub-line,
// description with আরো দেখুন, meta chips) beside a sticky fee/admit
// card on desktop (video thumb, মাসিক বেতন, ভর্তি হোন, কল করুন,
// এই শ্রেণিতে যা থাকছে checklist), then tabs, the narrow maroon
// admission-PDF card (class teacher's circular photo + name/
// designation on the left, free-form details + PDF button on the
// right), subject book covers (desktop 5, mobile 3, more than 6
// subjects auto 4 on mobile), features ticklist, teachers glass v1
// cards with dark headers (mobile 3, desktop 4), light FAQ, students
// swipe + location (shared homepage sections, map on top on mobile)
// and a sticky mobile fee bar. All content from the DB
// (detail / publicInfo / teachers); the only fallbacks are the
// curated subject list (classBannerDesign) when the admin has not
// entered subjects, and the four approved FAQ questions with generic
// answers built from publicInfo when the class has no FAQ rows.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  api,
  type PublicClassDetail,
  type PublicClassInfo,
  type PublicDirector,
  type PublicTeacherInfo,
} from '@/lib/api';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { money, telHref, toBn } from '@/lib/utils';
import { coreClassLabel, withTemplate } from '@/lib/homepageTemplate';
import NewHeader, { NewFooter } from './NewHeader';
import Reveal from './Reveal';
import AdmissionFormPdf from '@/components/AdmissionFormPdf';
import { LocationSection, StudentsSection } from '@/components/SharedHomeSections';
import { classBannerDesign, classTeacherPerson } from '@/components/DesignedBanner';
import '../batch10.css';

const lines = (s?: string | null): string[] =>
  (s || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);

// Seeded section text = lead paragraph on the first line, then one
// item per line.
const itemsOf = (s?: string | null): string[] => lines(s).slice(1);

const icCheckCircle = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="m8.5 12.5 2.5 2.5 4.5-5" />
  </svg>
);
const icExternal = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#0d7a38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17 17 7M8 7h9v9" />
  </svg>
);
const icChevronDown = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#0d7a38" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 9 7 7 7-7" />
  </svg>
);

// Book-cover symbol + one-line description for well-known subjects;
// anything else gets its first letter and the class label.
const SUBJECT_META: Record<string, { sym: string; ds: string }> = {
  'বাংলা': { sym: 'অ', ds: 'বর্ণ, শব্দ ও ছড়া' },
  'ইংরেজি': { sym: 'A', ds: 'Alphabet ও ছড়া' },
  'গণিত': { sym: '＋', ds: 'সংখ্যা ও গণনা' },
  'আরবি': { sym: 'ع', ds: 'হরফ ও শব্দ' },
  'কোরআন': { sym: '۞', ds: 'কায়দা ও দোয়া' },
  'কায়দা': { sym: 'ق', ds: 'হরফ ও মাখরাজ' },
  'হাদিস': { sym: 'ح', ds: 'হাদিস পাঠ' },
  'ফিকহ': { sym: 'ف', ds: 'মাসআলা-মাসায়েল' },
  'আকাইদ': { sym: '☪', ds: 'ঈমান ও আকিদা' },
  'বিজ্ঞান': { sym: '⚗', ds: 'পরিবেশ ও বিজ্ঞান' },
  'পরিবেশ': { sym: '☀', ds: 'চারপাশের জগৎ' },
  'পরিবেশ পরিচিতি': { sym: '☀', ds: 'চারপাশের জগৎ' },
  'বিশ্ব পরিচিতি': { sym: '◎', ds: 'দেশ ও বিশ্ব' },
  'তথ্য প্রযুক্তি': { sym: '⌘', ds: 'কম্পিউটার শিক্ষা' },
  'কম্পিউটার': { sym: '⌘', ds: 'কম্পিউটার শিক্ষা' },
  'ছবি আঁকা': { sym: '✎', ds: 'রং ও ছবি' },
  'দোয়া': { sym: '۞', ds: 'মাসনুন দোয়া' },
  'ছড়া': { sym: '♪', ds: 'ছড়া ও কবিতা' },
  'খেলাধুলা': { sym: '⚽', ds: 'খেলা ও ব্যায়াম' },
  'হাতের লেখা': { sym: '✍', ds: 'সুন্দর হাতের লেখা' },
  'নাজেরা': { sym: '۞', ds: 'দেখে তিলাওয়াত' },
  'হিফজ': { sym: '۞', ds: 'কোরআন মুখস্থ' },
  'তাজবিদ': { sym: 'ت', ds: 'সহিহ উচ্চারণ' },
  'আমপারা': { sym: '۞', ds: 'আমপারা পাঠ' },
  'আদব': { sym: '❀', ds: 'আদব ও আখলাক' },
  'আখলাক': { sym: '❀', ds: 'আদব ও আখলাক' },
  'বালাগাত': { sym: 'ب', ds: 'অলংকার শাস্ত্র' },
};

const clean = (s?: string | null) => (s || '').trim();
const isDemoName = (s: string) => /ডেমো|demo/i.test(s);

export default function NewClassPage({
  classKey,
  detail,
  coreClass,
}: {
  classKey: string;
  detail: PublicClassDetail | null;
  coreClass: PublicClassInfo | null;
}) {
  const info = usePublicInfo();
  const [directors, setDirectors] = useState<PublicDirector[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [descOpen, setDescOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('cp-sec-pdf');

  useEffect(() => {
    let cancelled = false;
    api.publicDirectors().then((r) => {
      if (!cancelled && r.ok) setDirectors(r.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const className =
    coreClass?.className || classKey.charAt(0).toUpperCase() + classKey.slice(1);
  const label = coreClass ? coreClassLabel(coreClass) : detail?.name || className;
  const name = detail?.name || label;
  const design = classBannerDesign(classKey, name);
  const description =
    clean(detail?.description) || clean(detail?.bannerDescription) || design.sub;
  const descLong = description.length > 190;
  const fee = detail?.fee || coreClass?.monthlyFee || 0;
  const session = clean(info?.session);
  const phone = clean(info?.phone);

  // Subjects: DB list (detail.subjects, else syllabus subjects with
  // their topics) when entered, else the curated highlighted list.
  const dbSubjects = (detail?.subjects || '')
    .split(/[,،\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const syllabus = (detail?.syllabus || []).filter((y) => clean(y.subject));
  const subjectNames = dbSubjects.length
    ? dbSubjects
    : syllabus.length
      ? syllabus.map((y) => clean(y.subject))
      : design.subjects;
  const topicOf = (subject: string): string =>
    clean(syllabus.find((y) => clean(y.subject) === subject)?.topics);

  // Features ticklist: class feature rows, else exclusive features,
  // else the seeded teaching/classroom/islamic item lines.
  const featureItems: { title?: string; text: string }[] = (() => {
    const rows = (detail?.features || []).map((f) => clean(f.text)).filter(Boolean);
    if (rows.length) return rows.map((text) => ({ text }));
    const excl = (detail?.exclusive || []).filter((e) => clean(e.title) || clean(e.description));
    if (excl.length)
      return excl.map((e) => ({ title: clean(e.title), text: clean(e.description) }));
    const seeded = [
      ...itemsOf(detail?.teachingSystem),
      ...itemsOf(detail?.classroomItems),
      ...itemsOf(detail?.islamicIntegration),
    ];
    return seeded.map((text) => ({ text }));
  })();

  // Enrol-card checklist: subject count + first feature/accordion
  // lines (mockup shows five).
  const checklist: string[] = [
    `${toBn(subjectNames.length)}টি মূল বিষয়`,
    ...featureItems
      .map((f) => (f.title && f.text ? `${f.title} — ${f.text}` : f.title || f.text))
      .filter(Boolean),
    ...(detail?.accordion || []).map((a) => clean(a.title)).filter(Boolean),
  ].slice(0, 5);

  // Class teacher: the admin-picked detail.classTeacher when set,
  // else the teacher record matched by class, else the principal.
  const pickedTeacher = detail?.classTeacher || null;
  const person = pickedTeacher
    ? {
        name: clean(pickedTeacher.nameBn || pickedTeacher.name),
        role: clean(pickedTeacher.designation),
        photo: clean(pickedTeacher.photo),
      }
    : classTeacherPerson(info, directors, classKey, [className, label, name]);
  const thumbImg = person?.photo || clean(info?.heroImage) || clean(info?.principalCardImage);

  // Teachers of this class first (class list / department match);
  // when none are tagged to the class, all teachers show. The class
  // teacher leads with the ★ শ্রেণি শিক্ষক badge.
  const needles = [classKey, className, label, name].map((s) => s.toLowerCase());
  const allTeachers = (info?.teachers || []).filter(
    (t) => clean(t.nameBn || t.name) && !isDemoName(clean(t.nameBn || t.name)),
  );
  const classTeachers = allTeachers.filter((t) => {
    const classes = (t.classes || []).map((c) => clean(c).toLowerCase());
    if (classes.some((c) => needles.includes(c))) return true;
    const dept = clean(t.department).toLowerCase();
    return !!dept && needles.some((n) => n.length > 2 && dept.includes(n));
  });
  // Admin-picked teachers for this class (detail.teachers, class
  // teacher first) win over the class-tag match above.
  const pickedTeachers: PublicTeacherInfo[] = (detail?.teachers || [])
    .filter((t) => clean(t.nameBn || t.name) && !isDemoName(clean(t.nameBn || t.name)))
    .map((t) => ({
      name: t.name,
      nameBn: t.nameBn,
      classes: t.classes,
      designation: t.designation,
      department: t.department,
      photo: t.photo,
      qualifications: t.qualifications,
      mobile: t.mobile,
    }));
  const teachers: PublicTeacherInfo[] = [
    ...(pickedTeachers.length
      ? pickedTeachers
      : classTeachers.length
        ? classTeachers
        : allTeachers),
  ].sort(
    (a, b) => {
      const an = clean(a.nameBn || a.name);
      const bn = clean(b.nameBn || b.name);
      if (person && an === person.name) return -1;
      if (person && bn === person.name) return 1;
      return 0;
    },
  );

  // FAQ: DB rows when present; else the four approved questions with
  // generic answers built from publicInfo (session/address/fee/phone).
  const faqItems =
    detail && detail.faq.length
      ? detail.faq.map((q) => ({ question: q.question, answer: q.answer }))
      : [
          {
            question: 'ক্লাস কখন শুরু হবে?',
            answer:
              `${session ? `${toBn(session)} শিক্ষাবর্ষে ` : ''}${label}-এ ভর্তি চলছে। ` +
              `ক্লাস শুরুর নির্দিষ্ট তারিখ ও সময় জানতে অফিসে যোগাযোগ করুন${phone ? ` — ${phone}` : ''}।`,
          },
          {
            question: 'কোথায় ক্লাস করতে হবে?',
            answer: clean(info?.address)
              ? `ক্লাস হবে আমাদের ক্যাম্পাসে — ${clean(info?.address)}। সরাসরি এসে প্রতিষ্ঠানটি দেখে যেতে পারেন।`
              : 'ক্লাস হবে আমাদের ক্যাম্পাসে। ঠিকানা জানতে অফিসে যোগাযোগ করুন।',
          },
          {
            question: 'বেতন কীভাবে দেব?',
            answer:
              `${fee > 0 ? `${label}-এর মাসিক বেতন ${money(fee)}। ` : ''}` +
              `বেতন অফিসে সরাসরি${clean(info?.bkashNumber) ? ` অথবা বিকাশে (${clean(info?.bkashNumber)})` : ''}` +
              `${clean(info?.nagadNumber) ? ` / নগদে (${clean(info?.nagadNumber)})` : ''} পরিশোধ করা যাবে।`,
          },
          {
            question: 'ভর্তি কীভাবে হবে?',
            answer:
              'অনলাইনে ভর্তি ফর্ম পূরণ করে অথবা এই পেজ থেকে ভর্তি ফর্মের PDF ডাউনলোড করে ' +
              `হাতে পূরণ করে অফিসে জমা দিলেই ভর্তি সম্পন্ন হবে${phone ? `। বিস্তারিত জানতে কল করুন — ${phone}` : ''}।`,
          },
        ];

  const tabs = [
    { id: 'cp-sec-pdf', label: `${label}-এ যা যা থাকছে` },
    { id: 'cp-sec-subjects', label: 'বিষয়সমূহ' },
    ...(featureItems.length ? [{ id: 'cp-sec-features', label: 'আমাদের বৈশিষ্ট্য' }] : []),
    ...(teachers.length ? [{ id: 'cp-sec-teachers', label: 'শিক্ষকবৃন্দ' }] : []),
    { id: 'cp-sec-faq', label: 'সচরাচর জিজ্ঞাসা' },
    { id: 'cp-sec-students', label: 'শিক্ষার্থীরা যা বলছেন' },
    { id: 'cp-sec-location', label: 'আমাদের অবস্থান' },
  ];

  const goTab = (id: string) => {
    setActiveTab(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const admitHref = withTemplate(`/admission?class=${classKey}`);

  return (
    <div className="nt-page cp-page">
      <Reveal />
      <NewHeader active="classes" />
      <div className="cp-wrap">
        <div className="cp-layout">
        {/* Narrow green-black top card + sticky enrol card */}
        <header className="cp-hero">
            <div className="cp-hero-main">
              <span className="cp-badge">
                ভর্তি চলছে{session ? ` — সেশন ${toBn(session)}` : ''}
              </span>
              <h1 className="cp-h1">
                {label}
                <span className="cp-h1-gold">{design.sub}</span>
              </h1>
              <p className="cp-desc">
                {descLong && !descOpen ? `${description.slice(0, 190).trimEnd()}…` : description}
              </p>
              {descLong && (
                <button
                  type="button"
                  className="cp-more"
                  onClick={() => setDescOpen((v) => !v)}
                  aria-expanded={descOpen}
                >
                  {descOpen ? 'কম দেখুন' : 'আরো দেখুন'}
                </button>
              )}
              <div className="cp-meta">
                {session && (
                  <span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#f5b301" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>
                    সেশন {toBn(session)}-এ ভর্তি
                  </span>
                )}
                <span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#f5b301" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                  ছোট ব্যাচে পড়ানো
                </span>
                <span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#f5b301" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="M22 4 12 14.01l-3-3" /></svg>
                  {toBn(subjectNames.length)}টি মূল বিষয়
                </span>
              </div>
            </div>
        </header>

            <aside className="cp-enrol">
              <Link
                href={clean(detail?.videoUrl) || withTemplate('/video-gallery')}
                {...(clean(detail?.videoUrl)
                  ? { target: '_blank', rel: 'noreferrer' }
                  : {})}
                className="cp-thumb"
                aria-label="ভিডিও দেখুন"
              >
                {thumbImg ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbImg} alt="" />
                ) : (
                  <span className="cp-thumb-fallback" aria-hidden="true">ٱقْرَأْ</span>
                )}
                <span className="cp-play" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="#e11d48"><path d="M6 4l14 8-14 8z" /></svg>
                </span>
                <span className="cp-thumb-cap">
                  <small>ভিডিওতে দেখুন</small>
                  {label}-এর ক্লাস যেভাবে হয়
                </span>
              </Link>
              <div className="cp-enrol-body">
                {fee > 0 && (
                  <div className="cp-fee">
                    মাসিক বেতন
                    <span>
                      <b>{money(fee)}</b> <span className="cp-fee-per">/ মাস</span>
                    </span>
                  </div>
                )}
                <Link href={admitHref} className="cp-join">ভর্তি হোন</Link>
                {phone && (
                  <a href={telHref(phone)} className="cp-call">কল করুন — {phone}</a>
                )}
                <hr className="cp-hr" />
                <h3 className="cp-enrol-h">এই শ্রেণিতে যা থাকছে</h3>
                <ul className="cp-check">
                  {checklist.map((item, i) => (
                    <li key={i}>
                      {icCheckCircle}
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>

          <main className="cp-main">
            <nav className="cp-tabs" aria-label="শ্রেণির তথ্য">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`cp-tab${activeTab === tab.id ? ' cp-tab-active' : ''}`}
                  onClick={() => goTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            {/* Admission-form PDF card */}
            <section className="cp-sec" id="cp-sec-pdf">
              <div className="cp-bundle">
                <div className="cp-bundle-id">
                  <div className="cp-bundle-shot">
                    {person?.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={person.photo} alt="শ্রেণি শিক্ষকের ছবি" />
                    ) : (
                      <span className="cp-bundle-initial" aria-hidden="true">
                        {person?.name ? person.name.charAt(0) : 'ق'}
                      </span>
                    )}
                  </div>
                  {person?.name && <div className="cp-bundle-tname">{person.name}</div>}
                  <div className="cp-bundle-tdes">
                    শ্রেণি শিক্ষক
                    {person?.role && !person.role.includes('শ্রেণি শিক্ষক') ? (
                      <>
                        <br />
                        {person.role}
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="cp-bundle-main">
                  <div className="cp-free">
                    <span className="cp-seal">ফ্রি</span> ভর্তি ফর্ম
                  </div>
                  <h3>ভর্তি ফর্ম PDF ডাউনলোড করে<br />ঘরে বসেই পূরণ করুন</h3>
                  <p>
                    ইন্টারনেট ছাড়া ভর্তি করাতে চাইলে ফর্মটি ডাউনলোড ও প্রিন্ট করে হাতে
                    পূরণ করুন, তারপর অফিসে জমা দিন।
                  </p>
                  <AdmissionFormPdf
                    info={info}
                    className={label}
                    buttonClassName="cp-bundle-btn"
                  />
                </div>
              </div>
            </section>

            {/* Subjects — book covers */}
            <section className="cp-sec" id="cp-sec-subjects">
              <h2 className="cp-h2">বিষয়সমূহ</h2>
              <div className={`cp-subjects${subjectNames.length > 6 ? ' cp-subjects-many' : ''}`}>
                {subjectNames.map((subject, i) => {
                  const meta = SUBJECT_META[subject];
                  const ds = topicOf(subject) || meta?.ds || label;
                  const subjectImg = clean(
                    (detail?.subjectImages || []).find(
                      (x) => clean(x.subject) === subject,
                    )?.image,
                  );
                  return (
                    <div className="cp-subj" key={`${subject}-${i}`}>
                      <div className="cp-subj-stage">
                        <span className="cp-subj-no">{toBn(i + 1)}</span>
                        {subjectImg ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="cp-subj-photo" src={subjectImg} alt={subject} loading="lazy" />
                        ) : (
                        <div className={`cp-book cp-b${i % 6}`}>
                          <div className="cp-book-cover">
                            <div className="cp-book-sym">{meta?.sym || subject.charAt(0)}</div>
                            <div className="cp-book-line" />
                            <div className="cp-book-title">{subject}</div>
                            <div className="cp-book-sub">{label}</div>
                          </div>
                        </div>
                        )}
                      </div>
                      <div className="cp-subj-info">
                        <div className="cp-subj-name">{subject}</div>
                        <div className="cp-subj-ds">{ds}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Features ticklist */}
            {featureItems.length > 0 && (
              <section className="cp-sec" id="cp-sec-features">
                <h2 className="cp-h2">আমাদের বৈশিষ্ট্য</h2>
                <ul className="cp-tick-list">
                  {featureItems.map((f, i) => (
                    <li key={i}>
                      {icExternal}
                      <span>
                        {f.title ? <b>{f.title}</b> : null}
                        {f.title && f.text ? ' — ' : null}
                        {f.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Teachers — glass v1, dark headers */}
            {teachers.length > 0 && (
              <section className="cp-sec" id="cp-sec-teachers">
                <h2 className="cp-h2">এই শ্রেণির শিক্ষকবৃন্দ</h2>
                <div className="cp-teachers">
                  {teachers.map((teacher, i) => {
                    const tName = clean(teacher.nameBn || teacher.name);
                    const isClassTeacher = !!person && tName === person.name;
                    const designation = clean(teacher.designation) || 'সহকারী শিক্ষক';
                    const dept = clean(teacher.department);
                    const chip =
                      dept && !needles.some((n) => n.length > 2 && dept.toLowerCase().includes(n))
                        ? `বিষয়: ${dept}`
                        : designation;
                    return (
                      <div
                        className={`cp-g1${isClassTeacher ? ' cp-g1-first' : ''}`}
                        key={`${tName}-${i}`}
                      >
                        <div className="cp-g1-top" />
                        {isClassTeacher && <span className="cp-g1-badge">★ শ্রেণি শিক্ষক</span>}
                        {teacher.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="cp-g1-photo" src={teacher.photo} alt={tName} loading="lazy" />
                        ) : (
                          <div className="cp-g1-init" aria-hidden="true">{tName.charAt(0)}</div>
                        )}
                        <h3>{tName}</h3>
                        <p className="cp-g1-desig">{designation}</p>
                        <span className="cp-g1-chip">{chip}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* FAQ — light card, above students */}
            <section className="cp-sec" id="cp-sec-faq">
              <div className="cp-faq">
                <h2 className="cp-faq-h">সচরাচর জিজ্ঞাসা</h2>
                {faqItems.map((q, i) => {
                  const open = openFaq === i;
                  return (
                    <div className="cp-faq-item" key={i}>
                      <button
                        type="button"
                        className="cp-faq-head"
                        aria-expanded={open}
                        onClick={() => setOpenFaq(open ? null : i)}
                      >
                        <span className="cp-faq-q">{q.question}</span>
                        <span className={`cp-faq-chev${open ? ' cp-faq-chev-open' : ''}`}>
                          {icChevronDown}
                        </span>
                      </button>
                      {open && <p className="cp-faq-a">{q.answer}</p>}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Students swipe + location (shared homepage sections) */}
            <div className="cp-sec cp-shared" id="cp-sec-students">
              <StudentsSection />
            </div>
            <div className="cp-sec cp-shared" id="cp-sec-location">
              <LocationSection />
            </div>
          </main>
        </div>
      </div>
      <NewFooter />

      {/* Sticky mobile bar */}
      <div className="cp-sticky-bar">
        <div className="cp-sticky-fee">
          {fee > 0 ? (
            <>
              মাসিক বেতন<b>{money(fee)}</b>
            </>
          ) : (
            <>
              ভর্তি চলছে<b>{label}</b>
            </>
          )}
        </div>
        <Link href={admitHref} className="cp-sticky-join">ভর্তি হোন</Link>
      </div>
    </div>
  );
}
