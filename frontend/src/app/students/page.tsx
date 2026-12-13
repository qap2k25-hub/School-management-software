'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, type Student } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { adminDivisionByKey, ADMIN_DIVISIONS } from '@/lib/divisions';
import {
  AdmissionHeadAmountRows,
  AdmissionSummaryRows,
  admTotal,
  type AdmHeadRow,
} from '@/components/AdmissionFee';
import type { AdmissionSummary } from '@/lib/api';
import { DistrictUpazilaFields } from '@/components/DistrictUpazilaFields';
import { toBn, todayStr } from '@/lib/utils';
import { useDivisionClasses } from '@/lib/useClasses';

interface StudentForm {
  name: string;
  className: string;
  roll: string;
  mobile: string;
  monthlyFee: number | string;
  admissionDate: string;
  admissionMonthFee: number | ''; // pro-rated fee owed for the admission month only ('' = not set → full monthly fee)
  // Per-student fee overrides (2026-12-08): '' = class default; waived =
  // the student never pays that fee (coaching exam/sheet fees only).
  examFeeOverride: number | '';
  examFeeWaived: boolean;
  sheetFeeOverride: number | '';
  sheetFeeWaived: boolean;
  waivedMonths: string[]; // principal-waived tuition months ["2026-01", …] (madrasa/core)
  status: string;
  division: string; // গ্রুপ: Science | Arts | Commerce | ''
  shift: string; // শিফট: সকাল | বিকেল | ''
  section: string; // সেকশন: ক | খ | গ | ঘ | ''
  sessionYear: string; // সেশন: '2026' | ''
  program: string;
  course: string;
  institution: string;
  dob: string;
  // Admission-form fields (paper ভর্তির আবেদন ফরম) — the manual add uses
  // the same fields as the online form.
  nameEn: string;
  fatherName: string;
  fatherNameEn: string;
  motherName: string;
  motherNameEn: string;
  guardianName: string;
  guardianRelation: string;
  permVillage: string;
  permPostOffice: string;
  permUpazila: string;
  permDistrict: string;
  curVillage: string;
  curPostOffice: string;
  curUpazila: string;
  curDistrict: string;
  prevInstitution: string;
  prevClass: string;
  nationality: string;
  religion: string;
  mobile2: string;
  mobile2Relation: string;
  mobile3: string;
  mobile3Relation: string;
  photo: string;
}

const empty: StudentForm = {
  name: '',
  className: 'Five',
  roll: '',
  mobile: '',
  monthlyFee: 0, // filled from DB FeeSetup when the form opens
  admissionDate: todayStr(),
  admissionMonthFee: 0,
  examFeeOverride: '',
  examFeeWaived: false,
  sheetFeeOverride: '',
  sheetFeeWaived: false,
  waivedMonths: [],
  status: 'সক্রিয়',
  division: '', // 5–8 has no division; the admin picks Science/Arts for 9–10
  shift: '',
  section: '',
  sessionYear: String(new Date().getFullYear()),
  program: 'Adarsha Coaching',
  course: '',
  institution: 'Madrasa',
  dob: '',
  nameEn: '',
  fatherName: '',
  fatherNameEn: '',
  motherName: '',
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
  prevInstitution: '',
  prevClass: '',
  nationality: 'বাংলাদেশী',
  religion: '',
  mobile2: '',
  mobile2Relation: '',
  mobile3: '',
  mobile3Relation: '',
  photo: '',
};

