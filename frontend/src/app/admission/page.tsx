'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, type AdmissionInput, type PublicClassDetail, type PublicInfo } from '@/lib/api';
import { isValidUpazila } from '@/lib/bd-districts';
import { DistrictUpazilaFields } from '@/components/DistrictUpazilaFields';
import { useLang } from '@/lib/i18n';
import { CLASS_DETAILS, CLASS_KEYS, type ClassKey } from '@/lib/classes';
import { money } from '@/lib/utils';
import { PublicFooter, PublicTopbar } from '@/components/PublicChrome';
import PublicAdmissionBanner from '@/components/PublicAdmissionBanner';

// Public online admission form (ভর্তির আবেদন ফরম) — opened by the
// "ভর্তি হোন" button on a class page (/admission?class=<key>), with the
// class pre-filled. Two steps (approved demo, 2026-12-07): step 1 is the
// paper form's fields, step 2 is the payment (form fee ৳100 + one month's
// class fee, bKash/Nagad send-money + TrxID or cash at the office).
// Stream rules (user, 2026-12-07): classes 5–8 → শাখা মাদরাসা/স্কুল
// only; classes 9–10 → প্রতিষ্ঠান স্কুল/মাদরাসা + বিভাগ বিজ্ঞান/মানবিক.
// The amount is computed from the class fee; the server re-computes it
// and never trusts the client's number. Always Bengali (public page).
const FORM_FEE = 100;
const OFFICE_PHONE_BN = '০১৭৭৬-৯৯৭৬৮৮';

// Pro-rated admission-month fee (user rule, 2026-12-07) — same rule as
// the server (services/qap.ts): 1st–10th full, 11th–20th 70%, 21st+ the
// office decides (only the ৳100 form fee is charged at submission).
type ProrationRule = 'full' | 'reduced' | 'office';
function prorate(fee: number, day: number): { fee: number; rule: ProrationRule } {
  if (day >= 21) return { fee: 0, rule: 'office' };
  if (day >= 11) return { fee: Math.round(fee * 0.7), rule: 'reduced' };
  return { fee, rule: 'full' };
}

