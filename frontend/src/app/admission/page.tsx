'use client';

import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, type AdmissionInput, type PublicClassDetail, type PublicInfo } from '@/lib/api';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { isValidUpazila } from '@/lib/bd-districts';
import { DistrictUpazilaFields } from '@/components/DistrictUpazilaFields';
import { useLang } from '@/lib/i18n';
import { money, phoneDigits, phoneDisplayBn, toBn } from '@/lib/utils';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';
import { PublicFooter, PublicTopbar } from '@/components/PublicChrome';
import AdmissionFormPdf from '@/components/AdmissionFormPdf';
import '../../components/batch10.css';

// Public online admission form (ভর্তির আবেদন ফরম) — opened by the
// "ভর্তি হোন" button on a class page (/admission?class=<key>), with the
// class pre-filled. FIVE steps (redesign approved by demo, 2026-12-08):
//   1. শিক্ষার্থীর তথ্য   2. পিতা-মাতা ও অভিভাবক   3. আচরণ ও দক্ষতা
//   4. ঠিকানা ও কাগজপত্র (ends with a Preview of steps 1–4)
//   5. পেমেন্ট (admission form fee from settings + one month's class fee, bKash/Nagad
//      send-money + TrxID or cash at the office).
// Stream rules (user, 2026-12-07): classes 5–8 → শাখা মাদরাসা/স্কুল
// only; classes 9–10 → প্রতিষ্ঠান স্কুল/মাদরাসা + বিভাগ বিজ্ঞান/মানবিক.
// The amount is computed from the class fee; the server re-computes it
// and never trusts the client's number. Always Bengali (public page).
// The blank form (খালি ফরম) PDF is generated in the browser by
// AdmissionFormPdf from this institution's DB info (red download
// button below); the old build-time static PDF in public/ stays only
// as a fallback প্রিন্ট ভিউ link on QAP's own domain.
const BLANK_FORM_URL = '/admission-blank-form.pdf';
// Form fee, session, slogan and send-money numbers come from DB
// settings (publicInfo) — no institution values in code.
const MAX_FILE_BYTES = 2 * 1024 * 1024;

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RELIGIONS = ['ইসলাম', 'হিন্দু', 'খ্রিস্টান', 'বৌদ্ধ', 'অন্যান্য'];

type BehaviorKey = 'mobile' | 'behavior' | 'obeys' | 'study' | 'religion';
const BEHAVIOR_QUESTIONS: { key: BehaviorKey; q: string; options: string[] }[] = [
  { key: 'mobile', q: 'দৈনিক কত সময় মোবাইল ব্যবহার করে?', options: ['কম', 'মাঝারি', 'খুব বেশি'] },
  { key: 'behavior', q: 'সাধারণ আচরণ কেমন?', options: ['অনেক ভালো', 'মোটামুটি', 'ভালো নয়'] },
  { key: 'obeys', q: 'পিতা-মাতার কথা শোনে?', options: ['সবসময়', 'মাঝে মাঝে', 'শোনে না'] },
  { key: 'study', q: 'পড়ালেখায় আগ্রহ আছে?', options: ['খুব আগ্রহী', 'মোটামুটি', 'কম আগ্রহী'] },
  { key: 'religion', q: 'ধর্মীয় আগ্রহ আছে?', options: ['খুব আগ্রহী', 'মোটামুটি', 'কম আগ্রহী'] },
];

// Pro-rated admission-month fee (user rule, 2026-12-07) — same rule as
// the server (services/qap.ts), thresholds/percent from DB settings
// (seeded 11 / 21 / 70). Only the form fee is charged at submission
// in the 'office' band.
type ProrationRule = 'full' | 'reduced' | 'office';
function prorate(
  fee: number,
  day: number,
  cfg: { reducedFromDay: number; officeFromDay: number; percent: number },
): { fee: number; rule: ProrationRule } {
  if (cfg.officeFromDay > 0 && day >= cfg.officeFromDay) return { fee: 0, rule: 'office' };
  if (cfg.reducedFromDay > 0 && day >= cfg.reducedFromDay) {
    return { fee: Math.round(fee * (cfg.percent / 100)), rule: 'reduced' };
  }
  return { fee, rule: 'full' };
}

