'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, type Student } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { adminDivisionByKey } from '@/lib/divisions';
import { DistrictUpazilaFields } from '@/components/DistrictUpazilaFields';
import { CLASS_ORDER, classBn, toBn, todayStr } from '@/lib/utils';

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
  status: string;
  division: string;
  program: string;
  course: string;
  institution: string;
  dob: string;
  // Admission-form fields (paper ভর্তির আবেদন ফরম) — the manual add uses
  // the same fields as the online form.
  nameEn: string;
  nameAr: string;
  fatherName: string;
  fatherNameEn: string;
  fatherNameAr: string;
  motherName: string;
  motherNameEn: string;
  motherNameAr: string;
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
  monthlyFee: 500,
  admissionDate: todayStr(),
  admissionMonthFee: 500,
  examFeeOverride: '',
  examFeeWaived: false,
  sheetFeeOverride: '',
  sheetFeeWaived: false,
  status: 'সক্রিয়',
  division: '', // 5–8 has no division; the admin picks Science/Arts for 9–10
  program: 'Adarsha Coaching',
  course: '',
  institution: 'Madrasa',
  dob: '',
  nameEn: '',
  nameAr: '',
  fatherName: '',
  fatherNameEn: '',
  fatherNameAr: '',
  motherName: '',
  motherNameEn: '',
  motherNameAr: '',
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