const emptyForm: AdmissionInput = {
  classKey: 'five',
  stream: '',
  institution: '',
  section: '',
  studentNameBn: '',
  studentNameEn: '',
  studentNameAr: '',
  fatherNameBn: '',
  fatherNameEn: '',
  fatherNameAr: '',
  motherNameBn: '',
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
  dob: '',
  prevInstitution: '',
  prevClass: '',
  nationality: 'বাংলাদেশী',
  religion: '',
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
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

function AdmissionPageInner() {
  const { t } = useLang();
  const searchParams = useSearchParams();
  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [classes, setClasses] = useState<PublicClassDetail[]>([]);
  const [form, setForm] = useState<AdmissionInput>({ ...emptyForm });
  const [step, setStep] = useState<1 | 2 | 'done'>(1);
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [doneAmount, setDoneAmount] = useState(0);
  const [sameAddress, setSameAddress] = useState(true);
  const [fileName, setFileName] = useState('');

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
  const fallback = CLASS_DETAILS[form.classKey as ClassKey];
  const className = detail?.name || fallback?.name || form.classKey;
  const monthlyFeeFull = detail ? detail.fee : fallback?.fee ?? 0;
  const group = detail?.group || fallback?.group || '';
  const ssc = form.classKey === 'nine' || form.classKey === 'ten' || group === 'এসএসসি';
  // The amount is fixed by the SUBMISSION date (today).
  const prorated = prorate(monthlyFeeFull, new Date().getDate());
  const monthlyFee = prorated.fee;
  const total = FORM_FEE + monthlyFee;

  const classOptions =
    classes.length > 0
      ? classes.filter((c) => c.active).map((c) => ({ key: c.key, name: c.name }))
      : CLASS_KEYS.map((k) => ({ key: k, name: CLASS_DETAILS[k].name }));

  const set = <K extends keyof AdmissionInput>(key: K, value: AdmissionInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const changeClass = (key: string) =>
    setForm((f) => ({ ...f, classKey: key, stream: '', institution: '', section: '' }));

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

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErr(t('ছবি ১ MB-এর বেশি হতে পারবে না।'));
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setForm((f) => ({ ...f, photo: dataUrl }));
      setFileName(file.name);
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  const validateStep1 = (): string => {
    if (!form.studentNameBn.trim()) return t('ছাত্র/ছাত্রীর নাম (বাংলায়) দিন।');
    if (!form.studentNameEn.trim()) return t('ছাত্র/ছাত্রীর নাম (ইংরেজিতে) দিন।');
    if (!form.fatherNameBn.trim()) return t('পিতার নাম (বাংলায়) দিন।');
    if (!form.motherNameBn.trim()) return t('মাতার নাম (বাংলায়) দিন।');
    if (!form.guardianName.trim()) return t('অভিভাবকের নাম দিন।');
    if (!form.guardianRelation.trim()) return t('অভিভাবকের সাথে সম্পর্ক দিন।');
    if (!form.permVillage.trim()) return t('স্থায়ী ঠিকানার গ্রাম দিন।');
    if (!form.permPostOffice.trim()) return t('স্থায়ী ঠিকানার ডাকঘর দিন।');
    if (!form.permUpazila.trim()) return t('স্থায়ী ঠিকানার উপজেলা/থানা দিন।');
    if (!form.permDistrict.trim()) return t('স্থায়ী ঠিকানার জেলা দিন।');
    if (!isValidUpazila(form.permDistrict, form.permUpazila))
      return t('স্থায়ী ঠিকানার উপজেলা/থানা নির্বাচিত জেলার মধ্যে নেই — আবার নির্বাচন করুন।');
    if (!sameAddress && form.curDistrict && form.curUpazila && !isValidUpazila(form.curDistrict, form.curUpazila))
      return t('বর্তমান ঠিকানার উপজেলা/থানা নির্বাচিত জেলার মধ্যে নেই — আবার নির্বাচন করুন।');
    if (!form.dob) return t('জন্ম তারিখ দিন।');
    if (!form.mobile1.trim()) return t('মোবাইল নম্বর দিন।');
    if (ssc) {
      if (form.institution !== 'স্কুল' && form.institution !== 'মাদরাসা')
        return t('প্রতিষ্ঠান নির্বাচন করুন (স্কুল / মাদরাসা)।');
      if (form.section !== 'বিজ্ঞান' && form.section !== 'মানবিক')
        return t('বিভাগ নির্বাচন করুন (বিজ্ঞান / মানবিক)।');
    } else if (form.stream !== 'মাদরাসা' && form.stream !== 'স্কুল') {
      return t('শাখা নির্বাচন করুন (মাদরাসা / স্কুল)।');
    }
    if (!form.declaration) return t('অঙ্গীকারে সম্মত হতে হবে।');
    return '';
  };

  const goStep2 = () => {
    const e = validateStep1();
    if (e) {
      setErr(e);
      return;
    }
    setErr('');
    setStep(2);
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
    const r = await api.submitAdmission(form);
    setSending(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setDoneAmount(r.data.amount);
    setStep('done');
  };

  const instituteName = info?.instituteName || t('অনুসন্ধানী শিক্ষালয় পাবনা');
  const address = info?.address || t('শিবপুর, আটঘরিয়া, পাবনা');
  const phone = info?.phone || '০১৭৭৬-৯৯৭৬৮৮';
  const email = info?.email || 'qap2k25@gmail.com';

  return (
    <div className="pub">
      <PublicTopbar instituteName={instituteName} />
      <PublicAdmissionBanner />

      <div className="adm-wrap">
        <div className="adm-card">
          <div className="adm-head">
            <h1>{t('ভর্তির আবেদন ফরম')}</h1>
            <p>{instituteName} (QAP)</p>
            <span className="adm-class-chip">
              {className} — {t('আদর্শ কোচিং বিভাগ')}
            </span>
          </div>

          {step === 'done' ? (
            <div className="adm-done">
              <div className="adm-done-check" aria-hidden="true">✓</div>
              <h2>{t('আবেদন জমা হয়েছে।')}</h2>
              <p>
                {t('আপনার ভর্তির আবেদনটি গৃহীত হয়েছে। মোট ')}
                <b>{money(doneAmount)}</b>
                {prorated.rule === 'office'
                  ? t(' (শুধু ফরম ফি) পরিশোধের তথ্য অফিস থেকে যাচাই করে ভর্তি নিশ্চিত করা হবে। এই মাসের বেতনের পরিমাণ অফিস থেকে জানিয়ে দেওয়া হবে।')
                  : t(' পরিশোধের তথ্য অফিস থেকে যাচাই করে ভর্তি নিশ্চিত করা হবে।')}
              </p>
              <p className="muted">{t('কোনো প্রয়োজনে কল করুন')} — {phone}</p>
              <div className="adm-actions">
                <Link className="adm-next" href={`/class/${form.classKey}`}>
                  {t('← ক্লাসের পাতায় ফিরুন')}
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="adm-steps" aria-hidden="true">
                <span className={step === 1 ? 'on' : ''}>{t('১. ফরম পূরণ')}</span>
                <span>→</span>
                <span className={step === 2 ? 'on' : ''}>{t('২. পেমেন্ট')}</span>
              </div>

              {err && step === 1 && <div className="err">{err}</div>}

              {step === 1 && (
                <>
                  <h2 className="adm-sec">{t('১. শ্রেণি ও শাখা')}</h2>
                  <div className="adm-grid">
                    <div>
                      <label>{t('শ্রেণি')}</label>
                      <select value={form.classKey} onChange={(e) => changeClass(e.target.value)}>
                        {classOptions.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {ssc ? (
                    <>
                      <div>
                        <label>{t('প্রতিষ্ঠান')}</label>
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
                      <div>
                        <label>{t('বিভাগ')}</label>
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
                    <div>
                      <label>{t('শাখা')}</label>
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

                  <h2 className="adm-sec">{t('২. ছাত্র/ছাত্রীর নাম')}</h2>
                  <div className="adm-grid">
                    <div>
                      <label>{t('বাংলায় *')}</label>
                      <input value={form.studentNameBn} onChange={(e) => set('studentNameBn', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('ইংরেজিতে (বড় হাতের অক্ষরে) *')}</label>
                      <input
                        value={form.studentNameEn}
                        onChange={(e) => set('studentNameEn', e.target.value.toUpperCase())}
                        style={{ textTransform: 'uppercase' }}
                      />
                    </div>
                    <div>
                      <label>{t('আরবীতে')}</label>
                      <input value={form.studentNameAr} onChange={(e) => set('studentNameAr', e.target.value)} />
                    </div>
                  </div>

                  <h2 className="adm-sec">{t('৩. পিতার নাম')}</h2>
                  <div className="adm-grid">
                    <div>
                      <label>{t('বাংলায় *')}</label>
                      <input value={form.fatherNameBn} onChange={(e) => set('fatherNameBn', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('ইংরেজিতে (বড় হাতের অক্ষরে)')}</label>
                      <input
                        value={form.fatherNameEn}
                        onChange={(e) => set('fatherNameEn', e.target.value.toUpperCase())}
                        style={{ textTransform: 'uppercase' }}
                      />
                    </div>
                    <div>
                      <label>{t('আরবীতে')}</label>
                      <input value={form.fatherNameAr} onChange={(e) => set('fatherNameAr', e.target.value)} />
                    </div>
                  </div>

                  <h2 className="adm-sec">{t('৪. মাতার নাম')}</h2>
                  <div className="adm-grid">
                    <div>
                      <label>{t('বাংলায় *')}</label>
                      <input value={form.motherNameBn} onChange={(e) => set('motherNameBn', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('ইংরেজিতে (বড় হাতের অক্ষরে)')}</label>
                      <input
                        value={form.motherNameEn}
                        onChange={(e) => set('motherNameEn', e.target.value.toUpperCase())}
                        style={{ textTransform: 'uppercase' }}
                      />
                    </div>
                    <div>
                      <label>{t('আরবীতে')}</label>
                      <input value={form.motherNameAr} onChange={(e) => set('motherNameAr', e.target.value)} />
                    </div>
                  </div>

                  <h2 className="adm-sec">{t('৫. অভিভাবক')}</h2>
                  <div className="adm-grid">
                    <div>
                      <label>{t('অভিভাবকের নাম *')}</label>
                      <input value={form.guardianName} onChange={(e) => set('guardianName', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('সম্পর্ক *')}</label>
                      <input
                        value={form.guardianRelation}
                        onChange={(e) => set('guardianRelation', e.target.value)}
                        placeholder={t('যেমন: পিতা / মাতা / চাচা')}
                      />
                    </div>
                  </div>

                  <h2 className="adm-sec">{t('৬. স্থায়ী ঠিকানা')}</h2>
                  <div className="adm-grid">
                    <div>
                      <label>{t('গ্রাম *')}</label>
                      <input value={form.permVillage} onChange={(e) => set('permVillage', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('ডাকঘর *')}</label>
                      <input value={form.permPostOffice} onChange={(e) => set('permPostOffice', e.target.value)} />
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
                      districtLabel={t('জেলা *')}
                      upazilaLabel={t('উপজেলা / থানা *')}
                    />
                  </div>

                  <h2 className="adm-sec">{t('৭. বর্তমান ঠিকানা')}</h2>
                  <label className="adm-check">
                    <input type="checkbox" checked={sameAddress} onChange={(e) => toggleSameAddress(e.target.checked)} />{' '}
                    {t('স্থায়ী ঠিকানার মতো')}
                  </label>
                  {!sameAddress && (
                    <div className="adm-grid">
                      <div>
                        <label>{t('গ্রাম')}</label>
                        <input value={form.curVillage} onChange={(e) => set('curVillage', e.target.value)} />
                      </div>
                      <div>
                        <label>{t('ডাকঘর')}</label>
                        <input value={form.curPostOffice} onChange={(e) => set('curPostOffice', e.target.value)} />
                      </div>
                      <DistrictUpazilaFields
                        district={form.curDistrict}
                        upazila={form.curUpazila}
                        onDistrict={(d) => setForm((f) => ({ ...f, curDistrict: d, curUpazila: '' }))}
                        onUpazila={(u) => set('curUpazila', u)}
                        districtLabel={t('জেলা')}
                        upazilaLabel={t('উপজেলা / থানা')}
                      />
                    </div>
                  )}

                  <h2 className="adm-sec">{t('৮. জন্ম তারিখ ও পূর্বের প্রতিষ্ঠান')}</h2>
                  <div className="adm-grid">
                    <div>
                      <label>{t('জন্ম তারিখ (জন্ম সনদ অনুযায়ী) *')}</label>
                      <input type="date" value={form.dob} onChange={(e) => set('dob', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('পূর্বের / বর্তমান প্রতিষ্ঠানের নাম')}</label>
                      <input value={form.prevInstitution} onChange={(e) => set('prevInstitution', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('পূর্বের / বর্তমান শ্রেণি')}</label>
                      <input value={form.prevClass} onChange={(e) => set('prevClass', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('জাতীয়তা')}</label>
                      <input value={form.nationality} onChange={(e) => set('nationality', e.target.value)} />
                    </div>
                    <div>
                      <label>{t('ধর্ম')}</label>
                      <input value={form.religion} onChange={(e) => set('religion', e.target.value)} />
                    </div>
                  </div>

                  <h2 className="adm-sec">{t('৯. মোবাইল নম্বর')}</h2>
                  {([1, 2, 3] as const).map((n) => {
                    const numKey = (`mobile${n}`) as 'mobile1' | 'mobile2' | 'mobile3';
                    const relKey = (`mobile${n}Relation`) as 'mobile1Relation' | 'mobile2Relation' | 'mobile3Relation';
                    return (
                      <div className="adm-grid" key={n}>
                        <div>
                          <label>
                            {t('মোবাইল')} {n === 1 ? '*' : ''}
                          </label>
                          <input
                            type="tel"
                            value={form[numKey]}
                            onChange={(e) => set(numKey, e.target.value)}
                            placeholder="01XXXXXXXXX"
                          />
                        </div>
                        <div>
                          <label>{t('সম্পর্ক')}</label>
                          <input
                            value={form[relKey]}
                            onChange={(e) => set(relKey, e.target.value)}
                            placeholder={t('যেমন: পিতা / মাতা / নিজের')}
                          />
                        </div>
                      </div>
                    );
                  })}

                  <h2 className="adm-sec">{t('১০. ছবি')}</h2>
                  <div>
                    <label className="btn secondary" style={{ cursor: 'pointer', display: 'inline-block' }}>
                      {form.photo ? t('ছবি বদলান') : t('পাসপোর্ট সাইজের ছবি বেছে নিন')}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => pickPhoto(e.target.files?.[0])}
                      />
                    </label>
                    {form.photo && (
                      <button
                        type="button"
                        className="btn small secondary"
                        style={{ marginLeft: 8 }}
                        onClick={() => {
                          set('photo', '');
                          setFileName('');
                        }}
                      >
                        {t('ছবি মুছুন')}
                      </button>
                    )}
                    {fileName && <div className="muted" style={{ marginTop: 6 }}>{fileName}</div>}
                    <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>
                      {t('JPG, PNG বা WebP — সর্বোচ্চ ১ MB।')}
                    </div>
                    {form.photo && (
                      <img src={form.photo} alt="" className="adm-photo-preview" />
                    )}
                  </div>

                  <h2 className="adm-sec">{t('১১. অঙ্গীকার')}</h2>
                  <p className="adm-decl">
                    {t('আমি অঙ্গীকার করছি যে, উপরে প্রদত্ত তথ্যসমূহ সঠিক। প্রতিষ্ঠানের নিয়ম-শৃঙ্খলা মেনে চলব এবং নির্ধারিত ফি নিয়মিত পরিশোধ করব।')}
                  </p>
                  <label className="adm-check">
                    <input
                      type="checkbox"
                      checked={form.declaration}
                      onChange={(e) => set('declaration', e.target.checked)}
                    />{' '}
                    {t('আমি উপরের অঙ্গীকারে সম্মত আছি *')}
                  </label>

                  <div className="adm-actions">
                    <button type="button" className="adm-next" onClick={goStep2}>
                      {t('পরবর্তী →')}
                    </button>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <h2 className="adm-sec">{t('পেমেন্টের তথ্য')}</h2>
                  <div className="adm-summary">
                    <div className="adm-sum-row">
                      <span>{t('ভর্তি ফরমের ফি')}</span>
                      <b>{money(FORM_FEE)}</b>
                    </div>
                    {prorated.rule === 'office' ? (
                      <div className="adm-sum-row">
                        <span>
                          {t('এক মাসের বেতন')} ({className})
                        </span>
                        <b>{t('অফিস নির্ধারণ করবে')}</b>
                      </div>
                    ) : (
                      <div className="adm-sum-row">
                        <span>
                          {t('এক মাসের বেতন')} ({className})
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
                      <span>{t('মোট প্রদেয়')}</span>
                      <b>{money(total)}</b>
                    </div>
                  </div>
                  {prorated.rule === 'reduced' && (
                    <p className="adm-pay-note">
                      {t('এই মাসের ১১–২০ তারিখে আবেদন করায় এই মাসের বেতনে ৩০% কম — ৭০% প্রযোজ্য। পরের মাস থেকে পুরো বেতন।')}
                    </p>
                  )}
                  {prorated.rule === 'office' && (
                    <p className="adm-pay-note">
                      {t('২১ তারিখের পরে আবেদন করায় এই মাসের বেতন অফিস নির্ধারণ করবে। এখন শুধু ফরম ফি ৳১০০ দিতে হবে — অফিস থেকে বেতনের পরিমাণ জানিয়ে দেওয়া হবে।')}
                    </p>
                  )}

                  <div>
                    <label>{t('পেমেন্টের মাধ্যম')}</label>
                    <div className="adm-radios">
                      {(['বিকাশ', 'নগদ', 'অফিসে নগদ'] as const).map((v) => (
                        <label key={v} className="adm-radio">
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={form.paymentMethod === v}
                            onChange={() => set('paymentMethod', v)}
                          />{' '}
                          {t(v)}
                        </label>
                      ))}
                    </div>
                  </div>

                  {(form.paymentMethod === 'বিকাশ' || form.paymentMethod === 'নগদ') && (
                    <>
                      <p className="adm-pay-note">
                        {t('বিকাশ / নগদে')} {OFFICE_PHONE_BN} {t('নম্বরে টাকা পাঠিয়ে নিচে ট্রানজেকশন আইডি লিখুন।')}
                      </p>
                      <div>
                        <label>{t('ট্রানজেকশন আইডি (TrxID) *')}</label>
                        <input
                          value={form.trxId}
                          onChange={(e) => set('trxId', e.target.value)}
                          placeholder="TrxID"
                        />
                      </div>
                    </>
                  )}
                  {form.paymentMethod === 'অফিসে নগদ' && (
                    <p className="adm-pay-note">
                      {t('অফিসে এসে নগদে টাকা জমা দিন — ভর্তি নিশ্চিত হবে টাকা জমা দেওয়ার পর।')}
                    </p>
                  )}

                  {/* Payment-step errors (incl. the duplicate-TrxID error
                      from the server) show here, right under the TrxID
                      field, so the applicant sees why the submission was
                      refused. Step-1 errors still show at the top. */}
                  {err && <div className="err">{err}</div>}
                  <div className="adm-actions">
                    <button type="button" className="adm-back" onClick={() => setStep(1)}>
                      {t('← ফিরে যান')}
                    </button>
                    <button type="button" className="adm-submit" onClick={submit} disabled={sending}>
                      {sending ? t('জমা দেওয়া হচ্ছে…') : t('জমা দিন')}
                    </button>
                  </div>
                  <p className="muted" style={{ fontSize: 13 }}>
                    {t('জমা দেওয়ার পর অফিস থেকে পেমেন্ট যাচাই করে ভর্তি নিশ্চিত করা হবে।')}
                  </p>
                </>
              )}
            </>
          )}
        </div>
      </div>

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
