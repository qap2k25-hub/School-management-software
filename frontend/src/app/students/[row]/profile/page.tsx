'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  api,
  type LedgerData,
  type PublicNotice,
  type ReceiptData,
  type Student,
  type StudentDetailData,
  type StudySheetAdmin,
} from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { useLang, useFmt } from '@/lib/i18n';
import { classBn, fmtDateBn, money, monthLabelBn, toBn } from '@/lib/utils';
import Ledger from '@/components/Ledger';
import { AdmissionSummaryRows, admissionSummaryOf } from '@/components/AdmissionFee';
import CollectForm from '@/components/CollectForm';
import Receipt from '@/components/Receipt';
import { EmptyState } from '@/components/graphics';

// Admin student profile (2026-12-08, approved mockup v3): the profile opens
// in the SAME system as the student dashboard — same profile card, same
// menu/sections, one section at a time, notices open by default — MINUS
// chat, notifications and routine. Read-only for the photo (no camera
// badge): photo/mobile changes stay in the student edit form on /students.
// Data comes from the admin endpoints (/api/students/:row, /api/sheets);
// nothing here writes as the student. The existing /students/[row] detail
// page (ledger + history) stays reachable from the list and from here.
export default function StudentProfilePage({ params }: { params: { row: string } }) {
  const row = params.row;
  const { bootstrap } = useBootstrap();
  const { t, lang } = useLang();
  const fmt = useFmt();
  const [d, setD] = useState<StudentDetailData | null>(null);
  const [notices, setNotices] = useState<PublicNotice[]>([]);
  const [err, setErr] = useState('');

  // Admin password reset (2026-12-09): back to the guardian mobile.
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  const [resetErr, setResetErr] = useState('');

  // Fee collect (same flow as /students/[row]).
  const [collectMonth, setCollectMonth] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  // Hamburger menu — notices open by default, one section at a time
  // (same as the student dashboard).
  const [menuOpen, setMenuOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>('notices');
  const [infoExpanded, setInfoExpanded] = useState(false);
  const [noticesExpanded, setNoticesExpanded] = useState(false);
  const [sheets, setSheets] = useState<StudySheetAdmin[]>([]);
  const [sheetsLoaded, setSheetsLoaded] = useState(false);
  const [sheetsErr, setSheetsErr] = useState('');
  const [openSheet, setOpenSheet] = useState<StudySheetAdmin | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuItems: { key: string; label: string; id: string; isNew?: boolean }[] = [
    { key: 'info', label: 'আমার তথ্য', id: 'student-my-info' },
    { key: 'fee', label: 'ফি', id: 'student-fee' },
    { key: 'history', label: 'পেমেন্টের ইতিহাস', id: 'student-payment-history' },
    { key: 'sheets', label: 'শীট', id: 'student-sheets', isNew: true },
    { key: 'notices', label: 'নোটিশ', id: 'student-notices' },
    { key: 'download', label: 'ডাউনলোড', id: 'student-download' },
    { key: 'result', label: 'রেজাল্ট', id: 'student-result' },
    { key: 'edit', label: 'ছবি ও মোবাইল', id: 'student-profile-edit' },
    { key: 'settings', label: 'সেটিং', id: 'student-settings' },
  ];
  const revealSection = (key: string, id: string) => {
    setMenuOpen(false);
    const closing = openSection === key;
    setOpenSection(closing ? null : key);
    // Opening the sheets section always starts at the list, not a reader
    // left open from before.
    if (key === 'sheets' && !closing) setOpenSheet(null);
    if (!closing) {
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  };
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const load = useCallback(async () => {
    const r = await api.get<StudentDetailData>('/api/students/' + row);
    if (!r.ok) setErr(r.error);
    else setD(r.data);
  }, [row]);

  // Reset the student's password to the guardian mobile (the initial
  // default). Confirm first — the reset logs the student out everywhere
  // and the student must log in again with the guardian mobile.
  const resetPassword = async () => {
    if (!confirm(t('এই ছাত্রের পাসওয়ার্ড অভিভাবকের মোবাইল নম্বরে ফিরিয়ে দেওয়া হবে। ছাত্র এরপর সেই নম্বর দিয়ে লগইন করে সেটিং থেকে আবার পাসওয়ার্ড বদলাতে পারবে। নিশ্চিত?'))) return;
    setResetBusy(true);
    setResetMsg('');
    setResetErr('');
    const r = await api.post('/api/students/' + row + '/reset-password');
    setResetBusy(false);
    if (r.ok) setResetMsg(t('পাসওয়ার্ড অভিভাবকের মোবাইলে ফিরিয়ে দেওয়া হয়েছে।'));
    else setResetErr(r.error);
  };
  useEffect(() => {
    load();
    api.publicNotices().then((r) => {
      if (r.ok) setNotices(r.data);
    });
  }, [load]);

  // Study sheets — this class's sheets only (admin list, metadata only),
  // loaded lazily the first time the section opens.
  useEffect(() => {
    if (openSection !== 'sheets' || sheetsLoaded || !d) return;
    let alive = true;
    api.listSheets().then((r) => {
      if (!alive) return;
      setSheetsLoaded(true);
      if (r.ok) setSheets((r.data || []).filter((sh) => sh.className === d.student.className));
      else setSheetsErr(r.error);
    });
    return () => {
      alive = false;
    };
  }, [openSection, sheetsLoaded, d]);

  if (err) return <div className="err">{err}</div>;
  if (!d) return <p>{t('লোড হচ্ছে…')}</p>;
  const student: Student = d.student;
  const ledger: LedgerData = d.ledger;
  const photo = student.photo || '';
  // Fee-progress ring — same rule as the student dashboard: billable months
  // are paid/partly/due only; partly counts as not-fully-paid.
  const billableMonths = (ledger.months || []).filter(
    (m) => m.status === 'paid' || m.status === 'partly' || m.status === 'due',
  );
  const paidMonths = billableMonths.filter((m) => m.status === 'paid');
  const ringPct =
    billableMonths.length === 0 ? 100 : Math.round((100 * paidMonths.length) / billableMonths.length);
  const ringMonthsLeft = billableMonths.length - paidMonths.length;
  const ringCirc = 2 * Math.PI * 43;
  const divisionBn =
    student.division === 'Science' ? t('বিজ্ঞান')
    : student.division === 'Arts' ? t('মানবিক')
    : student.division === 'Commerce' ? t('ব্যবসায় শিক্ষা') : '';
  // Months the admin can collect now (due/partly) — for the due row.
  const payable = (ledger.months || []).filter((m) => m.status === 'due' || m.status === 'partly');
  const payableTotal = payable.reduce((sum, m) => sum + m.due, 0);

  // Payment history, one row per PAYMENT (2026-12-09, separate receipt
  // per payment): lines sharing a receipt number are one payment — a
  // later payment for the same months is a separate row with its own
  // date and receipt link, never merged into the earlier payment.
  // Same grouping as /payments. The old flat per-line table had a
  // duplicate React key when one receipt had two lines in the same
  // month (e.g. Oct exam + Oct sheet).
  type PaymentGroup = {
    receiptNo: string; date: string; months: string[]; heads: string[]; total: number; voided: boolean;
  };
  const headBn = (h: string) => (h === 'Tuition Fee' || h === 'বেতন' ? 'মাসিক ফি' : h);
  const groupsByReceipt = new Map<string, PaymentGroup>();
  (d.payments || []).forEach((p) => {
    let g = groupsByReceipt.get(p.receiptNo);
    if (!g) {
      g = { receiptNo: p.receiptNo, date: p.date || '', months: [], heads: [], total: 0, voided: true };
      groupsByReceipt.set(p.receiptNo, g);
    }
    if (!g.months.includes(p.month)) g.months.push(p.month);
    const hb = headBn(p.head);
    if (!g.heads.includes(hb)) g.heads.push(hb);
    g.total += p.amount;
    if (p.status !== 'বাতিল' && !p.void) g.voided = false;
    if (p.date && (!g.date || p.date < g.date)) g.date = p.date;
  });
  const paymentGroups = [...groupsByReceipt.values()]
    .map((g) => ({ ...g, months: [...g.months].sort() }))
    .sort((a, b) => b.date.localeCompare(a.date) || (parseInt(b.receiptNo) || 0) - (parseInt(a.receiptNo) || 0));

  // "আমার তথ্য" — same 6-group / 28-row layout as the student dashboard.
  const infoVal = (v: string | number | null | undefined): string => {
    const s = v === null || v === undefined ? '' : String(v).trim();
    return s || '—';
  };
  const infoGroups: { title: string; rows: { label: string; value: string }[] }[] = [
    {
      title: t('শিক্ষার্থী'),
      rows: [
        { label: t('নাম'), value: infoVal(student.name) },
        { label: t('নাম (English)'), value: infoVal(student.nameEn) },
        { label: t('জন্ম তারিখ'), value: student.dob ? fmt.date(student.dob) : '—' },
        { label: t('জাতীয়তা'), value: infoVal(student.nationality) },
        { label: t('ধর্ম'), value: infoVal(student.religion) },
      ],
    },
    {
      title: t('পিতা-মাতা'),
      rows: [
        { label: t('পিতার নাম (বাংলায়)'), value: infoVal(student.fatherName) },
        { label: t('পিতার নাম (ইংরেজিতে)'), value: infoVal(student.fatherNameEn) },
        { label: t('মাতার নাম (বাংলায়)'), value: infoVal(student.motherName) },
        { label: t('মাতার নাম (ইংরেজিতে)'), value: infoVal(student.motherNameEn) },
      ],
    },
    {
      title: t('অভিভাবক'),
      rows: [
        { label: t('অভিভাবকের নাম'), value: infoVal(student.guardianName) },
        { label: t('সম্পর্ক'), value: infoVal(student.guardianRelation) },
        { label: t('মোবাইল (অভিভাবক)'), value: infoVal(student.mobile) },
        { label: t('মোবাইল ২'), value: infoVal(student.mobile2) },
        { label: t('মোবাইল ৩'), value: infoVal(student.mobile3) },
      ],
    },
    {
      title: t('স্থায়ী ঠিকানা'),
      rows: [
        { label: t('গ্রাম'), value: infoVal(student.permVillage) },
        { label: t('ডাকঘর'), value: infoVal(student.permPostOffice) },
        { label: t('উপজেলা'), value: infoVal(student.permUpazila) },
        { label: t('জেলা'), value: infoVal(student.permDistrict) },
      ],
    },
    {
      title: t('বর্তমান ঠিকানা'),
      rows: [
        { label: t('গ্রাম'), value: infoVal(student.curVillage) },
        { label: t('ডাকঘর'), value: infoVal(student.curPostOffice) },
        { label: t('উপজেলা'), value: infoVal(student.curUpazila) },
        { label: t('জেলা'), value: infoVal(student.curDistrict) },
      ],
    },
    {
      title: t('ভর্তির তথ্য'),
      rows: [
        { label: t('শ্রেণি'), value: infoVal(fmt.className(student.className)) },
        { label: t('সেকশন'), value: student.section ? fmt.section(student.section) : '—' },
        { label: t('শিফট'), value: student.shift ? t(student.shift) : '—' },
        { label: t('গ্রুপ'), value: divisionBn || infoVal(student.division) },
        { label: t('সেশন'), value: student.sessionYear ? fmt.num(student.sessionYear) : '—' },
        { label: t('অবস্থা'), value: student.status ? t(student.status) : '—' },
        { label: t('প্রতিষ্ঠান'), value: student.institution ? fmt.institution(student.institution) : '—' },
        { label: t('প্রোগ্রাম'), value: student.program ? fmt.program(student.program) : '—' },
        { label: t('পূর্বের প্রতিষ্ঠান'), value: infoVal(student.prevInstitution) },
        { label: t('পূর্বের শ্রেণি'), value: infoVal(student.prevClass) },
        { label: t('ভর্তির তারিখ'), value: student.admissionDate ? fmt.date(student.admissionDate) : '—' },
        { label: t('মাসিক ফি'), value: `৳${fmt.num(student.monthlyFee)}` },
      ],
    },
  ];
  // Collapsed by default: first 3 groups (12 rows); "আরও দেখুন" shows all 6.
  const infoVisibleGroups = infoExpanded ? infoGroups : infoGroups.slice(0, 3);

  // Notices come latest-first from the API — show the LATEST 4 first.
  const noticesOrdered = notices; // API already returns latest first
  const noticesShown = noticesExpanded ? noticesOrdered : noticesOrdered.slice(0, 4);

  return (
    <div className="student-wrap">
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <Link className="btn secondary small" href="/students">
          {t('← ছাত্র তালিকা')}
        </Link>
        <Link className="btn secondary small" href={`/students/${row}`}>
          {t('বিস্তারিত')}
        </Link>
      </div>

      {/* Profile card — same design as the student dashboard, but the ring
          is display-only here (no camera badge, no photo picker). */}
      <section className="panel student-ring-panel">
        <div className="student-menu-wrap" ref={menuRef}>
          <button
            type="button"
            className="student-menu-btn"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={t('মেনু')}
            aria-expanded={menuOpen}
          >
            <span />
            <span />
            <span />
          </button>
          <span className="student-menu-title">{t('ছাত্রের প্রোফাইল')}</span>
          {menuOpen && (
            <nav className="student-menu" aria-label={t('মেনু')}>
              {menuItems.map((item) => (
                <button key={item.id} type="button" className="student-menu-item" onClick={() => revealSection(item.key, item.id)}>
                  {t(item.label)}
                  <span className="student-menu-item-right">
                    {item.isNew && <span className="student-menu-new">{t('নতুন')}</span>}
                    <span aria-hidden="true">›</span>
                  </span>
                </button>
              ))}
            </nav>
          )}
        </div>
        <div className="student-ring-card">
          <div className="student-ring" role="img" aria-label={t('ফি পরিশোধের হার')}>
            <svg width="100" height="100" viewBox="0 0 100 100" role="img" aria-label={t('ফি পরিশোধের হার')}>
              <defs>
                <linearGradient id="studentRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#00a884" />
                  <stop offset="100%" stopColor="#0b3d5c" />
                </linearGradient>
              </defs>
              <circle cx="50" cy="50" r="43" fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="9" />
              <circle
                cx="50"
                cy="50"
                r="43"
                fill="none"
                stroke="url(#studentRingGrad)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringCirc * (1 - ringPct / 100)}
                transform="rotate(-90 50 50)"
              />
            </svg>
            {photo ? (
              <img src={photo} alt="" className="student-ring-photo" />
            ) : (
              <span className="student-ring-photo student-ring-fallback" aria-hidden="true">
                {student.name ? student.name.charAt(0) : '?'}
              </span>
            )}
          </div>
          <div className="student-ring-info">
            <p className="student-ring-name">{student.name}</p>
            <p className="student-ring-sub">
              {fmt.className(student.className)} {t('শ্রেণি')}
              {divisionBn ? ` • ${divisionBn}` : ''} • {t('রোল')} {student.roll ? fmt.num(student.roll) : '—'}
            </p>
            <p className="student-ring-id">{student.uniqueId}</p>
            <p className="student-ring-pct">
              {billableMonths.length === 0 ? (
                t('এখনো কোনো ফি নেই')
              ) : (
                <>
                  <b>{fmt.num(ringPct)}%</b> {t('ফি পরিশোধিত')}
                </>
              )}
            </p>
            {billableMonths.length > 0 && (
              <p className="student-ring-sub">
                {fmt.num(paidMonths.length)} {t('মাস দেওয়া হয়েছে')} • {fmt.num(ringMonthsLeft)} {t('মাস বাকি')}
              </p>
            )}
          </div>
        </div>
        <div className="student-ring-due">
          {payable.length > 0 ? (
            <>
              <span>
                {fmt.num(payable.length)} {t('মাসের বকেয়া')}
              </span>
              <b style={{ color: '#d32f2f' }}>
                {t('বকেয়া')} ৳{fmt.num(payableTotal)}
              </b>
            </>
          ) : (
            <b style={{ color: '#087868' }}>{t('সব ফি পরিশোধিত')}</b>
          )}
        </div>
        {/* Card buttons (2026-12-08, user's correction on mockup v3): THREE
            pills — ফি দিন, রেজাল্ট, আমার তথ্য. শীট stays in the ☰ menu only.
            student-ring-btns-three drops the font to 14px so the longest
            label fits on a 360px phone (measured: আমার তথ্য + 16px icon
            ≈ 90px vs 96px available per button; at 15px it would be
            ≈ 95px — too tight). */}
        <div className="student-ring-btns student-ring-btns-three">
          <button type="button" className="btn btn-pay" onClick={() => revealSection('fee', 'student-fee')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <circle cx="12" cy="12" r="2.5" />
              <path d="M6 12h.01M18 12h.01" />
            </svg>
            {t('ফি দিন')}
          </button>
          <button type="button" className="btn btn-result" onClick={() => revealSection('result', 'student-result')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M3 3v18h18" />
              <path d="M8 17v-5M13 17V8M18 17v-8" />
            </svg>
            {t('রেজাল্ট')}
          </button>
          <button type="button" className="btn btn-info" onClick={() => revealSection('info', 'student-my-info')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
            </svg>
            {t('আমার তথ্য')}
          </button>
        </div>
      </section>

      {/* "আমার তথ্য" — read-only, collapsed by default (first 3 groups). */}
      {openSection === 'info' && (
      <section className="panel" id="student-my-info">
        <h2>{t('ছাত্রের তথ্য')}</h2>
        <p className="muted student-info-sub">{t('ভর্তির ফর্মে দেওয়া তথ্য')}</p>
        <div className={infoExpanded ? '' : 'student-info-collapsed'}>
          {infoVisibleGroups.map((g) => (
            <div key={g.title} className="student-info-group">
              <h3>{g.title}</h3>
              {g.rows.map((r) => (
                <div key={r.label} className="student-info-row">
                  <span className="student-info-label">{r.label}</span>
                  <span className="student-info-value">{r.value}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>)}
      {openSection === 'info' && (
        <button type="button" className="student-info-more" onClick={() => setInfoExpanded((v) => !v)}>
          {infoExpanded ? t('কম দেখুন') : t('আরও দেখুন')}
          <span aria-hidden="true">{infoExpanded ? '∧' : '∨'}</span>
        </button>
      )}

      {/* Fees & dues — same ledger + collect flow as /students/[row]. */}
      {openSection === 'fee' && (
      <section className="panel" id="student-fee">
        <h2>{t('ফি ও বকেয়া')}</h2>
        <p>
          {t('মোট বকেয়া:')} <b>৳{fmt.num(ledger.totalDue || 0)}</b> &nbsp;•&nbsp; {t('পরিশোধিত পর্যন্ত:')}{' '}
          <b>{ledger.paidThrough ? fmt.month(ledger.paidThrough) : '—'}</b>
        </p>
        <Ledger
          ledger={ledger}
          onCollect={(m) => {
            setCollectMonth(m);
            setReceipt(null);
          }}
        />
        {/* Admission one-time fee (2026-12-13): snapshot heads +
            total/paid/due, when the student has a charge. Collecting
            it happens in the collect form below / ফি আদায় page. */}
        {(() => {
          const admission = admissionSummaryOf(ledger, d);
          if (!admission) return null;
          return (
            <div className="panel" style={{ marginTop: 14, marginBottom: 0 }}>
              <h3 style={{ margin: '0 0 4px' }}>{t('ভর্তির এককালীন ফি')}</h3>
              <AdmissionSummaryRows summary={admission} />
            </div>
          );
        })()}
      </section>)}
      {openSection === 'fee' && collectMonth && (
        <CollectForm
          student={student}
          ledger={ledger}
          presetMonth={collectMonth}
          feeCategories={(bootstrap?.feeCategories || []).map((c) => c.name)}
          onDone={(data) => {
            setReceipt(data.receipt);
            setCollectMonth(null);
            load();
          }}
        />
      )}
      {openSection === 'fee' && receipt && (
        <div className="panel">
          <h2>
            {t('রশিদ')} — {receipt.receiptNo}
          </h2>
          <Receipt receipt={receipt} />
          <div style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => window.print()}>
              {t('প্রিন্ট')}
            </button>{' '}
            <Link className="btn secondary" href={`/receipt/${receipt.receiptNo}`}>
              {t('রশিদ পাতা')}
            </Link>
          </div>
        </div>
      )}

      {/* Payment history — one row per payment (see grouping above). */}
      {openSection === 'history' && (
      <section className="panel" id="student-payment-history">
        <h2>{t('পেমেন্টের ইতিহাস')}</h2>
        {paymentGroups.length === 0 ? (
          <p className="muted">{t('এখনো কোনো পেমেন্ট নেই।')}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('রশিদ')}</th>
                <th>{t('তারিখ')}</th>
                <th>{t('মাস')}</th>
                <th>{t('খাত')}</th>
                <th>{t('টাকা')}</th>
                <th>{t('অবস্থা')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {paymentGroups.map((g) => (
                <tr key={g.receiptNo}>
                  <td>{g.receiptNo}</td>
                  <td>{fmt.date(g.date)}</td>
                  <td>{g.months.map((m) => fmt.month(m)).join(', ')}</td>
                  <td>{g.heads.map((h) => fmt.feeHead(h)).join(' + ')}</td>
                  <td>{fmt.money(g.total)}</td>
                  <td>{lang === 'en' ? (g.voided ? 'Void' : 'Active') : g.voided ? 'বাতিল' : 'সক্রিয়'}</td>
                  <td>
                    <Link className="btn small secondary" href={`/receipt/${g.receiptNo}`}>
                      {t('রশিদ')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>)}

      {/* Study sheets — this class's sheets in serial order; tap a row to
          read it in the app, or the download icon to save the PDF. */}
      {openSection === 'sheets' && (
      <section className="panel" id="student-sheets">
        <h2>{t('শীট')}</h2>
        <p className="muted student-info-sub">{t('ক্লাসের পড়ার শীট')}</p>
        {openSheet ? (
          <div className="student-sheet-reader">
            <div className="student-sheet-reader-bar">
              <button
                type="button"
                className="student-sheet-back"
                onClick={() => setOpenSheet(null)}
                aria-label={t('তালিকায় ফিরুন')}
              >
                ←
              </button>
              <b className="student-sheet-reader-title">{openSheet.title}</b>
            </div>
            <p className="muted" style={{ margin: '0 0 10px', fontSize: 14 }}>
              {openSheet.subject}
              {openSheet.date ? ` • ${fmt.date(openSheet.date)}` : ''}
            </p>
            <iframe
              title={openSheet.title}
              src={`/api/student/sheets/${openSheet.id}/file`}
              className="student-sheet-frame"
            />
            <a
              className="btn student-sheet-download"
              href={`/api/student/sheets/${openSheet.id}/file?download=1`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              {t('ডাউনলোড')}
            </a>
          </div>
        ) : sheetsErr ? (
          <p className="err">{sheetsErr}</p>
        ) : !sheetsLoaded ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : sheets.length === 0 ? (
          <p className="muted">{t('এখনো কোনো শীট দেওয়া হয়নি।')}</p>
        ) : (
          <div className="student-sheet-list">
            {sheets.map((sh, i) => (
              <div
                key={sh.id}
                className="student-sheet-row"
                role="button"
                tabIndex={0}
                onClick={() => setOpenSheet(sh)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setOpenSheet(sh);
                  }
                }}
              >
                <span className="student-sheet-num" aria-hidden="true">{fmt.num(i + 1)}</span>
                <span className="student-sheet-main">
                  <b>{sh.title}</b>
                  <span className="muted">
                    {sh.subject}
                    {sh.date ? ` • ${fmt.date(sh.date)}` : ''}
                  </span>
                </span>
                <a
                  href={`/api/student/sheets/${sh.id}/file?download=1`}
                  className="student-sheet-dl"
                  aria-label={`${t('ডাউনলোড')} — ${sh.title}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
                  </svg>
                </a>
              </div>
            ))}
          </div>
        )}
      </section>)}

      {/* Notices — open by default; latest 4 first, "আরও দেখুন" for older. */}
      {openSection === 'notices' && (
      <section className="panel" id="student-notices">
        <h2>{t('নোটিশ')}</h2>
        {notices.length === 0 ? (
          <p className="muted">{t('এখনো কোনো নোটিশ প্রকাশিত হয়নি।')}</p>
        ) : (
          noticesShown.map((n) => (
            <div key={n.id} style={{ marginBottom: 12 }}>
              <b>{n.title}</b> <span className="muted">({fmt.date(n.date)})</span>
              {n.body && <p className="muted" style={{ margin: '4px 0 0' }}>{n.body}</p>}
            </div>
          ))
        )}
      </section>)}
      {openSection === 'notices' && notices.length > 4 && (
        <button type="button" className="student-info-more" onClick={() => setNoticesExpanded((v) => !v)}>
          {noticesExpanded ? t('কম দেখুন') : t('আরও দেখুন')}
          <span aria-hidden="true">{noticesExpanded ? '∧' : '∨'}</span>
        </button>
      )}

      {/* Download — placeholder (content later, same as student dashboard) */}
      {openSection === 'download' && (
      <section className="panel" id="student-download">
        <h2>{t('ডাউনলোড')}</h2>
        <EmptyState kind="generic">{t('শীঘ্রই আসছে।')}</EmptyState>
      </section>)}

      {/* Result — placeholder (content later, same as student dashboard) */}
      {openSection === 'result' && (
      <section className="panel" id="student-result">
        <h2>{t('রেজাল্ট')}</h2>
        <EmptyState kind="generic">{t('শীঘ্রই আসছে।')}</EmptyState>
      </section>)}

      {/* Photo & mobile — read-only here; changes stay in the student edit
          form on /students. */}
      {openSection === 'edit' && (
      <section className="panel" id="student-profile-edit">
        <h2>{t('ছবি ও মোবাইল')}</h2>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 12 }}>
          {photo ? (
            <img
              src={photo}
              alt=""
              style={{ width: 90, height: 112, objectFit: 'cover', border: '1px solid #d7dee8', borderRadius: 8 }}
            />
          ) : (
            <span
              aria-hidden="true"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 90, height: 112, borderRadius: 8, color: '#fff',
                fontSize: 40, fontWeight: 800, background: 'linear-gradient(135deg, #0b3d5c, #087868)',
              }}
            >
              {student.name ? student.name.charAt(0) : '?'}
            </span>
          )}
          <div>
            <div>
              <b>{t('মোবাইল:')}</b> {student.mobile || '—'}
            </div>
            <div>
              <b>{t('মোবাইল ২:')}</b> {student.mobile2 || '—'}
              {student.mobile2Relation ? ` (${student.mobile2Relation})` : ''}
            </div>
            <div>
              <b>{t('মোবাইল ৩:')}</b> {student.mobile3 || '—'}
              {student.mobile3Relation ? ` (${student.mobile3Relation})` : ''}
            </div>
          </div>
        </div>
        <p className="muted">{t('ছবি ও মোবাইল বদলাতে ছাত্র তালিকায় গিয়ে সম্পাদনা করুন।')}</p>
        <Link className="btn secondary" href="/students">
          {t('ছাত্র তালিকায় যান')}
        </Link>
      </section>)}

      {/* Settings — read-only login info for this student. */}
      {openSection === 'settings' && (
      <section className="panel" id="student-settings">
        <h2>{t('লগইন তথ্য')}</h2>
        <p>
          <b>{t('স্টুডেন্ট আইডি:')}</b> {student.uniqueId}
        </p>
        <p>
          <b>{t('পাসওয়ার্ড:')}</b> {t('অভিভাবকের মোবাইল নম্বর')} ({student.mobile || '—'})
        </p>
        <p className="muted">
          {t('ছাত্র /student/login পাতায় এই আইডি ও অভিভাবকের মোবাইল নম্বর দিয়ে লগইন করে।')}
        </p>
        <div style={{ marginTop: 14 }}>
          <button type="button" className="btn secondary" onClick={resetPassword} disabled={resetBusy}>
            {resetBusy ? t('রিসেট হচ্ছে…') : t('পাসওয়ার্ড রিসেট')}
          </button>
          {resetMsg && <p style={{ color: '#087868', marginTop: 8 }}>{resetMsg}</p>}
          {resetErr && <p className="err" style={{ marginTop: 8 }}>{resetErr}</p>}
        </div>
      </section>)}
    </div>
  );
}