const emptyForm: AdmissionInput = {
  classKey: 'five',
  stream: '',
  institution: '',
  section: '',
  studentNameBn: '',
  studentNameEn: '',
  fatherNameBn: '',
  fatherNameEn: '',
  motherNameBn: '',
  motherNameEn: '',
  guardianName: '',
  guardianRelation: '',
  permVillage: '',
  permPostOffice: '',
  permUpazila: '',
  permDistrict: '',
  curVillage: '',
  curPostOffice: '',
  curUpazila: '',
  curDistrict: '',
  dob: '',
  prevInstitution: '',
  prevClass: '',
  nationality: 'Bangladeshi',
  religion: '',
  gender: '',
  bloodGroup: '',
  currentInstitution: '',
  behavior: {},
  birthCertDoc: '',
  passportPhotoDoc: '',
  fatherOccupation: '',
  motherOccupation: '',
  fatherWhatsapp: '',
  mobile1: '',
  mobile1Relation: '',
  mobile2: '',
  mobile2Relation: '',
  mobile3: '',
  mobile3Relation: '',
  photo: '',
  paymentMethod: 'বিকাশ',
  trxId: '',
  declaration: false,
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ফাইলটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

// Age from DOB, e.g. "১০ বছর ৩ মাস" — auto-calculated, read-only.
function ageText(dob: string): string {
  if (!dob) return '';
  const d = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  let years = now.getFullYear() - d.getFullYear();
  let months = now.getMonth() - d.getMonth();
  if (now.getDate() < d.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 0) return '';
  return months > 0 ? `${toBn(years)} বছর ${toBn(months)} মাস` : `${toBn(years)} বছর`;
}

// ---- Small line icons (stroke, currentColor) matching the demo design ----
function Svg({ children, size = 22 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
const icPerson = (
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
  </>
);
const icUsers = (
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5" />
    <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8" />
    <path d="M17.5 14.7c2.3.6 4 2.2 4 5.3" />
  </>
);
const icPulse = (
  <>
    <path d="M3 12h4l2.5-6 4 12L16 12h5" />
  </>
);
const icPin = (
  <>
    <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </>
);
const icWallet = (
  <>
    <rect x="2.5" y="6" width="19" height="13" rx="2.5" />
    <path d="M2.5 10.5h19" />
    <path d="M6.5 15.5h4" />
  </>
);
const icCamera = (
  <>
    <path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9.5A1.5 1.5 0 0 1 4 8z" />
    <circle cx="12" cy="13.5" r="3.5" />
  </>
);
const icCalendar = (
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </>
);
const icHome = (
  <>
    <path d="M3 11l9-7 9 7" />
    <path d="M5.5 10.5V20h13v-9.5" />
  </>
);
const icDrop = (
  <>
    <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
  </>
);
const icGlobe = (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
  </>
);
const icPhone = (
  <>
    <path d="M5 4h4l1.5 4.5L8 10.5a12 12 0 0 0 5.5 5.5l2-2.5L20 15v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
  </>
);
const icHash = (
  <>
    <path d="M9 3L7 21M17 3l-2 18M4 8h17M3 16h17" />
  </>
);
const icEye = (
  <>
    <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
    <circle cx="12" cy="12" r="2.8" />
  </>
);
const icPrinter = (
  <>
    <path d="M7 8V3h10v5" />
    <rect x="3" y="8" width="18" height="8" rx="2" />
    <path d="M7 13.5h10V21H7z" />
  </>
);
const icCheck = (
  <>
    <path d="M4 12.5l5 5L20 6.5" />
  </>
);

const STEPS: { n: number; label: string; icon: ReactNode }[] = [
  { n: 1, label: 'শিক্ষার্থী', icon: icPerson },
  { n: 2, label: 'পিতা-মাতা', icon: icUsers },
  { n: 3, label: 'আচরণ', icon: icPulse },
  { n: 4, label: 'ঠিকানা', icon: icPin },
  { n: 5, label: 'পেমেন্ট', icon: icWallet },
];

function AdmissionPageInner() {
  const { t } = useLang();
  const identity = useInstitutionIdentity();
  const { features, loaded: featuresLoaded } = useDivisionSwitches();
  const searchParams = useSearchParams();
  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [classes, setClasses] = useState<PublicClassDetail[]>([]);
  const [form, setForm] = useState<AdmissionInput>({ ...emptyForm, behavior: {} });
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 'done'>(1);
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [doneAmount, setDoneAmount] = useState(0);
  const [sameAddress, setSameAddress] = useState(true);
  const [fileName, setFileName] = useState('');
  const [birthCertName, setBirthCertName] = useState('');
  const [passportPhotoName, setPassportPhotoName] = useState('');
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    api.publicInfo().then((r) => {
      if (r.ok) setInfo(r.data);
    });
    api.publicClassDetails().then((r) => {
      if (r.ok && r.data.length) setClasses(r.data);
    });
  }, []);

  // Class from the page the form was opened from (?class=<key>).
  useEffect(() => {
    const q = (searchParams.get('class') || '').toLowerCase();
    if (q) setForm((f) => ({ ...f, classKey: q }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const detail = classes.find((c) => c.key === form.classKey);
  // Class name/fee/group come only from the DB (publicClassDetails +
  // publicInfo fee setup) — no code fallback; blank/0 until they load
  // or when the class has no DB row.
  const className = detail?.name || form.classKey;
  // Canonical monthly fee: coaching FeeSetup via publicInfo (same
  // source the server charges from); class-detail fee only when the
  // class has no FeeSetup row in the response.
  const feeClassName = form.classKey ? form.classKey.charAt(0).toUpperCase() + form.classKey.slice(1) : '';
  const setupFee = info?.classes?.find((c) => c.className === feeClassName)?.monthlyFee;
  const monthlyFeeFull = setupFee !== undefined ? setupFee : detail ? detail.fee : 0;
  const group = detail?.group || '';
  const ssc = form.classKey === 'nine' || form.classKey === 'ten' || group === 'এসএসসি';
  const formFee = info?.admissionFormFee ?? 0;
  const prorationCfg = info?.proration ?? { reducedFromDay: 0, officeFromDay: 0, percent: 0 };
  // The amount is fixed by the SUBMISSION date (today).
  const prorated = prorate(monthlyFeeFull, new Date().getDate(), prorationCfg);
  const monthlyFee = prorated.fee;
  const total = formFee + monthlyFee;
  const sendNumber = form.paymentMethod === 'নগদ' ? info?.nagadNumber || '' : info?.bkashNumber || '';

  const set = <K extends keyof AdmissionInput>(key: K, value: AdmissionInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const setBehavior = (key: BehaviorKey, value: string) =>
    setForm((f) => ({ ...f, behavior: { ...(f.behavior || {}), [key]: value } }));

  const toggleSameAddress = (checked: boolean) => {
    setSameAddress(checked);
    if (checked) {
      setForm((f) => ({
        ...f,
        curVillage: f.permVillage,
        curPostOffice: f.permPostOffice,
        curUpazila: f.permUpazila,
        curDistrict: f.permDistrict,
      }));
    }
  };

  const pickFile = async (
    file: File | undefined,
    acceptPdf: boolean,
    apply: (dataUrl: string, name: string) => void,
  ) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setErr(t('ফাইলটি ২ MB-এর বেশি হতে পারবে না।'));
      return;
    }
    const okType =
      file.type.startsWith('image/') || (acceptPdf && file.type === 'application/pdf');
    if (!okType) {
      setErr(t('সঠিক ফরম্যাটের ফাইল দিন (ছবি বা PDF)।'));
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      apply(dataUrl, file.name);
      setErr('');
    } catch {
      setErr(t('ফাইলটি পড়া যায়নি।'));
    }
  };

  const pickPhoto = (file: File | undefined) =>
    pickFile(file, false, (dataUrl, name) => {
      setForm((f) => ({ ...f, photo: dataUrl }));
      setFileName(name);
    });
  const pickBirthCert = (file: File | undefined) =>
    pickFile(file, true, (dataUrl, name) => {
      setForm((f) => ({ ...f, birthCertDoc: dataUrl }));
      setBirthCertName(name);
    });
  const pickPassportPhoto = (file: File | undefined) =>
    pickFile(file, false, (dataUrl, name) => {
      setForm((f) => ({ ...f, passportPhotoDoc: dataUrl }));
      setPassportPhotoName(name);
    });

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(phoneDigits(sendNumber));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (old browser) — the number is visible above.
    }
  };

  // ---- Per-step validation (the server re-validates everything) ----
  const validateStep1 = (): string => {
    if (!form.studentNameBn.trim()) return t('ছাত্র/ছাত্রীর নাম (বাংলায়) দিন।');
    if (!form.studentNameEn.trim()) return t('ছাত্র/ছাত্রীর নাম (ইংরেজিতে) দিন।');
    if (!form.dob) return t('জন্ম তারিখ দিন।');
    if (form.gender !== 'ছেলে' && form.gender !== 'মেয়ে') return t('লিঙ্গ নির্বাচন করুন।');
    if (ssc) {
      if (form.institution !== 'স্কুল' && form.institution !== 'মাদরাসা')
        return t('প্রতিষ্ঠান নির্বাচন করুন (স্কুল / মাদরাসা)।');
      if (form.section !== 'বিজ্ঞান' && form.section !== 'মানবিক')
        return t('বিভাগ নির্বাচন করুন (বিজ্ঞান / মানবিক)।');
    } else if (form.stream !== 'মাদরাসা' && form.stream !== 'স্কুল') {
      return t('শাখা নির্বাচন করুন (মাদরাসা / স্কুল)।');
    }
    if (!form.currentInstitution.trim()) return t('বর্তমান প্রতিষ্ঠানের নাম দিন।');
    return '';
  };

  const validateStep2 = (): string => {
    if (!form.fatherNameBn.trim()) return t('পিতার নাম (বাংলায়) দিন।');
    if (!form.mobile1.trim()) return t('পিতার মোবাইল নম্বর দিন।');
    if (!form.motherNameBn.trim()) return t('মাতার নাম (বাংলায়) দিন।');
    return '';
  };

  const validateStep3 = (): string => {
    for (const q of BEHAVIOR_QUESTIONS) {
      if (!form.behavior?.[q.key]) return t('আচরণ ও দক্ষতা অংশের সব প্রশ্নের উত্তর দিন।');
    }
    return '';
  };

  const validateStep4 = (): string => {
    if (!form.permVillage.trim()) return t('স্থায়ী ঠিকানার গ্রাম / এলাকা দিন।');
    if (!form.permPostOffice.trim()) return t('স্থায়ী ঠিকানার পোস্ট কোড দিন।');
    if (!form.permDistrict.trim()) return t('স্থায়ী ঠিকানার জেলা নির্বাচন করুন।');
    if (!form.permUpazila.trim()) return t('স্থায়ী ঠিকানার উপজেলা / থানা নির্বাচন করুন।');
    if (!isValidUpazila(form.permDistrict, form.permUpazila))
      return t('স্থায়ী ঠিকানার উপজেলা/থানা নির্বাচিত জেলার মধ্যে নেই — আবার নির্বাচন করুন।');
    if (!sameAddress) {
      if (form.curDistrict && form.curUpazila && !isValidUpazila(form.curDistrict, form.curUpazila))
        return t('বর্তমান ঠিকানার উপজেলা/থানা নির্বাচিত জেলার মধ্যে নেই — আবার নির্বাচন করুন।');
    }
    if (!form.birthCertDoc) return t('জন্মনিবন্ধন সনদের ফটোকপি আপলোড করুন।');
    if (!form.passportPhotoDoc) return t('শিক্ষার্থীর পাসপোর্ট সাইজ ছবি আপলোড করুন।');
    if (!form.declaration) return t('অঙ্গীকারে সম্মত হতে হবে।');
    return '';
  };

  const goNext = () => {
    const v =
      step === 1 ? validateStep1() : step === 2 ? validateStep2() : step === 3 ? validateStep3() : '';
    if (v) {
      setErr(v);
      return;
    }
    setErr('');
    setStep((s) => (typeof s === 'number' && s < 5 ? ((s + 1) as 1 | 2 | 3 | 4 | 5) : s));
  };

  const goBack = () => {
    setErr('');
    setStep((s) => (typeof s === 'number' && s > 1 ? ((s - 1) as 1 | 2 | 3 | 4 | 5) : s));
  };

  const openPreview = () => {
    const v = validateStep4();
    if (v) {
      setErr(v);
      return;
    }
    setErr('');
    setShowPreview(true);
  };

  const submit = async () => {
    if (form.paymentMethod !== 'বিকাশ' && form.paymentMethod !== 'নগদ' && form.paymentMethod !== 'অফিসে নগদ') {
      setErr(t('পেমেন্টের মাধ্যম নির্বাচন করুন।'));
      return;
    }
    if ((form.paymentMethod === 'বিকাশ' || form.paymentMethod === 'নগদ') && !form.trxId.trim()) {
      setErr(t('ট্রানজেকশন আইডি (TrxID) দিন।'));
      return;
    }
    setErr('');
    setSending(true);
    // Mobile mapping (decided 2026-12-08): father's mobile → mobile1
    // (also the student-login password source), mother's → mobile2,
    // guardian's → mobile3, with relations পিতা/মাতা/guardian-relation.
    const payload: AdmissionInput = {
      ...form,
      mobile1Relation: 'পিতা',
      mobile2Relation: 'মাতা',
      mobile3Relation: form.guardianRelation,
    };
    const r = await api.submitAdmission(payload);
    setSending(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setDoneAmount(r.data.amount);
    setStep('done');
  };

  const instituteName = info?.instituteName || '—';
  const address = info?.address || '—';
  const phone = info?.phone || '—';
  const email = info?.email || '—';
  const age = ageText(form.dob);
  const streamLabel = ssc
    ? [form.institution, form.section].filter(Boolean).join(' / ')
    : form.stream;

  const previewRows = (title: string, rows: [string, string][]): ReactNode => (
    <>
      <h3>{title}</h3>
      {rows.map(([k, v]) => (
        <div className="adm-pv-row" key={k}>
          <span>{k}</span>
          <span>{v || '—'}</span>
        </div>
      ))}
    </>
  );

  return (
    <div className="pub">
      <PublicTopbar instituteName={instituteName} />

      <div className="adm-wrap">
        {featuresLoaded && !features.onlineAdmission ? (
          <div className="adm-inner" style={{ textAlign: 'center', padding: '48px 20px' }}>
            <h1>{t('অনলাইন ভর্তি এখন বন্ধ আছে')}</h1>
            <p>{t('ভর্তির জন্য প্রতিষ্ঠানের অফিসে যোগাযোগ করুন।')}</p>
            {phone !== '—' && <p><a href={`tel:${phone}`}>{phone}</a></p>}
          </div>
        ) : (
        <div className="adm-inner">
          <div className="adm-head">
            <h1>{t('ভর্তি ফরম')}</h1>
            <p>
              {t('Admission Application')} — {t('Session')} {info?.session || '—'}
            </p>
            <span className="adm-class-chip">
              {className}{identity.isCustomer || !identity.known ? '' : ` — ${t('আদর্শ কোচিং বিভাগ')}`}
            </span>
            {/* Red PDF download: the blank form is generated from this
                institution's own DB info (AdmissionFormPdf), so it works
                on every institution's domain. The old static PDF stays
                as a fallback link on QAP's own domain only. */}
            <div className="adm-pdf-wrap">
              <AdmissionFormPdf
                info={info}
                className={className}
                session={info?.session || ''}
                buttonLabel={t('ভর্তি ফরম PDF ডাউনলোড করুন (প্রিন্ট করে হাতে পূরণ)')}
              />
            </div>
            {identity.known && !identity.isCustomer && (
            <a className="adm-pdf-fallback" href={BLANK_FORM_URL} target="_blank" rel="noreferrer">
              {t('প্রিন্ট ভিউ (পুরনো ফরম)')}
            </a>
            )}
            <p className="adm-offline-note">
              {t('ইন্টারনেট ছাড়া ভর্তি করাতে চাইলে ফরমটি ডাউনলোড ও প্রিন্ট করে হাতে পূরণ করুন, তারপর অফিসে জমা দিন।')}
            </p>
          </div>

          <div className="adm-banner">
            <h2>{t('ভর্তি ফরম')}</h2>
            <span className="adm-banner-slogan">
              <span className="star">✦</span> {info?.slogan || '—'} <span className="star">✦</span>
              <br />
              {t('সেশন')} {info?.session || '—'}
            </span>
          </div>

          {step === 'done' ? (
            <div className="adm-card" style={{ marginTop: 18 }}>
              <div className="adm-done">
                <div className="adm-done-check" aria-hidden="true">✓</div>
                <h2>{t('আবেদন জমা হয়েছে।')}</h2>
                <p>
                  {t('আপনার ভর্তির আবেদনটি গৃহীত হয়েছে। মোট ')}
                  <b>{money(doneAmount)}</b>
                  {prorated.rule === 'office'
                    ? t(' (শুধু ভর্তি ফি) পরিশোধের তথ্য অফিস থেকে যাচাই করে ভর্তি নিশ্চিত করা হবে। এই মাসের বেতনের পরিমাণ অফিস থেকে জানিয়ে দেওয়া হবে।')
                    : t(' পরিশোধের তথ্য অফিস থেকে যাচাই করে ভর্তি নিশ্চিত করা হবে।')}
                </p>
                <p className="muted">{t('কোনো প্রয়োজনে কল করুন')} — {phone}</p>
                <div className="adm-actions">
                  <Link className="adm-next" href={`/class/${form.classKey}`}>
                    {t('← ক্লাসের পাতায় ফিরুন')}
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="adm-steps" aria-hidden="true">
                {STEPS.map((s) => (
                  <div
                    key={s.n}
                    className={`adm-step${step > s.n ? ' done' : ''}${step === s.n ? ' current' : ''}`}
                  >
                    <span className="adm-step-dot">
                      {step > s.n ? <Svg size={26}>{icCheck}</Svg> : <Svg size={24}>{s.icon}</Svg>}
                    </span>
                    <span className="adm-step-label">{t(s.label)}</span>
                  </div>
                ))}
              </div>

              <div className="adm-card">
                {err && <div className="err">{err}</div>}

                {step === 1 && (
                  <>
                    <h2 className="adm-card-title">
                      <Svg size={26}>{icPerson}</Svg> {t('শিক্ষার্থীর তথ্য')}
                    </h2>

                    <div className="adm-photo-box">
                      <label className="adm-photo-circle" style={{ cursor: 'pointer' }}>
                        {form.photo ? (
                          <img src={form.photo} alt={t('শিক্ষার্থীর ছবি')} />
                        ) : (
                          <Svg size={44}>{icCamera}</Svg>
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          style={{ display: 'none' }}
                          onChange={(e) => pickPhoto(e.target.files?.[0])}
                        />
                      </label>
                      <b>{form.photo ? t('ছবি আপলোড হয়েছে') : 'Choose Photo'}</b>
                      <p>{t('অনুমোদিত ফরম্যাট: JPG, PNG (সর্বোচ্চ ২MB)')}</p>
                      {form.photo && (
                        <button
                          type="button"
                          className="adm-photo-change"
                          onClick={() => {
                            set('photo', '');
                            setFileName('');
                          }}
                        >
                          {t('ছবি বদলান')}
                        </button>
                      )}
                      {fileName && <p className="muted">{fileName}</p>}
                    </div>

                    <div className="adm-field">
                      <label>
                        {t('শিক্ষার্থীর নাম (বাংলা)')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.studentNameBn}
                          onChange={(e) => set('studentNameBn', e.target.value)}
                          placeholder={t('বাংলায় পুরো নাম')}
                        />
                      </div>
                    </div>

                    <div className="adm-field">
                      <label>
                        Student Name (English) <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.studentNameEn}
                          onChange={(e) => set('studentNameEn', e.target.value.toUpperCase())}
                          placeholder="Full Name in English"
                          style={{ textTransform: 'uppercase' }}
                        />
                      </div>
                    </div>

                    <div className="adm-field">
                      <label>
                        {t('জন্ম তারিখ')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icCalendar}</Svg>
                        <input type="date" value={form.dob} onChange={(e) => set('dob', e.target.value)} />
                      </div>
                    </div>

                    <div className="adm-field">
                      <label>{t('বয়স')}</label>
                      <div className="adm-input">
                        <Svg>{icCalendar}</Svg>
                        <input value={age || t('স্বয়ংক্রিয় গণনা হবে')} disabled />
                      </div>
                    </div>

                    <div className="adm-field">
                      <label>
                        {t('লিঙ্গ')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <select value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                          <option value="">{t('লিঙ্গ নির্বাচন করুন')}</option>
                          <option value="ছেলে">{t('ছেলে')}</option>
                          <option value="মেয়ে">{t('মেয়ে')}</option>
                        </select>
                      </div>
                    </div>

                    {ssc ? (
                      <>
                        <div className="adm-field">
                          <label>
                            {t('প্রতিষ্ঠান')} <span className="req">*</span>
                          </label>
                          <div className="adm-radios">
                            {(['স্কুল', 'মাদরাসা'] as const).map((v) => (
                              <label key={v} className="adm-radio">
                                <input
                                  type="radio"
                                  name="institution"
                                  checked={form.institution === v}
                                  onChange={() => set('institution', v)}
                                />{' '}
                                {t(v)}
                              </label>
                            ))}
                          </div>
                        </div>
                        <div className="adm-field">
                          <label>
                            {t('বিভাগ')} <span className="req">*</span>
                          </label>
                          <div className="adm-radios">
                            {(['বিজ্ঞান', 'মানবিক'] as const).map((v) => (
                              <label key={v} className="adm-radio">
                                <input
                                  type="radio"
                                  name="section"
                                  checked={form.section === v}
                                  onChange={() => set('section', v)}
                                />{' '}
                                {t(v)}
                              </label>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="adm-field">
                        <label>
                          {t('শাখা')} <span className="req">*</span>
                        </label>
                        <div className="adm-radios">
                          {(['মাদরাসা', 'স্কুল'] as const).map((v) => (
                            <label key={v} className="adm-radio">
                              <input
                                type="radio"
                                name="stream"
                                checked={form.stream === v}
                                onChange={() => set('stream', v)}
                              />{' '}
                              {t(v)}
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="adm-field">
                      <label>
                        {t('বর্তমান প্রতিষ্ঠানের নাম')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icHome}</Svg>
                        <input
                          value={form.currentInstitution}
                          onChange={(e) => set('currentInstitution', e.target.value)}
                          placeholder={t('প্রতিষ্ঠানের নাম লিখুন')}
                        />
                      </div>
                    </div>

                    <div className="adm-field">
                      <label>{t('রক্তের গ্রুপ')}</label>
                      <div className="adm-input">
                        <Svg>{icDrop}</Svg>
                        <select value={form.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)}>
                          <option value="">{t('রক্তের গ্রুপ নির্বাচন করুন')}</option>
                          {BLOOD_GROUPS.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="adm-field">
                      <label>{t('জাতীয়তা')}</label>
                      <div className="adm-input">
                        <Svg>{icGlobe}</Svg>
                        <input
                          value={form.nationality}
                          onChange={(e) => set('nationality', e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="adm-field">
                      <label>{t('ধর্ম')}</label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <select value={form.religion} onChange={(e) => set('religion', e.target.value)}>
                          <option value="">{t('ধর্ম নির্বাচন করুন')}</option>
                          {RELIGIONS.map((r) => (
                            <option key={r} value={r}>
                              {t(r)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <h2 className="adm-card-title">
                      <Svg size={26}>{icUsers}</Svg> {t('পিতা-মাতা ও অভিভাবকের তথ্য')}
                    </h2>

                    <div className="adm-badge b-navy">{t('পিতার তথ্য')}</div>
                    <div className="adm-field">
                      <label>
                        {t('পিতার নাম (বাংলা)')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.fatherNameBn}
                          onChange={(e) => set('fatherNameBn', e.target.value)}
                          placeholder={t('বাংলায় পুরো নাম')}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>Father (English)</label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.fatherNameEn}
                          onChange={(e) => set('fatherNameEn', e.target.value.toUpperCase())}
                          placeholder="Full Name in English"
                          style={{ textTransform: 'uppercase' }}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>{t('পেশা')}</label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.fatherOccupation}
                          onChange={(e) => set('fatherOccupation', e.target.value)}
                          placeholder={t('পেশা লিখুন')}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>
                        {t('মোবাইল')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icPhone}</Svg>
                        <input
                          type="tel"
                          value={form.mobile1}
                          onChange={(e) => set('mobile1', e.target.value)}
                          placeholder="01XXXXXXXXX"
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>{t('হোয়াটসঅ্যাপ')}</label>
                      <div className="adm-input">
                        <Svg>{icPhone}</Svg>
                        <input
                          type="tel"
                          value={form.fatherWhatsapp}
                          onChange={(e) => set('fatherWhatsapp', e.target.value)}
                          placeholder={t('হোয়াটসঅ্যাপ নম্বর')}
                        />
                      </div>
                    </div>

                    <div className="adm-badge b-green">{t('মাতার তথ্য')}</div>
                    <div className="adm-field">
                      <label>
                        {t('মাতার নাম (বাংলা)')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.motherNameBn}
                          onChange={(e) => set('motherNameBn', e.target.value)}
                          placeholder={t('বাংলায় পুরো নাম')}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>Mother (English)</label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.motherNameEn}
                          onChange={(e) => set('motherNameEn', e.target.value.toUpperCase())}
                          placeholder="Full Name in English"
                          style={{ textTransform: 'uppercase' }}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>{t('পেশা')}</label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.motherOccupation}
                          onChange={(e) => set('motherOccupation', e.target.value)}
                          placeholder={t('পেশা লিখুন')}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>{t('মোবাইল')}</label>
                      <div className="adm-input">
                        <Svg>{icPhone}</Svg>
                        <input
                          type="tel"
                          value={form.mobile2}
                          onChange={(e) => set('mobile2', e.target.value)}
                          placeholder="01XXXXXXXXX"
                        />
                      </div>
                    </div>

                    <div className="adm-badge b-orange">{t('অভিভাবক (যদি প্রয়োজন)')}</div>
                    <div className="adm-field">
                      <label>{t('নাম (বাংলা)')}</label>
                      <div className="adm-input">
                        <Svg>{icPerson}</Svg>
                        <input
                          value={form.guardianName}
                          onChange={(e) => set('guardianName', e.target.value)}
                          placeholder={t('বাংলায় পুরো নাম')}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>{t('সম্পর্ক')}</label>
                      <div className="adm-input">
                        <Svg>{icUsers}</Svg>
                        <input
                          value={form.guardianRelation}
                          onChange={(e) => set('guardianRelation', e.target.value)}
                          placeholder={t('যেমন: চাচা, মামা')}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>{t('মোবাইল')}</label>
                      <div className="adm-input">
                        <Svg>{icPhone}</Svg>
                        <input
                          type="tel"
                          value={form.mobile3}
                          onChange={(e) => set('mobile3', e.target.value)}
                          placeholder="01XXXXXXXXX"
                        />
                      </div>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <h2 className="adm-card-title">
                      <Svg size={26}>{icPulse}</Svg> {t('আচরণ ও দক্ষতা')}
                    </h2>
                    {BEHAVIOR_QUESTIONS.map((q, i) => (
                      <div className="adm-q" key={q.key}>
                        <p>
                          {toBn(i + 1)}. {t(q.q)}
                        </p>
                        <div className="adm-pills">
                          {q.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              className={`adm-pill${form.behavior?.[q.key] === opt ? ' on' : ''}`}
                              onClick={() => setBehavior(q.key, opt)}
                            >
                              {t(opt)}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </>
                )}

                {step === 4 && (
                  <>
                    <h2 className="adm-card-title">
                      <Svg size={26}>{icPin}</Svg> {t('ঠিকানা ও কাগজপত্র')}
                    </h2>

                    <div className="adm-badge b-navy">{t('স্থায়ী ঠিকানা')}</div>
                    <div className="adm-field">
                      <label>
                        {t('গ্রাম / এলাকা')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icHome}</Svg>
                        <input
                          value={form.permVillage}
                          onChange={(e) => set('permVillage', e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>
                        {t('পোস্ট কোড')} <span className="req">*</span>
                      </label>
                      <div className="adm-input">
                        <Svg>{icHash}</Svg>
                        <input
                          value={form.permPostOffice}
                          onChange={(e) => set('permPostOffice', e.target.value)}
                        />
                      </div>
                    </div>
                    <DistrictUpazilaFields
                      district={form.permDistrict}
                      upazila={form.permUpazila}
                      onDistrict={(d) =>
                        setForm((f) => ({
                          ...f,
                          permDistrict: d,
                          permUpazila: '',
                          ...(sameAddress ? { curDistrict: d, curUpazila: '' } : {}),
                        }))
                      }
                      onUpazila={(u) =>
                        setForm((f) => ({
                          ...f,
                          permUpazila: u,
                          ...(sameAddress ? { curUpazila: u } : {}),
                        }))
                      }
                      districtLabel={`${t('জেলা')} *`}
                      upazilaLabel={`${t('উপজেলা / থানা')} *`}
                    />

                    <div className="adm-badge b-green">{t('বর্তমান ঠিকানা')}</div>
                    <label className="adm-check">
                      <input
                        type="checkbox"
                        checked={sameAddress}
                        onChange={(e) => toggleSameAddress(e.target.checked)}
                      />{' '}
                      {t('স্থায়ী ঠিকানার মতোই')}
                    </label>
                    {!sameAddress && (
                      <>
                        <div className="adm-field">
                          <label>{t('গ্রাম / এলাকা')}</label>
                          <div className="adm-input">
                            <Svg>{icHome}</Svg>
                            <input
                              value={form.curVillage}
                              onChange={(e) => set('curVillage', e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="adm-field">
                          <label>{t('পোস্ট কোড')}</label>
                          <div className="adm-input">
                            <Svg>{icHash}</Svg>
                            <input
                              value={form.curPostOffice}
                              onChange={(e) => set('curPostOffice', e.target.value)}
                            />
                          </div>
                        </div>
                        <DistrictUpazilaFields
                          district={form.curDistrict}
                          upazila={form.curUpazila}
                          onDistrict={(d) => setForm((f) => ({ ...f, curDistrict: d, curUpazila: '' }))}
                          onUpazila={(u) => set('curUpazila', u)}
                          districtLabel={t('জেলা')}
                          upazilaLabel={t('উপজেলা / থানা')}
                        />
                      </>
                    )}

                    <div className="adm-badge b-orange">{t('প্রয়োজনীয় কাগজপত্র')}</div>
                    <div className="adm-field">
                      <label>
                        {t('জন্মনিবন্ধন সনদের ফটোকপি')} <span className="req">*</span>
                      </label>
                      <div className="adm-file-row">
                        <label className="adm-file-btn">
                          Choose File
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            style={{ display: 'none' }}
                            onChange={(e) => pickBirthCert(e.target.files?.[0])}
                          />
                        </label>
                        <span className="adm-file-name">
                          {birthCertName || t('কোনো ফাইল নির্বাচন করা হয়নি')}
                        </span>
                      </div>
                    </div>
                    <div className="adm-field">
                      <label>
                        {t('শিক্ষার্থীর পাসপোর্ট সাইজ ছবি')} <span className="req">*</span>
                      </label>
                      <div className="adm-file-row">
                        <label className="adm-file-btn">
                          Choose File
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            style={{ display: 'none' }}
                            onChange={(e) => pickPassportPhoto(e.target.files?.[0])}
                          />
                        </label>
                        <span className="adm-file-name">
                          {passportPhotoName || t('কোনো ফাইল নির্বাচন করা হয়নি')}
                        </span>
                      </div>
                    </div>

                    <label className="adm-decl-box">
                      <input
                        type="checkbox"
                        checked={form.declaration}
                        onChange={(e) => set('declaration', e.target.checked)}
                      />
                      <span>
                        {t('আমি ঘোষণা করছি যে, উপরের সকল তথ্য সত্য ও সঠিক। ভুল তথ্য প্রদান করলে প্রতিষ্ঠান কর্তৃপক্ষ ভর্তি বাতিল করার অধিকার সংরক্ষণ করে।')}
                      </span>
                    </label>
                  </>
                )}

                {step === 5 && (
                  <>
                    <h2 className="adm-card-title">
                      <Svg size={26}>{icWallet}</Svg> {t('পেমেন্ট')}
                    </h2>
                    <div className="adm-summary">
                      <div className="adm-sum-row">
                        <span>{t('ভর্তি ফি')}</span>
                        <b>{money(formFee)}</b>
                      </div>
                      {prorated.rule === 'office' ? (
                        <div className="adm-sum-row">
                          <span>
                            {t('এক মাসের ফি')} ({className})
                          </span>
                          <b>{t('অফিস নির্ধারণ করবে')}</b>
                        </div>
                      ) : (
                        <div className="adm-sum-row">
                          <span>
                            {t('এক মাসের ফি')} ({className})
                            {prorated.rule === 'reduced' && (
                              <>
                                {' '}
                                <s className="muted">{money(monthlyFeeFull)}</s>
                              </>
                            )}
                          </span>
                          <b>{money(monthlyFee)}</b>
                        </div>
                      )}
                      <div className="adm-sum-row adm-sum-total">
                        <span>{t('মোট')}</span>
                        <b>{money(total)}</b>
                      </div>
                    </div>
                    {prorated.rule === 'reduced' && (
                      <p className="adm-pay-note">
                        {t('এই মাসের {from}–{to} তারিখে আবেদন করায় এই মাসের বেতনে {off}% কম — {pct}% প্রযোজ্য। পরের মাস থেকে পুরো বেতন।', {
                          from: toBn(prorationCfg.reducedFromDay),
                          to: toBn(prorationCfg.officeFromDay - 1),
                          off: toBn(100 - prorationCfg.percent),
                          pct: toBn(prorationCfg.percent),
                        })}
                      </p>
                    )}
                    {prorated.rule === 'office' && (
                      <p className="adm-pay-note">
                        {t('{day} তারিখের পরে আবেদন করায় এই মাসের বেতন অফিস নির্ধারণ করবে। এখন শুধু ভর্তি ফি {fee} দিতে হবে — অফিস থেকে বেতনের পরিমাণ জানিয়ে দেওয়া হবে।', {
                          day: toBn(prorationCfg.officeFromDay - 1),
                          fee: money(formFee),
                        })}
                      </p>
                    )}

                    <div className="adm-field">
                      <label>{t('পেমেন্টের মাধ্যম')}</label>
                      <div className="adm-pills">
                        {(['বিকাশ', 'নগদ', 'অফিসে নগদ'] as const).map((v) => (
                          <button
                            key={v}
                            type="button"
                            className={`adm-pill${form.paymentMethod === v ? ' on' : ''}`}
                            onClick={() => set('paymentMethod', v)}
                          >
                            {t(v)}
                          </button>
                        ))}
                      </div>
                    </div>

                    {(form.paymentMethod === 'বিকাশ' || form.paymentMethod === 'নগদ') && (
                      <>
                        <button type="button" className="adm-send-box" onClick={copyNumber}>
                          <b>bKash / Nagad — Send Money</b>
                          <span className="num">{phoneDisplayBn(sendNumber) || '—'}</span>
                          <span className="hint">
                            {copied ? t('নম্বরটি কপি হয়েছে ✓') : t('নম্বরটি কপি করতে চাপ দিন')}
                          </span>
                        </button>
                        <div className="adm-field">
                          <label>
                            Transaction ID (TrxID) <span className="req">*</span>
                          </label>
                          <div className="adm-input">
                            <Svg>{icHash}</Svg>
                            <input
                              value={form.trxId}
                              onChange={(e) => set('trxId', e.target.value)}
                              placeholder={t('ট্রানজেকশন আইডি লিখুন')}
                            />
                          </div>
                        </div>
                      </>
                    )}
                    {form.paymentMethod === 'অফিসে নগদ' && (
                      <p className="adm-pay-note">
                        {t('অফিসে এসে নগদে টাকা জমা দিন — ভর্তি নিশ্চিত হবে টাকা জমা দেওয়ার পর।')}
                      </p>
                    )}
                    <p className="adm-pay-note" style={{ background: '#fff', borderColor: '#e7d9a8', color: '#5b6b82' }}>
                      {t('অফিসে নগদেও জমা দেওয়া যাবে।')}
                    </p>
                  </>
                )}
              </div>

              <div className="adm-actions">
                {step > 1 && (
                  <button type="button" className="adm-back" onClick={goBack}>
                    {t('‹ পেছনে')}
                  </button>
                )}
                {step < 4 && (
                  <button type="button" className="adm-next" onClick={goNext}>
                    {t('পরবর্তী ›')}
                  </button>
                )}
                {step === 4 && (
                  <button type="button" className="adm-next" onClick={openPreview}>
                    Preview <Svg size={20}>{icEye}</Svg>
                  </button>
                )}
                {step === 5 && (
                  <button type="button" className="adm-submit" onClick={submit} disabled={sending}>
                    {sending ? t('জমা দেওয়া হচ্ছে…') : t('জমা দিন')}
                  </button>
                )}
              </div>
              <p className="adm-foot-note">
                <span className="fn-check" aria-hidden="true">✓</span>
                {t('সাবমিট করার পূর্বে তথ্যগুলো পুনরায় চেক করুন।')}
              </p>
            </>
          )}
        </div>
        )}
      </div>

      {showPreview && (
        <div className="adm-modal-back" onClick={() => setShowPreview(false)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{t('আবেদনের বিবরণ')}</h2>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              {t('জমা দেওয়ার আগে তথ্যগুলো যাচাই করুন।')}
            </p>
            {previewRows(t('শিক্ষার্থীর তথ্য'), [
              [t('নাম (বাংলা)'), form.studentNameBn],
              ['Student Name (English)', form.studentNameEn],
              [t('জন্ম তারিখ'), form.dob],
              [t('বয়স'), age],
              [t('লিঙ্গ'), form.gender],
              [ssc ? t('প্রতিষ্ঠান / বিভাগ') : t('শাখা'), streamLabel],
              [t('বর্তমান প্রতিষ্ঠানের নাম'), form.currentInstitution],
              [t('রক্তের গ্রুপ'), form.bloodGroup],
              [t('জাতীয়তা'), form.nationality],
              [t('ধর্ম'), form.religion],
              [t('শ্রেণি'), className],
            ])}
            {previewRows(t('পিতা-মাতা ও অভিভাবক'), [
              [t('পিতার নাম'), form.fatherNameBn],
              [t('পিতা (English)'), form.fatherNameEn],
              [t('পিতার পেশা'), form.fatherOccupation],
              [t('পিতার মোবাইল'), form.mobile1],
              [t('পিতার হোয়াটসঅ্যাপ'), form.fatherWhatsapp],
              [t('মাতার নাম'), form.motherNameBn],
              [t('মাতা (English)'), form.motherNameEn],
              [t('মাতার পেশা'), form.motherOccupation],
              [t('মাতার মোবাইল'), form.mobile2],
              [t('অভিভাবকের নাম'), form.guardianName],
              [t('সম্পর্ক'), form.guardianRelation],
              [t('অভিভাবকের মোবাইল'), form.mobile3],
            ])}
            {previewRows(
              t('আচরণ ও দক্ষতা'),
              BEHAVIOR_QUESTIONS.map(
                (qq) => [t(qq.q), form.behavior?.[qq.key] || ''] as [string, string],
              ),
            )}
            {previewRows(t('ঠিকানা ও কাগজপত্র'), [
              [t('স্থায়ী ঠিকানা'), `${form.permVillage}, ${t('পোস্ট কোড')} ${form.permPostOffice}, ${form.permUpazila}, ${form.permDistrict}`],
              [
                t('বর্তমান ঠিকানা'),
                sameAddress
                  ? t('স্থায়ী ঠিকানার মতোই')
                  : `${form.curVillage}, ${t('পোস্ট কোড')} ${form.curPostOffice}, ${form.curUpazila}, ${form.curDistrict}`,
              ],
              [t('জন্মনিবন্ধন সনদ'), birthCertName || t('আপলোড হয়েছে')],
              [t('পাসপোর্ট সাইজ ছবি'), passportPhotoName || t('আপলোড হয়েছে')],
            ])}
            <div className="adm-actions">
              <button type="button" className="adm-back" onClick={() => setShowPreview(false)}>
                {t('✕ বন্ধ করুন')}
              </button>
              <button
                type="button"
                className="adm-next"
                onClick={() => {
                  setShowPreview(false);
                  setStep(5);
                }}
              >
                {t('পেমেন্টে যান ›')}
              </button>
            </div>
          </div>
        </div>
      )}

      <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />
    </div>
  );
}

export default function AdmissionPage() {
  const { t } = useLang();
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>{t('লোড হচ্ছে…')}</p>}>
      <AdmissionPageInner />
    </Suspense>
  );
}