function StudentsPageInner() {
  const { bootstrap } = useBootstrap();
  const { t } = useLang();
  // Division scope (Phase 1, 2026-12-04): ?division=<key> shows only that
  // division's students (program === the division's program value). Without
  // the param, the page behaves exactly as before (all students).
  const division = adminDivisionByKey(useSearchParams().get('division'));
  const [list, setList] = useState<Student[]>([]);
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('');
  const [form, setForm] = useState<StudentForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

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

  const load = async () => {
    const r = await api.get<Student[]>(
      '/api/students?q=' + encodeURIComponent(q) + '&className=' + encodeURIComponent(cls),
    );
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cls]);

  const feeFor = (c: string) => (bootstrap?.feeSetup || {})[c] ?? 500;

  const shown = division ? list.filter((s) => s.program === division.program) : list;

  const save = async () => {
    if (!form) return;
    const body = {
      ...form,
      monthlyFee: Number(form.monthlyFee),
      roll: String(form.roll),
      admissionMonthFee: form.admissionMonthFee === '' ? null : Number(form.admissionMonthFee),
      examFeeOverride: form.examFeeOverride === '' ? null : Number(form.examFeeOverride),
      sheetFeeOverride: form.sheetFeeOverride === '' ? null : Number(form.sheetFeeOverride),
    };
    const r = editRow
      ? await api.put<{ row: number; uniqueId?: string }>('/api/students/' + editRow, body)
      : await api.post<{ row: number; uniqueId?: string }>('/api/students', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('আপডেট হয়েছে।') : t('ছাত্র যোগ হয়েছে। Unique ID: {id}', { id: r.data.uniqueId || '' }));
    setForm(null);
    setEditRow(null);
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

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('ছাত্রছাত্রী')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>{t('খুঁজুন (নাম/রোল)')}</label>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('নাম বা রোল')} />
        </div>
        <div>
          <label>{t('শ্রেণি')}</label>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">{t('সব শ্রেণি')}</option>
            {CLASS_ORDER.map((c) => (
              <option key={c} value={c}>
                {c} ({classBn(c)})
              </option>
            ))}
          </select>
        </div>
        <div style={{ flex: '0 0 auto' }}>
          <button
            className="btn"
            onClick={() => {
              const fee = feeFor('Five');
              setForm({
                ...empty,
                monthlyFee: fee,
                admissionMonthFee: suggestedAdmissionFee(todayStr(), fee),
                program: division ? division.program : empty.program,
              });
              setEditRow(null);
            }}
          >
            {t('＋ নতুন ছাত্র')}
          </button>
        </div>
      </div>
      {form && (
        <div className="panel">
          <h2>{editRow ? t('ছাত্র সম্পাদনা') : t('নতুন ছাত্র')}</h2>
          <div className="row">
            <div>
              <label>{t('নাম *')}</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>{t('শ্রেণি')}</label>
              <select
                value={form.className}
                onChange={(e) => {
                  const fee = feeFor(e.target.value);
                  const isJunior = ['Five', 'Six', 'Seven', 'Eight'].includes(e.target.value);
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
                {CLASS_ORDER.map((c) => (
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
              <label>{t('নাম (ইংরেজিতে)')}</label>
              <input
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value.toUpperCase() })}
                style={{ textTransform: 'uppercase' }}
              />
            </div>
            <div>
              <label>{t('নাম (আরবীতে)')}</label>
              <input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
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
            <div>
              <label>{t('পিতার নাম (আরবীতে)')}</label>
              <input value={form.fatherNameAr} onChange={(e) => setForm({ ...form, fatherNameAr: e.target.value })} />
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
            <div>
              <label>{t('মাতার নাম (আরবীতে)')}</label>
              <input value={form.motherNameAr} onChange={(e) => setForm({ ...form, motherNameAr: e.target.value })} />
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
              <input type="number" value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })} />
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
          {/* Per-student fee overrides (2026-12-08, mockup v3): the class
              setup stays the default; a student may pay a different exam /
              sheet fee, or be waived. Only coaching-division students pay
              exam/sheet fees, so this applies to them. */}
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
          <div className="row">
            <div>
              <label>{t('বিভাগ')}</label>
              <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })}>
                <option value="">{t('— (পঞ্চম–অষ্টম শ্রেণিতে বিভাগ নেই)')}</option>
                <option>Science</option>
                <option>Arts</option>
              </select>
            </div>
            <div>
              <label>{t('প্রতিষ্ঠানের ধরন')}</label>
              <select value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })}>
                <option value="Madrasa">Madrasa</option>
                <option value="School">School</option>
                <option value="College">College</option>
                <option value="অন্যান্য">{t('অন্যান্য')}</option>
              </select>
            </div>
            <div>
              <label>{t('প্রোগ্রাম')}</label>
              <select value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })}>
                <option>Adarsha Coaching</option>
                <option>Computer Training</option>
                <option>Modern Madrasa</option>
                <option>Quran Training</option>
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('স্থায়ী ঠিকানা — গ্রাম')}</label>
              <input value={form.permVillage} onChange={(e) => setForm({ ...form, permVillage: e.target.value })} />
            </div>
            <div>
              <label>{t('স্থায়ী ঠিকানা — ডাকঘর')}</label>
              <input value={form.permPostOffice} onChange={(e) => setForm({ ...form, permPostOffice: e.target.value })} />
            </div>
            <DistrictUpazilaFields
              district={form.permDistrict}
              upazila={form.permUpazila}
              onDistrict={(d) => setForm((f) => (f ? { ...f, permDistrict: d, permUpazila: '' } : f))}
              onUpazila={(u) => setForm((f) => (f ? { ...f, permUpazila: u } : f))}
              districtLabel={t('স্থায়ী ঠিকানা — জেলা')}
              upazilaLabel={t('স্থায়ী ঠিকানা — উপজেলা / থানা')}
            />
          </div>
          <div className="row">
            <div>
              <label>{t('বর্তমান ঠিকানা — গ্রাম')}</label>
              <input value={form.curVillage} onChange={(e) => setForm({ ...form, curVillage: e.target.value })} />
            </div>
            <div>
              <label>{t('বর্তমান ঠিকানা — ডাকঘর')}</label>
              <input value={form.curPostOffice} onChange={(e) => setForm({ ...form, curPostOffice: e.target.value })} />
            </div>
            <DistrictUpazilaFields
              district={form.curDistrict}
              upazila={form.curUpazila}
              onDistrict={(d) => setForm((f) => (f ? { ...f, curDistrict: d, curUpazila: '' } : f))}
              onUpazila={(u) => setForm((f) => (f ? { ...f, curUpazila: u } : f))}
              districtLabel={t('বর্তমান ঠিকানা — জেলা')}
              upazilaLabel={t('বর্তমান ঠিকানা — উপজেলা / থানা')}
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
            <button className="btn secondary" onClick={() => setForm(null)}>
              {t('বাতিল')}
            </button>
          </div>
        </div>
      )}
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>{t('নাম')}</th>
              <th>{t('শ্রেণি')}</th>
              <th>{t('রোল')}</th>
              <th>{t('মোবাইল')}</th>
              <th>{t('মাসিক ফি')}</th>
              <th>{t('ভর্তি')}</th>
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
                <td>
                  {s.className} ({classBn(s.className)})
                </td>
                <td>{toBn(s.roll)}</td>
                <td>{s.mobile}</td>
                <td>৳{toBn(s.monthlyFee)}</td>
                <td>{s.admissionDate}</td>
                <td>
                  <Link className="btn small" href={`/students/${s.row}`}>
                    {t('বিস্তারিত')}
                  </Link>{' '}
                  <button
                    className="btn small secondary"
                    onClick={() => {
                      setForm({ ...empty, ...s, monthlyFee: s.monthlyFee, admissionMonthFee: s.admissionMonthFee ?? '', examFeeOverride: s.examFeeOverride ?? '', sheetFeeOverride: s.sheetFeeOverride ?? '' });
                      setEditRow(s.row);
                    }}
                  >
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
    </div>
  );
}

export default function StudentsPage() {
  const { t } = useLang();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <StudentsPageInner />
    </Suspense>
  );
}
