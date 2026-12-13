'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type AdmissionAdmin, type AdmissionDetail, type PublicClassDetail } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn, money, toBn } from '@/lib/utils';

// Admin inbox for online admission applications (ভর্তির আবেদন ফরম).
// The admin opens one, reviews the full form (names, guardian, addresses,
// mobiles, photo, payment + TrxID), then approves or rejects it.
// Approving auto-creates the Student AND clears the payment in one step
// (see backend routes/admissions.ts) — the admin never re-types the
// student. The created student's Unique ID and receipt number are shown
// right here, with links to the student and the receipt.
function streamLabel(a: AdmissionAdmin, fmt: ReturnType<typeof useFmt>): string {
  if (a.section) return `${fmt.institution(a.institution)} — ${fmt.section(a.section)}`;
  return a.stream ? fmt.institution(a.stream) : fmt.institution(a.institution);
}

export default function AdmissionsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const [list, setList] = useState<AdmissionAdmin[]>([]);
  const [classes, setClasses] = useState<PublicClassDetail[]>([]);
  const [filter, setFilter] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AdmissionDetail | null>(null);
  const [officeFee, setOfficeFee] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await api.listAdmissions(filter || undefined);
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
    api.publicClassDetails().then((r) => {
      if (r.ok) setClasses(r.data);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  // Class name + full monthly fee from the DB class list only (no code
  // fallback; the key itself / 0 when the class has no DB row).
  const classNameOf = (key: string) => classes.find((c) => c.key === key)?.name || key;
  const fullFeeOf = (key: string) => classes.find((c) => c.key === key)?.fee ?? 0;

  const prorationLabel = (a: AdmissionAdmin) =>
    a.proration === 'reduced'
      ? t('৩০% ছাড় (১১–২০ তারিখে আবেদন)')
      : a.proration === 'office'
        ? t('বেতন অফিস নির্ধারণ করবে (২১ তারিখের পরে আবেদন)')
        : '';

  const pending = list.filter((a) => a.status === 'pending').length;

  const open = async (a: AdmissionAdmin) => {
    if (openId === a.id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(a.id);
    setErr('');
    setMsg('');
    // Office-decided fee: pre-filled with the class's full monthly fee —
    // the admin changes it to the amount the office tells the student.
    setOfficeFee(a.proration === 'office' ? String(fullFeeOf(a.classKey)) : '');
    const r = await api.getAdmission(a.id);
    if (r.ok) setDetail(r.data);
    else setErr(r.error);
  };

  const decide = async (a: AdmissionAdmin, status: 'approved' | 'rejected') => {
    if (status === 'approved') {
      if (!confirm(t('অনুমোদন করলে এই আবেদন থেকে ছাত্র তৈরি হবে এবং পেমেন্ট (ভর্তি ফি + এই মাসের বেতন) পরিশোধিত হিসেবে ধরা হবে। নিশ্চিত?'))) return;
    } else if (!confirm(t('এই আবেদনটি বাতিল করবেন?'))) {
      return;
    }
    setBusy(true);
    // 21st+ admissions: the admin sets this month's fee at approval.
    const body: { status: 'approved' | 'rejected'; admissionMonthFee?: number } = { status };
    if (status === 'approved' && a.proration === 'office') {
      body.admissionMonthFee = Math.max(0, Math.round(Number(officeFee) || 0));
    }
    const r = await api.updateAdmission(a.id, body);
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    if (status === 'approved') {
      setMsg(
        t('অনুমোদিত হয়েছে। ছাত্র যোগ হয়েছে (Unique ID: {id}), রসিদ নং {receipt}। এই মাসের বেতন পরিশোধিত।', {
          id: r.data.student.uniqueId,
          receipt: r.data.receiptNo,
        }),
      );
    } else {
      setMsg(t('আবেদনটি বাতিল হয়েছে।'));
    }
    setOpenId(null);
    setDetail(null);
    load();
  };

  const del = async (a: AdmissionAdmin) => {
    if (!confirm(t('এই আবেদনটি মুছবেন?'))) return;
    const r = await api.deleteAdmission(a.id);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('আবেদন মুছা হয়েছে।'));
    if (openId === a.id) {
      setOpenId(null);
      setDetail(null);
    }
    load();
  };

  const when = (a: AdmissionAdmin) => {
    const date = fmt.date(a.createdAt.slice(0, 10)) || '';
    const time = a.createdAt ? fmt.num(a.createdAt.slice(11, 16)) : '';
    return time ? `${date} ${time}` : date;
  };

  const statusBadge = (a: AdmissionAdmin) =>
    a.status === 'approved' ? (
      <span className="badge" style={{ background: '#16a34a', color: '#fff' }}>{t('অনুমোদিত')}</span>
    ) : a.status === 'rejected' ? (
      <span className="badge" style={{ background: '#a83232', color: '#fff' }}>{t('বাতিল হয়েছে')}</span>
    ) : (
      <span className="badge" style={{ background: '#d97706', color: '#fff' }}>{t('নতুন')}</span>
    );

  const field = (label: string, value: string) =>
    value ? (
      <p style={{ margin: '2px 0' }}>
        <span className="muted">{label}: </span>
        {value}
      </p>
    ) : null;

  // Behavior answers (2026-12-08 redesign): stored as a JSON map; old
  // rows have ''. Returns [question, answer] pairs in form order.
  const behaviorAnswers = (b: string): [string, string][] => {
    if (!b) return [];
    try {
      const o = JSON.parse(b) as Record<string, string>;
      const labels: Record<string, string> = {
        mobile: 'মোবাইল ব্যবহার',
        behavior: 'সাধারণ আচরণ',
        obeys: 'পিতা-মাতার কথা শোনে',
        study: 'পড়ালেখায় আগ্রহ',
        religion: 'ধর্মীয় আগ্রহ',
      };
      return Object.keys(labels)
        .filter((k) => o[k])
        .map((k) => [t(labels[k]), t(o[k])] as [string, string]);
    } catch {
      return [];
    }
  };

  // Document upload (2026-12-08 redesign): image → thumbnail, PDF → link.
  const docView = (label: string, dataUrl: string) => {
    if (!dataUrl) return null;
    if (dataUrl.startsWith('data:application/pdf')) {
      return (
        <p style={{ margin: '2px 0' }}>
          <span className="muted">{label}: </span>
          <a href={dataUrl} target="_blank" rel="noreferrer">
            {t('PDF খুলুন')}
          </a>
        </p>
      );
    }
    return (
      <div style={{ margin: '6px 0' }}>
        <div className="muted" style={{ fontSize: 13 }}>
          {label}
        </div>
        <img
          src={dataUrl}
          alt={label}
          style={{ maxWidth: 220, border: '1px solid #d7dee8', borderRadius: 8, marginTop: 4 }}
        />
      </div>
    );
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ভর্তির আবেদন')}</h1>
      <p className="muted">
        {t('মোট {total}টি আবেদন | {pending}টি নতুন', { total: fmt.num(list.length), pending: fmt.num(pending) })}
      </p>
      <div className="row" style={{ marginBottom: 12 }}>
        <div>
          <label>{t('অবস্থা')}</label>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">{t('সব')}</option>
            <option value="pending">{t('নতুন')}</option>
            <option value="approved">{t('অনুমোদিত')}</option>
            <option value="rejected">{t('বাতিল হয়েছে')}</option>
          </select>
        </div>
      </div>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো ভর্তির আবেদন আসেনি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((a) => {
            const isOpen = openId === a.id;
            const d = isOpen && detail && detail.id === a.id ? detail : null;
            return (
              <article
                className="notice-card"
                key={a.id}
                style={a.status === 'pending' ? { background: '#eef4ff' } : undefined}
              >
                <div className="notice-head" onClick={() => open(a)} style={{ cursor: 'pointer' }}>
                  <b>{a.studentNameBn}</b>
                  <span className="muted">{when(a)}</span>
                </div>
                <div className="muted" style={{ fontSize: 14 }}>
                  {t(classNameOf(a.classKey))}
                  {streamLabel(a, fmt) ? ` • ${streamLabel(a, fmt)}` : ''} • {a.mobile1}
                </div>
                <p style={{ margin: '6px 0' }}>
                  {fmt.method(a.paymentMethod)}
                  {a.trxId ? ` • TrxID: ${a.trxId}` : ''} • {t('মোট')} {fmt.money(a.amount)}
                  {prorationLabel(a) ? ` • ${prorationLabel(a)}` : ''}
                </p>
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {statusBadge(a)}
                  {a.status === 'approved' && a.receiptNo && (
                    <Link className="btn small secondary" href={`/receipt/${a.receiptNo}`}>
                      {t('রসিদ')} {fmt.num(a.receiptNo)}
                    </Link>
                  )}
                  {a.status === 'approved' && a.studentId && (
                    <Link className="btn small secondary" href={`/students/${a.studentId}`}>
                      {t('ছাত্র দেখুন')}
                    </Link>
                  )}
                  <span style={{ flex: 1 }} />
                  <button type="button" className="btn small" onClick={() => open(a)}>
                    {isOpen ? t('বন্ধ করুন') : t('বিস্তারিত')}
                  </button>
                  {a.status !== 'approved' && (
                    <button type="button" className="btn small danger" onClick={() => del(a)}>
                      {t('মুছুন')}
                    </button>
                  )}
                </div>

                {isOpen && d && (
                  <div style={{ marginTop: 14, borderTop: '1px solid #d7dee8', paddingTop: 12 }}>
                    {d.photo && <img src={d.photo} alt="" style={{ width: 120, height: 150, objectFit: 'cover', border: '1px solid #d7dee8', borderRadius: 8, marginBottom: 8 }} />}
                    {field(t('নাম (ইংরেজি)'), d.studentNameEn)}
                    {field(t('নাম (আরবি)'), d.studentNameAr)}
                    {field(t('পিতার নাম'), [d.fatherNameBn, d.fatherNameEn, d.fatherNameAr].filter(Boolean).join(' / '))}
                    {field(t('মাতার নাম'), [d.motherNameBn, d.motherNameEn, d.motherNameAr].filter(Boolean).join(' / '))}
                    {field(t('অভিভাবক'), d.guardianName + (d.guardianRelation ? ` (${d.guardianRelation})` : ''))}
                    {field(t('স্থায়ী ঠিকানা'), [d.permVillage, d.permPostOffice, d.permUpazila, d.permDistrict].filter(Boolean).join(', '))}
                    {field(t('বর্তমান ঠিকানা'), [d.curVillage, d.curPostOffice, d.curUpazila, d.curDistrict].filter(Boolean).join(', '))}
                    {field(t('জন্ম তারিখ'), d.dob)}
                    {field(t('পূর্বের প্রতিষ্ঠান'), d.prevInstitution + (d.prevClass ? ` (${d.prevClass})` : ''))}
                    {field(t('জাতীয়তা'), d.nationality)}
                    {field(t('ধর্ম'), d.religion)}
                    {field(t('লিঙ্গ'), d.gender)}
                    {field(t('রক্তের গ্রুপ'), d.bloodGroup)}
                    {field(t('বর্তমান প্রতিষ্ঠানের নাম'), d.currentInstitution)}
                    {field(t('পিতার পেশা'), d.fatherOccupation)}
                    {field(t('মাতার পেশা'), d.motherOccupation)}
                    {field(t('পিতার হোয়াটসঅ্যাপ'), d.fatherWhatsapp)}
                    {field(t('মোবাইল ১'), d.mobile1 + (d.mobile1Relation ? ` (${d.mobile1Relation})` : ''))}
                    {field(t('মোবাইল ২'), d.mobile2 + (d.mobile2Relation ? ` (${d.mobile2Relation})` : ''))}
                    {field(t('মোবাইল ৩'), d.mobile3 + (d.mobile3Relation ? ` (${d.mobile3Relation})` : ''))}
                    {behaviorAnswers(d.behavior).length > 0 && (
                      <div style={{ marginTop: 8 }}>
                        <p style={{ margin: '2px 0' }}>
                          <span className="muted">{t('আচরণ ও দক্ষতা')}: </span>
                        </p>
                        {behaviorAnswers(d.behavior).map(([q, a]) => (
                          <p key={q} style={{ margin: '2px 0 2px 12px' }}>
                            • {q}: <b>{a}</b>
                          </p>
                        ))}
                      </div>
                    )}
                    {docView(t('জন্মনিবন্ধন সনদের ফটোকপি'), d.birthCertDoc)}
                    {docView(t('শিক্ষার্থীর পাসপোর্ট সাইজ ছবি'), d.passportPhotoDoc)}
                    <p style={{ margin: '8px 0 0' }}>
                      <span className="muted">{t('পেমেন্ট')}: </span>
                      {t('ভর্তি ফি')} {fmt.money(d.formFee)} + {t('এই মাসের বেতন')} {fmt.money(d.monthlyFee)} = <b>{fmt.money(d.amount)}</b>
                      {' • '}
                      {fmt.method(d.paymentMethod)}
                      {d.trxId ? ` • TrxID: ${d.trxId}` : ''}
                    </p>
                    {prorationLabel(d) && (
                      <p style={{ margin: '6px 0 0', color: '#92400e' }}>{prorationLabel(d)}</p>
                    )}
                    {a.status === 'pending' && a.proration === 'office' && (
                      <div style={{ marginTop: 12 }}>
                        <label>{t('এই মাসের বেতন (টাকা) — অফিস নির্ধারণ করবে *')}</label>
                        <input
                          type="number"
                          min={0}
                          value={officeFee}
                          onChange={(e) => setOfficeFee(e.target.value)}
                          placeholder={t('অফিস থেকে ছাত্রকে জানানো পরিমাণ')}
                        />
                        <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                          {t('২১ তারিখের পরে ভর্তি হওয়ায় এই মাসের বেতনের কোনো নির্দিষ্ট নিয়ম নেই — অফিস যে পরিমাণ ঠিক করবে, সেটাই এখানে লিখুন। ০ লিখলে এই মাসের কোনো বেতন ধরা হবে না।')}
                        </div>
                      </div>
                    )}
                    {a.status === 'pending' && (
                      <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="btn" onClick={() => decide(a, 'approved')} disabled={busy}>
                          {busy ? t('প্রক্রিয়া চলছে…') : t('✓ অনুমোদন করুন — ছাত্র যোগ + পেমেন্ট পরিশোধিত')}
                        </button>
                        <button type="button" className="btn secondary" onClick={() => decide(a, 'rejected')} disabled={busy}>
                          {t('প্রত্যাখ্যান করুন')}
                        </button>
                      </div>
                    )}
                    {a.status === 'approved' && (
                      <p style={{ marginTop: 10, color: '#14532d' }}>
                        {t('অনুমোদিত — ছাত্র তৈরি হয়েছে এবং এই মাসের বেতন পরিশোধিত।')}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