// Pro-rated admission-month fee (user rule, 2026-12-07): 1st–10th full,
// 11th–20th 70%, 21st+ the office decides (the full fee is the starting
// point the admin adjusts). Same rule as the online form / server.
const suggestedAdmissionFee = (dateStr: string, fee: number) => {
  const day = parseInt((dateStr || '').slice(8, 10), 10);
  if (!day || day < 11) return fee;
  if (day < 21) return Math.round(fee * 0.7);
  return fee;
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

// Admin student list (2026-12-08, approved mockup v3): each row shows the
// student's circular profile photo ABOVE the ID. No uploaded photo → the
// initial letter on a deterministic colour (same palette as the mockup).
const AVATAR_COLORS = ['#087868', '#0b3d5c', '#2563eb', '#7c3aed', '#d97706', '#db2777', '#16a34a'];
const avatarColor = (s: Student) => {
  const key = s.uniqueId || s.name || '';
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

// Student-list fields (2026-12-13, approved mockup): শিফট/সেকশন/গ্রুপ/
// অবস্থা/সেশন. Group is stored in the existing `division` column
// (Science/Arts, now also Commerce); অবস্থা is `status`.
const SECTION_OPTIONS = ['ক', 'খ', 'গ', 'ঘ'];
const SHIFT_OPTIONS = ['সকাল', 'বিকেল'];
const GROUP_OPTIONS: { value: string; label: string }[] = [
  { value: 'Science', label: 'বিজ্ঞান' },
  { value: 'Arts', label: 'মানবিক' },
  { value: 'Commerce', label: 'ব্যবসায় শিক্ষা' },
];
const groupLabel = (division: string) =>
  GROUP_OPTIONS.find((g) => g.value === division)?.label || '';
const sessionOptions = () => {
  const y = new Date().getFullYear();
  return [y - 2, y - 1, y, y + 1, y + 2].map(String);
};

function StudentsPageInner() {
  const { bootstrap } = useBootstrap();
  const { t } = useLang();
  const fmt = useFmt();
  // Division scope (Phase 1, 2026-12-04): ?division=<key> shows only that
  // division's students (program === the division's program value). Without
  // the param, the page behaves exactly as before (all students).
  const router = useRouter();
  const searchParams = useSearchParams();
  const division = adminDivisionByKey(searchParams.get('division'));
  // 'Add New Student' sub-menu (Rakibul, 2026-12-13) links here with
  // ?add=1: the add form opens directly. The param stays while the
  // form is open (sidebar highlight) and is removed when it closes.
  const addParam = searchParams.get('add') === '1';
  // DB class list of the selected division (2026-12-13).
  const { names: classNames, labelBn } = useDivisionClasses(division?.key);
  const [list, setList] = useState<Student[]>([]);
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('');
  const [sectionF, setSectionF] = useState('');
  const [shiftF, setShiftF] = useState('');
  const [groupF, setGroupF] = useState('');
  // Mockup default: অবস্থা = সক্রিয় (inactive students stay one tap
  // away under সব অবস্থা/নিষ্ক্রিয়). সেশন defaults to সব সেশন instead of
  // the mockup's ২০২৬ so existing students (session not set yet)
  // don't vanish from the list.
  const [statusF, setStatusF] = useState('সক্রিয়');
  const [sessionF, setSessionF] = useState('');
  const [form, setForm] = useState<StudentForm | null>(null);
  // বর্তমান ঠিকানা স্থায়ী ঠিকানার মতোই (Rakibul, 2026-12-13): when
  // ticked, present address mirrors permanent and its fields disable.
  const [sameAddress, setSameAddress] = useState(false);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  // Monthly-fee auto-fill (Rakibul, 2026-12-13): the field fills from
  // Fee Setup for the selected division+class and stays editable (a
  // reduction on the principal's approval). A manual edit is never
  // overwritten by unrelated re-renders or a late bootstrap load —
  // only a class/division change re-fills it (expected behaviour).
  const feeTouchedRef = useRef(false);
  // Admission one-time fee heads (2026-12-13, mockup 02): new student
  // auto-loads the setup heads for division+class (amounts editable
  // for a discount); edit loads the student's own charge snapshot.
  const [admHeads, setAdmHeads] = useState<AdmHeadRow[]>([]);
  const [admState, setAdmState] = useState<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle');
  const [admCharge, setAdmCharge] = useState<AdmissionSummary | null>(null);
  const [admOriginal, setAdmOriginal] = useState('');
  const admSeq = useRef(0);
  const formPanelRef = useRef<HTMLDivElement | null>(null);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErr(t('ছবি ১ MB-এর বেশি হতে পারবে না।'));
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setForm((f) => (f ? { ...f, photo: dataUrl } : f));
      setFileName(file.name);
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  // Request-sequence guard + status-unfiltered fetch (2026-12-13 bug:
  // "সব অবস্থা" showed 34 instead of 36). Status is filtered client-side
  // in `shown` below, so the fetch must not pre-filter by status — and
  // a slower earlier response must never overwrite a newer filter's
  // list, or the total disagrees with the selected filters.
  const loadSeq = useRef(0);
  const load = async () => {
    const seq = ++loadSeq.current;
    const params = new URLSearchParams({
      q, className: cls, section: sectionF, shift: shiftF,
      group: groupF, status: '', sessionYear: sessionF,
    });
    const r = await api.get<Student[]>('/api/students?' + params.toString());
    if (seq !== loadSeq.current) return;
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cls, sectionF, shiftF, groupF, statusF, sessionF]);

  // Fee Setup amount for a division+class (DB data via bootstrap).
  // Keyed by the form's program, which is auto-set from the selected
  // division (no Program dropdown in the form since 2026-12-13).
  const divisionKeyForProgram = (program: string) =>
    ADMIN_DIVISIONS.find((d) => d.program === program)?.key || division?.key || 'coaching';
  const feeFor = (c: string, program?: string) => {
    const key = program ? divisionKeyForProgram(program) : division?.key || 'coaching';
    return (bootstrap?.feeSetupByDivision?.[key] || bootstrap?.feeSetup || {})[c] ?? 0;
  };

  // Bootstrap arriving after the new-student form opened (slow first
  // load): fill the monthly fee + admission-month proration once,
  // unless the admin already typed a fee by hand.
  useEffect(() => {
    if (!bootstrap || !form || editRow || feeTouchedRef.current) return;
    const fee = feeFor(form.className, form.program);
    if (Number(form.monthlyFee) === fee) return;
    setForm((f) =>
      f
        ? { ...f, monthlyFee: fee, admissionMonthFee: suggestedAdmissionFee(f.admissionDate, fee) }
        : f,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootstrap]);

  // DB class list arriving after the form opened: if the form's class
  // is not a class of this division (fallback 'Five' in madrasa), move
  // to the division's first class and re-fill the fee for it.
  useEffect(() => {
    if (!form || editRow || !classNames.length || classNames.includes(form.className)) return;
    const firstClass = classNames[0];
    const fee = feeFor(firstClass, form.program);
    feeTouchedRef.current = false;
    setForm((f) =>
      f
        ? {
            ...f,
            className: firstClass,
            monthlyFee: fee,
            admissionMonthFee: suggestedAdmissionFee(f.admissionDate, fee),
          }
        : f,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classNames]);

  // Admission heads for a NEW student: auto-load the setup heads when
  // division (program) or class changes. Amount edits survive every
  // other field change; a class/division change reloads the defaults.
  // Empty/error never blocks admission (note shown in the form).
  const formProgram = form?.program;
  const formClassName = form?.className;
  useEffect(() => {
    if (!formProgram || !formClassName || editRow) return;
    const seq = ++admSeq.current;
    setAdmState('loading');
    api
      .getAdmissionFeeHeads(divisionKeyForProgram(formProgram), formClassName)
      .then((r) => {
        if (seq !== admSeq.current) return;
        if (!r.ok) {
          setAdmHeads([]);
          setAdmState('error');
          return;
        }
        const heads = (r.data.heads || [])
          .filter((h) => h.active !== false)
          .map((h) => ({ nameBn: h.nameBn || '', nameEn: h.nameEn || '', amount: Number(h.amount) || 0 }));
        setAdmHeads(heads);
        setAdmState(heads.length && admTotal(heads) > 0 ? 'ready' : 'empty');
      })
      .catch(() => {
        if (seq !== admSeq.current) return;
        setAdmHeads([]);
        setAdmState('error');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formProgram, formClassName, editRow]);

  // Edit form, no charge yet: pull the setup defaults in so the admin
  // can add a charge to an existing student (saved with the student).
  const loadAdmDefaults = async () => {
    if (!form) return;
    const seq = ++admSeq.current;
    setAdmState('loading');
    const r = await api.getAdmissionFeeHeads(divisionKeyForProgram(form.program), form.className);
    if (seq !== admSeq.current) return;
    if (!r.ok) {
      setAdmState('error');
      return;
    }
    const heads = (r.data.heads || [])
      .filter((h) => h.active !== false)
      .map((h) => ({ nameBn: h.nameBn || '', nameEn: h.nameEn || '', amount: Number(h.amount) || 0 }));
    setAdmHeads(heads);
    setAdmState(heads.length && admTotal(heads) > 0 ? 'ready' : 'empty');
  };

  // Division scope + the new list filters. The server filters too;
  // filtering again here keeps the page correct on a preview whose
  // /api still proxies to the older production backend.
  const shown = list.filter((s) =>
    (!division || s.program === division.program) &&
    (!sectionF || (s.section || '') === sectionF) &&
    (!shiftF || (s.shift || '') === shiftF) &&
    (!groupF || s.division === groupF) &&
    (!statusF || s.status === statusF) &&
    (!sessionF || (s.sessionYear || '') === sessionF),
  );

  // Close the form; if it was opened via the 'Add New Student'
  // sub-menu (?add=1), drop that param so the URL is the plain list
  // again and the sidebar highlight returns to Student List.
  const closeForm = () => {
    setForm(null);
    setEditRow(null);
    if (addParam) {
      router.replace(division ? `/students?division=${division.key}` : '/students', { scroll: false });
    }
  };

  const save = async () => {
    if (!form) return;
    setErr('');
    setMsg('');
    // Fee Exceptions (exam/sheet overrides) are coaching-only
    // (Rakibul, 2026-12-13: not needed for madrasa). When the section
    // is hidden the override fields are OMITTED from the payload, so
    // saving never wipes a stored override (backend patches only
    // fields that are present; create defaults them to null/false).
    const showFeeExceptions = divisionKeyForProgram(form.program) === 'coaching';
    // Admission Month Fee (pro-rated first month) is coaching-only too
    // (Rakibul, 2026-12-13): hidden for madrasa/quran/computer and
    // OMITTED from the payload there — create stores null (= full
    // monthly fee in the ledger), edit preserves any stored value.
    const { examFeeOverride, examFeeWaived, sheetFeeOverride, sheetFeeWaived, admissionMonthFee, waivedMonths, ...formRest } = form;
    const body = {
      ...formRest,
      ...(showFeeExceptions
        ? {
            examFeeOverride: examFeeOverride === '' ? null : Number(examFeeOverride),
            examFeeWaived,
            sheetFeeOverride: sheetFeeOverride === '' ? null : Number(sheetFeeOverride),
            sheetFeeWaived,
            admissionMonthFee: admissionMonthFee === '' ? null : Number(admissionMonthFee),
          }
        : { waivedMonths }),
      // Division context for the backend auto-set of program /
      // institution on create (the form no longer asks for them).
      divisionKey: division?.key || '',
      monthlyFee: Number(form.monthlyFee),
      roll: String(form.roll),
      // New student: snapshot the (possibly discounted) admission
      // heads; the backend stores a charge only when the sum is > 0.
      ...(editRow
        ? {}
        : {
            admissionHeads: admHeads.map((h) => ({
              nameBn: h.nameBn,
              nameEn: h.nameEn,
              amount: Number(h.amount) || 0,
            })),
          }),
    };
    const r = editRow
      ? await api.put<{ row: number; uniqueId?: string }>('/api/students/' + editRow, body)
      : await api.post<{ row: number; uniqueId?: string }>('/api/students', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    // Edit: also save the admission charge when it changed. A charge
    // failure never undoes/blocks the student save — it is surfaced
    // clearly and the form stays open so the admin can retry.
    if (editRow) {
      const heads = admHeads.map((h) => ({
        nameBn: h.nameBn,
        nameEn: h.nameEn,
        amount: Number(h.amount) || 0,
      }));
      if (JSON.stringify(heads) !== admOriginal) {
        const cr = await api.saveStudentAdmissionCharge(editRow, heads);
        if (!cr.ok) {
          setMsg(t('আপডেট হয়েছে।'));
          setErr(t('ছাত্র সংরক্ষিত হয়েছে, কিন্তু ভর্তির ফি সংরক্ষণ করা যায়নি: {error}', { error: cr.error }));
          load();
          return;
        }
      }
    }
    setMsg(editRow ? t('আপডেট হয়েছে।') : t('ছাত্র যোগ হয়েছে। Unique ID: {id}', { id: r.data.uniqueId || '' }));
    closeForm();
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই ছাত্রকে মুছবেন?'))) return;
    const r = await api.del<{ deleted?: boolean; madeInactive?: boolean; message?: string }>('/api/students/' + row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(r.data?.message || t('মোছা হয়েছে।'));
    load();
  };

  const openNewForm = () => {
    const firstClass = classNames[0] || 'Five';
    const program = division ? division.program : empty.program;
    const fee = feeFor(firstClass, program);
    feeTouchedRef.current = false;
    setSameAddress(false);
    admSeq.current++;
    setAdmHeads([]);
    setAdmCharge(null);
    setAdmOriginal('');
    setAdmState('idle');
    setForm({
      ...empty,
      className: firstClass,
      monthlyFee: fee,
      admissionMonthFee: suggestedAdmissionFee(todayStr(), fee),
      program,
      // Institution Type dropdown removed (2026-12-13): auto-set from
      // the division — madrasa/quran students are Madrasa; other
      // divisions keep the previous form default.
      institution:
        division?.key === 'madrasa' || division?.key === 'quran' ? 'Madrasa' : empty.institution,
    });
    setEditRow(null);
  };

  // ?add=1 (Add New Student sub-menu): open the add form directly for
  // the selected division, and scroll it into view (on a phone it sits
  // below the filters). Runs when the param appears — direct load,
  // refresh, or tapping the sub-menu from another page / while editing
  // (the edit form is replaced by a fresh add form). An already-open
  // add form is left untouched so typed data is never wiped.
  useEffect(() => {
    if (!addParam) return;
    if (!form || editRow) openNewForm();
    const id = setTimeout(() => {
      formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addParam]);

  const statusBadge = (s: Student) => (
    <span className={'student-status-badge ' + (s.status === 'নিষ্ক্রিয়' ? 'inactive' : 'active')}>
      {t(s.status === 'নিষ্ক্রিয়' ? 'নিষ্ক্রিয়' : 'সক্রিয়')}
    </span>
  );
  const shiftCell = (s: Student) =>
    s.shift ? (
      <>
        <span className={'student-shift-dot ' + (s.shift === 'বিকেল' ? 'afternoon' : 'morning')} />
        {t(s.shift)}
      </>
    ) : (
      '—'
    );
  const editStudent = (s: Student) => {
    feeTouchedRef.current = true; // the student's own fee — never auto-overwritten
    // Same-address checkbox starts ticked when the stored present
    // address equals the permanent one (all four, non-empty).
    setSameAddress(
      !!s.permVillage && !!s.permPostOffice && !!s.permDistrict && !!s.permUpazila &&
        s.curVillage === s.permVillage && s.curPostOffice === s.permPostOffice &&
        s.curDistrict === s.permDistrict && s.curUpazila === s.permUpazila,
    );
    setForm({
      ...empty, ...s,
      shift: s.shift || '', section: s.section || '', sessionYear: s.sessionYear || '',
      monthlyFee: s.monthlyFee, admissionMonthFee: s.admissionMonthFee ?? '',
      examFeeOverride: s.examFeeOverride ?? '', sheetFeeOverride: s.sheetFeeOverride ?? '',
      waivedMonths: s.waivedMonths || [],
    });
    setEditRow(s.row);
    // Load the student's admission charge snapshot (existing students
    // have none until one is added here — never auto-created). A load
    // failure (e.g. preview backend) shows a note, never blocks saving.
    const seq = ++admSeq.current;
    setAdmHeads([]);
    setAdmCharge(null);
    setAdmOriginal('[]');
    setAdmState('loading');
    api
      .getStudentAdmissionCharge(s.row)
      .then((r) => {
        if (seq !== admSeq.current) return;
        if (!r.ok) {
          setAdmState('error');
          return;
        }
        if (r.data.charge) {
          const heads = (r.data.charge.heads || []).map((h) => ({
            nameBn: h.nameBn || '',
            nameEn: h.nameEn || '',
            amount: Number(h.amount) || 0,
          }));
          setAdmHeads(heads);
          setAdmOriginal(JSON.stringify(heads));
          setAdmCharge({
            total: Number(r.data.charge.total) || admTotal(heads),
            paid: Number(r.data.paid) || 0,
            due: Number(r.data.due) || 0,
            heads,
          });
          setAdmState('ready');
        } else {
          setAdmState('empty');
        }
      })
      .catch(() => {
        if (seq === admSeq.current) setAdmState('error');
      });
  };

  return (
    <div>
      <div className="student-list-head">
        <h1 style={{ fontSize: 19 }}>
          {t('ছাত্রছাত্রী')}
          {division ? ` — ${t(division.label)}` : ''}
        </h1>
        <button className="btn student-new-btn-head" onClick={openNewForm}>
          {t('＋ নতুন ছাত্র')}
        </button>
      </div>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="panel">
        <div className="student-filters">
          <div className="student-filters-search">
            <label>{t('খুঁজুন (নাম/রোল/ID)')}</label>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('নাম, রোল বা ID লিখুন')} />
          </div>
          <div>
            <label>{t('শ্রেণি')}</label>
            <select value={cls} onChange={(e) => setCls(e.target.value)}>
              <option value="">{t('সব শ্রেণি')}</option>
              {classNames.map((c) => (
                <option key={c} value={c}>
                  {fmt.classLabel(c, labelBn(c))}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>{t('সেকশন')}</label>
            <select value={sectionF} onChange={(e) => setSectionF(e.target.value)}>
              <option value="">{t('সব সেকশন')}</option>
              {SECTION_OPTIONS.map((v) => (
                <option key={v} value={v}>{fmt.section(v)}</option>
              ))}
            </select>
          </div>
          <div>
            <label>{t('শিফট')}</label>
            <select value={shiftF} onChange={(e) => setShiftF(e.target.value)}>
              <option value="">{t('সব শিফট')}</option>
              {SHIFT_OPTIONS.map((v) => (
                <option key={v} value={v}>{t(v)}</option>
              ))}
            </select>
          </div>
          <div>
            <label>{t('গ্রুপ')}</label>
            <select value={groupF} onChange={(e) => setGroupF(e.target.value)}>
              <option value="">{t('সব গ্রুপ')}</option>
              {GROUP_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>{t(g.label)}</option>
              ))}
            </select>
          </div>
          <div>
            <label>{t('অবস্থা')}</label>
            <select value={statusF} onChange={(e) => setStatusF(e.target.value)}>
              <option value="">{t('সব অবস্থা')}</option>
              <option value="সক্রিয়">{t('সক্রিয়')}</option>
              <option value="নিষ্ক্রিয়">{t('নিষ্ক্রিয়')}</option>
            </select>
          </div>
          <div>
            <label>{t('সেশন')}</label>
            <select value={sessionF} onChange={(e) => setSessionF(e.target.value)}>
              <option value="">{t('সব সেশন')}</option>
              {sessionOptions().map((y) => (
                <option key={y} value={y}>{fmt.num(y)}</option>
              ))}
            </select>
          </div>
          <div className="student-filters-total">
            {t('মোট {n} জন ছাত্র', { n: fmt.num(shown.length) })}
          </div>
        </div>
        <button className="btn student-new-btn-mobile" onClick={openNewForm}>
          {t('＋ নতুন ছাত্র')}
        </button>
      </div>
      {form && (
        <div className="panel" ref={formPanelRef}>
          <h2>{editRow ? t('ছাত্র সম্পাদনা') : t('নতুন ছাত্র')}</h2>
          <div className="row">
            <div>
              <label>{t('নাম (বাংলা)')} *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>{t('নাম (ইংরেজিতে)')}</label>
              <input
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value.toUpperCase() })}
                style={{ textTransform: 'uppercase' }}
              />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('শ্রেণি')}</label>
              <select
                value={form.className}
                onChange={(e) => {
                  // Class change re-fills the monthly fee from Fee
                  // Setup (even over a manual edit) + proration.
                  const fee = feeFor(e.target.value, form.program);
                  feeTouchedRef.current = false;
                  const isJunior = !['Nine', 'Ten'].includes(e.target.value);
                  setForm({
                    ...form,
                    className: e.target.value,
                    monthlyFee: fee,
                    admissionMonthFee: suggestedAdmissionFee(form.admissionDate, fee),
                    // 5–8 has no division (Science/Arts is 9–10 only).
                    division: isJunior ? '' : form.division,
                  });
                }}
              >
                {classNames.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('রোল')}</label>
              <input value={form.roll} onChange={(e) => setForm({ ...form, roll: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('সেকশন')}</label>
              <select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
                <option value="">{t('— (সেট করা নেই)')}</option>
                {SECTION_OPTIONS.map((v) => (
                  <option key={v} value={v}>{fmt.section(v)}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('শিফট')}</label>
              <select value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })}>
                <option value="">{t('— (সেট করা নেই)')}</option>
                {SHIFT_OPTIONS.map((v) => (
                  <option key={v} value={v}>{t(v)}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('গ্রুপ')}</label>
              <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })}>
                <option value="">{t('— (পঞ্চম–অষ্টম শ্রেণিতে বিভাগ নেই)')}</option>
                {GROUP_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>{t(g.label)}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('সেশন')}</label>
              <select value={form.sessionYear} onChange={(e) => setForm({ ...form, sessionYear: e.target.value })}>
                <option value="">{t('— (সেট করা নেই)')}</option>
                {sessionOptions().map((y) => (
                  <option key={y} value={y}>{fmt.num(y)}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('পিতার নাম (বাংলায়)')}</label>
              <input value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} />
            </div>
            <div>
              <label>{t('পিতার নাম (ইংরেজিতে)')}</label>
              <input
                value={form.fatherNameEn}
                onChange={(e) => setForm({ ...form, fatherNameEn: e.target.value.toUpperCase() })}
                style={{ textTransform: 'uppercase' }}
              />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('মাতার নাম (বাংলায়)')}</label>
              <input value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} />
            </div>
            <div>
              <label>{t('মাতার নাম (ইংরেজিতে)')}</label>
              <input
                value={form.motherNameEn}
                onChange={(e) => setForm({ ...form, motherNameEn: e.target.value.toUpperCase() })}
                style={{ textTransform: 'uppercase' }}
              />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('অভিভাবকের নাম')}</label>
              <input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
            </div>
            <div>
              <label>{t('অভিভাবকের সাথে সম্পর্ক')}</label>
              <input value={form.guardianRelation} onChange={(e) => setForm({ ...form, guardianRelation: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('মোবাইল')}</label>
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            </div>
            <div>
              <label>{t('মাসিক ফি')}</label>
              <input
                type="number"
                value={form.monthlyFee}
                onChange={(e) => {
                  // Manual edit (e.g. reduction): kept as typed, and
                  // the admission-month proration follows the new fee.
                  feeTouchedRef.current = true;
                  const fee = Number(e.target.value) || 0;
                  setForm({
                    ...form,
                    monthlyFee: e.target.value,
                    admissionMonthFee: suggestedAdmissionFee(form.admissionDate, fee),
                  });
                }}
              />
            </div>
            <div>
              <label>{t('ভর্তির তারিখ')}</label>
              <input
                type="date"
                value={form.admissionDate}
                onChange={(e) =>
                  setForm({
                    ...form,
                    admissionDate: e.target.value,
                    admissionMonthFee: suggestedAdmissionFee(e.target.value, Number(form.monthlyFee) || 0),
                  })
                }
              />
            </div>
          </div>
          {/* Admission Month Fee + proration note: coaching division
              ONLY (Rakibul, 2026-12-13) — madrasa/quran/computer pay
              the full monthly fee from the admission month. */}
          {divisionKeyForProgram(form.program) === 'coaching' && (
          <div className="row">
            <div>
              <label>{t('ভর্তির মাসের বেতন')}</label>
              <input
                type="number"
                value={form.admissionMonthFee}
                onChange={(e) => setForm({ ...form, admissionMonthFee: e.target.value === '' ? '' : Number(e.target.value) })}
                placeholder={t('খালি রাখলে পুরো মাসিক ফি ধরা হবে')}
              />
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                {t('ভর্তির তারিখ অনুযায়ী: ১–১০ তারিখ পুরো বেতন, ১১–২০ তারিখ ৩০% কম, ২১ তারিখের পরে অফিস নির্ধারণ করবে। প্রয়োজনে এখানে বদলে দিন।')}
              </div>
            </div>
          </div>
          )}
          {/* Admission one-time fee heads (2026-12-13, mockup 02): new
              student auto-loads the setup heads for division+class,
              amounts editable for a discount; edit shows the student's
              snapshot + paid/due, or offers the setup defaults when no
              charge exists yet. Monthly fee stays the separate field
              above (shown again here per the mockup). */}
          <div className="panel" style={{ marginTop: 4 }}>
            <h3 style={{ margin: '0 0 4px' }}>{t('ভর্তির এককালীন ফি (খাত অনুযায়ী)')}</h3>
            {admState === 'loading' && <p className="muted">{t('খাত লোড হচ্ছে…')}</p>}
            {admState === 'error' && (
              <p className="muted">{t('ভর্তির খাত লোড করা যায়নি — ভর্তি তবু করা যাবে।')}</p>
            )}
            {admState === 'empty' && !editRow && (
              <p className="muted">{t('এই শ্রেণির ভর্তির খাত ফি সেটআপে এখনো সেট করা হয়নি।')}</p>
            )}
            {admState === 'empty' && editRow && admHeads.length === 0 && (
              <>
                <p className="muted">{t('এই ছাত্রের ভর্তির এককালীন ফি এখনো সেট করা হয়নি।')}</p>
                <button type="button" className="btn small secondary" onClick={loadAdmDefaults}>
                  {t('ফি সেটআপ থেকে খাত আনুন')}
                </button>
              </>
            )}
            {admHeads.length > 0 && admState !== 'loading' && (
              <>
                <p className="muted" style={{ margin: '0 0 10px' }}>
                  {t('ছাড় দিতে চাইলে অঙ্ক বদলে দিন')}
                </p>
                <AdmissionHeadAmountRows
                  heads={admHeads}
                  onAmount={(i, amount) =>
                    setAdmHeads(admHeads.map((h, j) => (j === i ? { ...h, amount } : h)))
                  }
                />
                <div className="adm-total-bar green">
                  <span>{t('মোট দিতে হবে')}</span>
                  <span>{t('{amount} টাকা', { amount: fmt.num(admTotal(admHeads).toLocaleString('en-US')) })}</span>
                </div>
                {editRow && admCharge && (
                  <AdmissionSummaryRows
                    summary={{
                      ...admCharge,
                      total: admTotal(admHeads),
                      due: Math.max(0, admTotal(admHeads) - admCharge.paid),
                      heads: [],
                    }}
                    showHeads={false}
                  />
                )}
              </>
            )}
            <div className="adm-monthly-line">
              <span>{t('মাসিক বেতন (প্রতি মাসে)')}</span>
              <span>{t('{amount} টাকা', { amount: fmt.num((Number(form.monthlyFee) || 0).toLocaleString('en-US')) })}</span>
            </div>
            <p className="muted" style={{ marginTop: 6 }}>
              {t('ভর্তির টাকা একবারই, বেতন প্রতি মাসে চলবে।')}
            </p>
          </div>
          {/* Month waiver (2026-12-13): madrasa/core tuition runs from
              January of the session year; the principal may waive
              specific months. Non-coaching divisions only. */}
          {divisionKeyForProgram(form.program) !== 'coaching' && (() => {
            const waiverYear = /^\d{4}$/.test(form.sessionYear)
              ? form.sessionYear
              : (form.admissionDate || todayStr()).substring(0, 4);
            return (
              <div className="panel" style={{ marginTop: 4 }}>
                <h3 style={{ margin: '0 0 4px' }}>{t('মাস মাফ (অধ্যক্ষের অনুমোদনে)')}</h3>
                <p className="muted" style={{ margin: '0 0 10px' }}>
                  {t('বেতন সেশনের জানুয়ারি থেকে ধরা হয়। অধ্যক্ষ কোনো মাস মাফ করলে সেই মাসে টিক দিন — ওই মাসের বেতন বকেয়ায় আসবে না।')}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
                  {Array.from({ length: 12 }, (_, i) => {
                    const ym = waiverYear + '-' + String(i + 1).padStart(2, '0');
                    const checked = form.waivedMonths.includes(ym);
                    return (
                      <label key={ym} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              waivedMonths: e.target.checked
                                ? [...form.waivedMonths, ym].sort()
                                : form.waivedMonths.filter((x) => x !== ym),
                            })
                          }
                        />
                        {fmt.month(ym)}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })()}
          {/* Per-student fee overrides (2026-12-08, mockup v3): the class
              setup stays the default; a student may pay a different exam /
              sheet fee, or be waived. Coaching division ONLY — hidden for
              madrasa/quran/computer (Rakibul, 2026-12-13). */}
          {divisionKeyForProgram(form.program) === 'coaching' && (
          <div className="panel" style={{ marginTop: 4 }}>
            <h3 style={{ margin: '0 0 4px' }}>{t('ফি ব্যতিক্রম (ছাত্রভিত্তিক)')}</h3>
            <p className="muted" style={{ margin: '0 0 10px' }}>
              {t('শ্রেণির ফি সেটআপই ডিফল্ট থাকবে — শুধু এই ছাত্রের জন্য ব্যতিক্রম থাকলে এখানে দিন। শুধুমাত্র আদর্শ কোচিং বিভাগের ছাত্রদের জন্য প্রযোজ্য।')}
            </p>
            <div className="row">
              <div>
                <label>{t('পরীক্ষার ফি')}</label>
                <select
                  value={form.examFeeWaived ? 'waived' : form.examFeeOverride === '' ? 'default' : 'custom'}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'waived') setForm({ ...form, examFeeWaived: true, examFeeOverride: '' });
                    else if (v === 'default') setForm({ ...form, examFeeWaived: false, examFeeOverride: '' });
                    else setForm({ ...form, examFeeWaived: false });
                  }}
                >
                  <option value="default">{t('ডিফল্ট (শ্রেণির সেটআপ)')}</option>
                  <option value="waived">{t('মওকুফ (দিতে হবে না)')}</option>
                  <option value="custom">{t('নিজের অংক')}</option>
                </select>
                {!form.examFeeWaived && form.examFeeOverride !== '' && (
                  <input
                    type="number"
                    value={form.examFeeOverride}
                    onChange={(e) => setForm({ ...form, examFeeOverride: e.target.value === '' ? '' : Number(e.target.value) })}
                    placeholder={t('টাকার অংক')}
                    style={{ marginTop: 6 }}
                  />
                )}
              </div>
              <div>
                <label>{t('শীট ফি')}</label>
                <select
                  value={form.sheetFeeWaived ? 'waived' : form.sheetFeeOverride === '' ? 'default' : 'custom'}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'waived') setForm({ ...form, sheetFeeWaived: true, sheetFeeOverride: '' });
                    else if (v === 'default') setForm({ ...form, sheetFeeWaived: false, sheetFeeOverride: '' });
                    else setForm({ ...form, sheetFeeWaived: false });
                  }}
                >
                  <option value="default">{t('ডিফল্ট (শ্রেণির সেটআপ)')}</option>
                  <option value="waived">{t('মওকুফ (দিতে হবে না)')}</option>
                  <option value="custom">{t('নিজের অংক')}</option>
                </select>
                {!form.sheetFeeWaived && form.sheetFeeOverride !== '' && (
                  <input
                    type="number"
                    value={form.sheetFeeOverride}
                    onChange={(e) => setForm({ ...form, sheetFeeOverride: e.target.value === '' ? '' : Number(e.target.value) })}
                    placeholder={t('টাকার অংক')}
                    style={{ marginTop: 6 }}
                  />
                )}
              </div>
            </div>
          </div>
          )}
          {/* Address grouped under plain headings (Rakibul, 2026-12-13):
              heading once, fields গ্রাম/ডাকঘর/জেলা/উপজেলা — no repeated
              "স্থায়ী ঠিকানা —" prefix, no colourful box; native form style. */}
          <h3 style={{ margin: '14px 0 4px' }}>{t('স্থায়ী ঠিকানা')}</h3>
          <div className="row">
            <div>
              <label>{t('গ্রাম')}</label>
              <input
                value={form.permVillage}
                onChange={(e) =>
                  setForm({ ...form, permVillage: e.target.value, ...(sameAddress ? { curVillage: e.target.value } : {}) })
                }
              />
            </div>
            <div>
              <label>{t('ডাকঘর')}</label>
              <input
                value={form.permPostOffice}
                onChange={(e) =>
                  setForm({ ...form, permPostOffice: e.target.value, ...(sameAddress ? { curPostOffice: e.target.value } : {}) })
                }
              />
            </div>
            <DistrictUpazilaFields
              district={form.permDistrict}
              upazila={form.permUpazila}
              onDistrict={(d) =>
                setForm((f) => (f ? { ...f, permDistrict: d, permUpazila: '', ...(sameAddress ? { curDistrict: d, curUpazila: '' } : {}) } : f))
              }
              onUpazila={(u) =>
                setForm((f) => (f ? { ...f, permUpazila: u, ...(sameAddress ? { curUpazila: u } : {}) } : f))
              }
              districtLabel={t('জেলা')}
              upazilaLabel={t('উপজেলা / থানা')}
            />
          </div>
          <h3 style={{ margin: '14px 0 4px' }}>{t('বর্তমান ঠিকানা')}</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: '2px 0 6px' }}>
            <input
              type="checkbox"
              checked={sameAddress}
              onChange={(e) => {
                const on = e.target.checked;
                setSameAddress(on);
                if (on) {
                  setForm({
                    ...form,
                    curVillage: form.permVillage,
                    curPostOffice: form.permPostOffice,
                    curDistrict: form.permDistrict,
                    curUpazila: form.permUpazila,
                  });
                }
              }}
              style={{ width: 20, height: 20, flex: 'none' }}
            />
            {t('বর্তমান ঠিকানা স্থায়ী ঠিকানার মতোই')}
          </label>
          <div className="row">
            <div>
              <label>{t('গ্রাম')}</label>
              <input value={form.curVillage} disabled={sameAddress} onChange={(e) => setForm({ ...form, curVillage: e.target.value })} />
            </div>
            <div>
              <label>{t('ডাকঘর')}</label>
              <input value={form.curPostOffice} disabled={sameAddress} onChange={(e) => setForm({ ...form, curPostOffice: e.target.value })} />
            </div>
            <DistrictUpazilaFields
              district={form.curDistrict}
              upazila={form.curUpazila}
              onDistrict={(d) => setForm((f) => (f ? { ...f, curDistrict: d, curUpazila: '' } : f))}
              onUpazila={(u) => setForm((f) => (f ? { ...f, curUpazila: u } : f))}
              districtLabel={t('জেলা')}
              upazilaLabel={t('উপজেলা / থানা')}
              disabled={sameAddress}
            />
          </div>
          <div className="row">
            <div>
              <label>{t('পূর্বের / বর্তমান প্রতিষ্ঠানের নাম')}</label>
              <input value={form.prevInstitution} onChange={(e) => setForm({ ...form, prevInstitution: e.target.value })} />
            </div>
            <div>
              <label>{t('পূর্বের / বর্তমান শ্রেণি')}</label>
              <input value={form.prevClass} onChange={(e) => setForm({ ...form, prevClass: e.target.value })} />
            </div>
            <div>
              <label>{t('জাতীয়তা')}</label>
              <input value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} />
            </div>
            <div>
              <label>{t('ধর্ম')}</label>
              <input value={form.religion} onChange={(e) => setForm({ ...form, religion: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('মোবাইল ২')}</label>
              <input value={form.mobile2} onChange={(e) => setForm({ ...form, mobile2: e.target.value })} />
            </div>
            <div>
              <label>{t('মোবাইল ২ — সম্পর্ক')}</label>
              <input value={form.mobile2Relation} onChange={(e) => setForm({ ...form, mobile2Relation: e.target.value })} />
            </div>
            <div>
              <label>{t('মোবাইল ৩')}</label>
              <input value={form.mobile3} onChange={(e) => setForm({ ...form, mobile3: e.target.value })} />
            </div>
            <div>
              <label>{t('মোবাইল ৩ — সম্পর্ক')}</label>
              <input value={form.mobile3Relation} onChange={(e) => setForm({ ...form, mobile3Relation: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('কোর্স')}</label>
              <input value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} />
            </div>
            <div>
              <label>{t('জন্ম তারিখ')}</label>
              <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
            </div>
            <div>
              <label>{t('অবস্থা')}</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="সক্রিয়">{t('সক্রিয়')}</option>
                <option value="নিষ্ক্রিয়">{t('নিষ্ক্রিয়')}</option>
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('ছবি (পাসপোর্ট সাইজ)')}</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="btn small secondary" style={{ cursor: 'pointer' }}>
                  {form.photo ? t('ছবি বদলান') : t('ছবি বেছে নিন')}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => pickPhoto(e.target.files?.[0])}
                  />
                </label>
                {form.photo && (
                  <>
                    <img
                      src={form.photo}
                      alt=""
                      style={{ width: 60, height: 75, objectFit: 'cover', border: '1px solid #d7dee8', borderRadius: 6 }}
                    />
                    <button type="button" className="btn small secondary" onClick={() => setForm({ ...form, photo: '' })}>
                      {t('ছবি মুছুন')}
                    </button>
                  </>
                )}
              </div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                {t('JPG, PNG বা WebP — সর্বোচ্চ ১ MB।')}
              </div>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <button className="btn" onClick={save}>
              {t('সংরক্ষণ')}
            </button>{' '}
            <button className="btn secondary" onClick={closeForm}>
              {t('বাতিল')}
            </button>
          </div>
        </div>
      )}
      <div className="panel student-table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>{t('নাম')}</th>
              <th>{t('শ্রেণি')}</th>
              <th>{t('সেকশন')}</th>
              <th>{t('শিফট')}</th>
              <th>{t('রোল')}</th>
              <th>{t('গ্রুপ')}</th>
              <th>{t('মোবাইল')}</th>
              <th>{t('মাসিক ফি')}</th>
              <th>{t('অবস্থা')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.row}>
                <td>
                  <span className="student-list-photo">
                    {s.photo ? (
                      <img src={s.photo} alt="" />
                    ) : (
                      <span className="student-list-initial" style={{ background: avatarColor(s) }}>
                        {s.name ? s.name.charAt(0) : '?'}
                      </span>
                    )}
                  </span>
                  <span className="student-list-id">{s.uniqueId}</span>
                </td>
                <td>
                  <Link className="student-list-name" href={`/students/${s.row}/profile`}>
                    {s.name} <span aria-hidden="true">›</span>
                  </Link>
                </td>
                <td>{fmt.classLabel(s.className, labelBn(s.className))}</td>
                <td>{s.section ? fmt.section(s.section) : '—'}</td>
                <td>{shiftCell(s)}</td>
                <td>{fmt.num(s.roll) || '—'}</td>
                <td>{groupLabel(s.division) ? t(groupLabel(s.division)) : '—'}</td>
                <td>{s.mobile || '—'}</td>
                <td>৳{fmt.num(s.monthlyFee)}</td>
                <td>{statusBadge(s)}</td>
                <td>
                  <Link className="btn small" href={`/students/${s.row}`}>
                    {t('বিস্তারিত')}
                  </Link>{' '}
                  <button className="btn small secondary" onClick={() => editStudent(s)}>
                    {t('সম্পাদনা')}
                  </button>{' '}
                  <button className="btn small danger" onClick={() => del(s.row)}>
                    {t('মুছুন')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <EmptyState kind="students">{t('কোনো ছাত্র পাওয়া যায়নি।')}</EmptyState>}
      </div>
      {/* Phones: one card per student (approved mobile mockup). */}
      <div className="student-cards">
        {shown.map((s) => (
          <div className="student-card" key={s.row}>
            <div className="student-card-top">
              <span className="student-card-photo">
                {s.photo ? (
                  <img src={s.photo} alt="" />
                ) : (
                  <span className="student-card-initial" style={{ background: avatarColor(s) }}>
                    {s.name ? s.name.charAt(0) : '?'}
                  </span>
                )}
              </span>
              <div className="student-card-name">
                <Link href={`/students/${s.row}/profile`}>{s.name}</Link>
                <div className="student-card-id">{s.uniqueId}</div>
              </div>
              {statusBadge(s)}
            </div>
            <div className="student-card-chips">
              <span className="student-chip">{fmt.classLabel(s.className, labelBn(s.className))} {t('শ্রেণি')}</span>
              {s.section && <span className="student-chip">{t('সেকশন')} {fmt.section(s.section)}</span>}
              {s.shift && (
                <span className="student-chip">
                  <span className={'student-shift-dot ' + (s.shift === 'বিকেল' ? 'afternoon' : 'morning')} />
                  {t(s.shift === 'বিকেল' ? 'বিকেল শিফট' : 'সকাল শিফট')}
                </span>
              )}
              {s.roll && <span className="student-chip">{t('রোল')} {fmt.num(s.roll)}</span>}
            </div>
            <div className="student-card-meta">
              <span>{t('গ্রুপ')}: {groupLabel(s.division) ? t(groupLabel(s.division)) : '—'}</span>
              <span aria-hidden="true">|</span>
              <span>{t('মোবাইল')}: {s.mobile || '—'}</span>
              <span aria-hidden="true">|</span>
              <span>{t('ফি')}: ৳{fmt.num(s.monthlyFee)}</span>
            </div>
            <div className="student-card-actions">
              <Link className="btn small" href={`/students/${s.row}`}>
                {t('বিস্তারিত')}
              </Link>
              <button className="btn small secondary" onClick={() => editStudent(s)}>
                {t('সম্পাদনা')}
              </button>
              <button className="btn small danger" onClick={() => del(s.row)}>
                {t('মুছুন')}
              </button>
            </div>
          </div>
        ))}
        {!shown.length && (
          <div className="panel">
            <EmptyState kind="students">{t('কোনো ছাত্র পাওয়া যায়নি।')}</EmptyState>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StudentsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <StudentsPageInner />
    </Suspense>
  );
}
