'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type FeeComponentKey, type LedgerData, type LedgerMonth, type PublicNotice, type Student, type StudentAttendanceData, type StudentLedgerData, type StudentPayment, type StudentResult, type StudentResultsData, type StudySheet } from '@/lib/api';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { useLang } from '@/lib/i18n';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { classBn, fmtDateBn, money, monthLabelBn, toBn } from '@/lib/utils';
import { COMP_ORDER, addMonth, compExpected, compLabel, compPct, compRem, PAY_RETURN_KEY, readPaySelection, savePaySelection } from '@/lib/feeComponents';
import Ledger from '@/components/Ledger';
import { AdmissionPaySelect, AdmissionSummaryRows, admissionSummaryOf, parseAdmissionPayAmount, pendingAdmissionPayment } from '@/components/AdmissionFee';
import PublicRoutine from '@/components/PublicRoutine';
import InstallApp from '@/components/InstallApp';
import { EmptyState } from '@/components/graphics';
import { disablePush, enablePush, getPushState, type PushState } from '@/lib/push';

// ---- Fee components ----
// The helpers live in @/lib/feeComponents (shared with the separate
// payment page /student/pay) so both derive amounts from the same rules.

// Student dashboard — the logged-in student sees ONLY their own data:
// profile, fee & dues (12-month ledger), payment history, their class's
// routine, notices, online fee payment (bKash/Nagad send-money + TrxID,
// approved by the admin), and their own photo/mobile/password.
// ডাউনলোড is a placeholder for now ("শীঘ্রই আসছে") — its content
// will be added later; no fake data is shown. রেজাল্ট is live
// (Phase 4, 2026-12-09): own published results + report-card print.
export default function StudentDashboardPage() {
  const { features } = useDivisionSwitches();
  const info = usePublicInfo();
  const router = useRouter();
  const { t } = useLang();
  const [data, setData] = useState<StudentLedgerData | null>(null);
  const [notices, setNotices] = useState<PublicNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  // Pay-fee form — component-level selection (2026-12-08, approved
  // dashboard mockup v1 Part 3 + two-level selection): `selected` maps a
  // month to the fee components chosen for this payment. A month tick
  // selects the whole month's unpaid components; the chips inside select
  // parts. Only selected components are totalled and paid.
  const [selected, setSelected] = useState<Record<string, FeeComponentKey[]>>({});
  // Admission one-time fee in the same payment (2026-12-13): tick +
  // amount (prefilled with the full due once loaded, editable for a
  // partial payment). Unticked by default, like the monthly chips.
  const [admChecked, setAdmChecked] = useState(false);
  const [admAmountStr, setAdmAmountStr] = useState('');
  // The pay form itself lives on its own page (/student/pay, 2026-12-09)
  // — this page keeps only the selection; the button below navigates there.

  // Profile edit (photo + guardian mobile).
  const [photo, setPhoto] = useState('');
  const [mobile, setMobile] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileErr, setProfileErr] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Hamburger menu (2026-12-07, approved mockup): ☰ at the top-left of
  // the profile card; opens a dropdown that reveals each section.
  // 2026-12-08: the নোটিশ section is OPEN by default on dashboard load
  // (approved 2026-12-08) — one section at a time; opening another
  // section closes it, tapping নোটিশ again closes it (profile-only).
  const [menuOpen, setMenuOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>('notices');
  // "আমার তথ্য" panel — all 5 groups shown at once (2026-12-09, user:
  // only the important fields; no "আরও দেখুন" collapse any more).
  // Notices "আরও দেখুন" — collapsed by default (latest 4 only).
  const [noticesExpanded, setNoticesExpanded] = useState(false);
  // Study sheets (2026-12-08): own class's sheets, loaded lazily on
  // first open. Download-only (2026-12-08, user decision): no in-app
  // PDF viewing at all — tapping a sheet row downloads the PDF
  // directly (the phone's own viewer opens it). The PDF.js reader,
  // iframe reader and "PDF খুলুন" button were all removed.
  const [sheets, setSheets] = useState<StudySheet[]>([]);
  const [sheetsLoaded, setSheetsLoaded] = useState(false);
  const [sheetsErr, setSheetsErr] = useState('');
  // Attendance (Phase 4, 2026-12-09): own attendance, loaded lazily
  // the first time the section opens; the month picker reloads. A
  // failed load is retried on the next open (same pattern as sheets).
  // Preview limit: the preview frontend proxies /api/* to the
  // PRODUCTION backend, which has no attendance endpoint until main
  // deploys — so on preview this shows the plain API error. Expected,
  // not a bug.
  const [attMonth, setAttMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [attData, setAttData] = useState<StudentAttendanceData | null>(null);
  const [attLoading, setAttLoading] = useState(false);
  const [attErr, setAttErr] = useState('');
  const attLoadedMonthRef = useRef('');
  // Results (Phase 4, 2026-12-09): own published results, loaded
  // FRESH every time the section opens — fully auto-dynamic: the exam
  // list, exam names, subjects and marks all come from
  // GET /api/student/results at open time, so any exam the admin
  // creates/publishes appears automatically with no code change and
  // no deploy. A failed load is retried on the next open.
  const [resultsData, setResultsData] = useState<StudentResultsData | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsErr, setResultsErr] = useState('');
  const [expandedResultId, setExpandedResultId] = useState<number | null>(null);
  // Report-card print view: the one exam being printed/previewed.
  const [printExam, setPrintExam] = useState<StudentResult | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfErr, setPdfErr] = useState('');
  const reportCardRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  // 2026-12-08 (user): only 4 items in the ☰ menu. ফি, রুটিন, শীট,
  // ক্লাস চ্যাট and পেমেন্টের ইতিহাস are hidden from the menu — their
  // sections stay and are reached from the profile-card pills
  // (পেমেন্টের ইতিহাস has no pill). নোটিফিকেশন and ছবি ও মোবাইল also
  // left the menu — their controls live inside the সেটিং section below
  // (not sub-menus). ডাউনলোড also removed (placeholder, not needed) —
  // its section is gone entirely.
  const menuItems: { key: string; label: string; id: string; isNew?: boolean }[] = [
    { key: 'info', label: 'আমার তথ্য', id: 'student-my-info' },
    { key: 'notices', label: 'নোটিশ', id: 'student-notices' },
    ...(features.result ? [{ key: 'result', label: 'রেজাল্ট', id: 'student-result' }] : []),
    ...(features.attendance ? [{ key: 'attendance', label: 'হাজিরা', id: 'student-attendance' }] : []),
    { key: 'settings', label: 'সেটিং', id: 'student-settings' },
  ];
  const revealSection = (key: string, id: string) => {
    setMenuOpen(false);
    const closing = openSection === key;
    setOpenSection(closing ? null : key);
    if (!closing) {
      // Scroll after React renders the newly shown section.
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

  // Deep link /student#notifications (from the chat page menu): open
  // Settings and land on the notification controls inside it
  // (2026-12-08 — নোটিফিকেশন moved into সেটিং, no separate section).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash !== '#notifications') return;
    setOpenSection('settings');
    setTimeout(() => document.getElementById('notifications')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  }, []);

  // Change password.
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwErr, setPwErr] = useState('');
  const [pwMsg, setPwMsg] = useState('');

  // Class-chat unread count for the bell.
  const [unread, setUnread] = useState(0);

  // Push notifications (moved here from the chat page 2026-12-07 — the
  // chat is a fixed full screen now, so nothing may sit below it).
  const [pushState, setPushState] = useState<PushState>('off');
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState('');

  useEffect(() => {
    getPushState().then((s) => setPushState(s));
  }, []);

  const togglePush = async () => {
    setPushBusy(true);
    setPushMsg('');
    if (pushState === 'on') {
      const r = await disablePush();
      setPushBusy(false);
      if (r.ok) {
        setPushState('off');
        setPushMsg(t('নোটিফিকেশন বন্ধ হয়েছে।'));
      } else {
        setPushMsg(r.error || '');
      }
    } else {
      const r = await enablePush();
      setPushBusy(false);
      if (r.ok) {
        setPushState('on');
        setPushMsg(t('নোটিফিকেশন চালু হয়েছে — নতুন মেসেজ এলে ফোনের উপরে জানানো হবে।'));
      } else {
        setPushMsg(r.error || '');
        getPushState().then((s) => setPushState(s));
      }
    }
  };

  const load = useCallback(async () => {
    const r = await api.studentLedger();
    if (!r.ok) {
      router.replace('/student/login');
      return;
    }
    setData(r.data);
    setPhoto(r.data.student.photo || '');
    setMobile(r.data.student.mobile || '');
    setLoading(false);
  }, [router]);

  useEffect(() => {
    load();
    api.publicNotices().then((r) => {
      if (r.ok) setNotices(r.data);
    });
  }, [load]);

  // Payment-page round trip (2026-12-09): coming back from /student/pay
  // re-opens the pay section, and the selection saved before navigating
  // is restored (components with nothing left to pay are dropped; the
  // payment page itself does the full pending validation).
  const payRestoredRef = useRef(false);
  useEffect(() => {
    if (!data || payRestoredRef.current) return;
    payRestoredRef.current = true;
    let reopen = false;
    try {
      if (sessionStorage.getItem(PAY_RETURN_KEY) === '1') {
        sessionStorage.removeItem(PAY_RETURN_KEY);
        reopen = true;
      }
    } catch {
      // Storage unavailable — the dashboard simply opens as usual.
    }
    const saved = readPaySelection();
    if (saved) {
      const kept: Record<string, FeeComponentKey[]> = {};
      saved.months.forEach((ym) => {
        const m = (data.ledger.months || []).find((x) => x.month === ym);
        if (!m) return;
        const list = (saved.components[ym] || []).filter((c) => compRem(m, c) > 0);
        if (list.length > 0) kept[ym] = list;
      });
      if (Object.keys(kept).length > 0) setSelected(kept);
    }
    // Admission fee: restore a ticked amount from the handoff (clamped
    // to the current due, dropped when a payment covering it is already
    // pending); otherwise prefill the amount box with the full due.
    const adm = admissionSummaryOf(data.ledger, data);
    if (adm && adm.due > 0) {
      if (saved?.admissionAmount && !pendingAdmissionPayment(data.pendingPayments)) {
        setAdmChecked(true);
        setAdmAmountStr(String(Math.min(saved.admissionAmount, adm.due)));
      } else {
        setAdmAmountStr(String(adm.due));
      }
    }
    if (reopen) {
      setOpenSection('pay');
      setTimeout(() => document.getElementById('student-pay')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    }
  }, [data]);

  // Class-chat unread count for the bell — refresh every 30s while the
  // tab is visible (the chat page itself clears the count on open).
  useEffect(() => {
    let alive = true;
    const fetchUnread = async () => {
      const r = await api.chatUnread();
      if (alive && r.ok) setUnread(r.data.unread);
    };
    fetchUnread();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') fetchUnread();
    }, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  // Study sheets — loaded lazily the first time the section opens (own
  // class only, server-enforced). A fresh load after a failed one is
  // retried on the next open.
  useEffect(() => {
    if (openSection !== 'sheets' || sheetsLoaded) return;
    let alive = true;
    api.studentSheets().then((r) => {
      if (!alive) return;
      setSheetsLoaded(true);
      if (r.ok) setSheets(r.data);
      else setSheetsErr(r.error);
    });
    return () => {
      alive = false;
    };
  }, [openSection, sheetsLoaded]);

  // Attendance — load on first open, and again whenever the picked
  // month changes while the section is open. The ref records the last
  // month that loaded OK, so reopening the same month does not refetch.
  useEffect(() => {
    if (openSection !== 'attendance' || attLoadedMonthRef.current === attMonth) return;
    let alive = true;
    setAttLoading(true);
    setAttErr('');
    api.studentAttendance(attMonth).then((r) => {
      if (!alive) return;
      setAttLoading(false);
      if (r.ok) {
        setAttData(r.data);
        attLoadedMonthRef.current = attMonth;
      } else {
        setAttErr(r.error);
      }
    });
    return () => {
      alive = false;
    };
  }, [openSection, attMonth]);

  // Results — load fresh on EVERY open of the section, so an exam the
  // admin just published appears without reloading the whole page.
  // Nothing about the exams is cached or hardcoded anywhere here.
  useEffect(() => {
    if (openSection !== 'result') return;
    let alive = true;
    setResultsLoading(true);
    setResultsErr('');
    api.studentResults().then((r) => {
      if (!alive) return;
      setResultsLoading(false);
      if (r.ok) setResultsData(r.data);
      else setResultsErr(r.error);
    });
    return () => {
      alive = false;
    };
  }, [openSection]);

  // Logout (2026-12-08, user instruction with circled screenshot): a
  // লগআউট button at the top-right of the dashboard band. Clears the
  // student session (server deletes the session row + clears the
  // qap_student_session cookie) and goes back to the student login.
  const handleLogout = async () => {
    try {
      await api.studentLogout();
    } catch {
      // Even if the call fails, the local session is unusable — still
      // send the student to the login page.
    }
    router.replace('/student/login');
  };

  if (loading || !data) {
    return (
      <div className="student-wrap">
        <p className="muted">{t('লোড হচ্ছে…')}</p>
      </div>
    );
  }

  const student: Student = data.student;
  const ledger: LedgerData = data.ledger;
  // Attendance labels (Phase 4): the API sends lowercase English
  // status and markedVia — the UI renders Bengali.
  const attStatusBn = (s: string) => (s === 'present' ? 'উপস্থিত' : s === 'late' ? 'দেরি' : s === 'absent' ? 'অনুপস্থিত' : s);
  const attStatusColor = (s: string) => (s === 'present' ? '#087868' : s === 'late' ? '#8a6d00' : s === 'absent' ? '#b3261e' : '#44546a');
  const attViaBn = (v: string) => (v === 'rfid' ? 'কার্ড' : v === 'manual' ? 'ম্যানুয়াল' : v);
  // Result exam-type labels (Phase 4): the API sends lowercase
  // English type — the UI renders Bengali. No exam names, subjects
  // or marks are hardcoded anywhere; all of it comes from the API.
  const resultTypeBn = (type: string) =>
    type === 'weekly' ? 'সাপ্তাহিক পরীক্ষা' : type === 'monthly' ? 'মাসিক পরীক্ষা' : type === 'model' ? 'মডেল টেস্ট' : type;

  // Report card — open the print view for one exam (its own data,
  // already loaded from the list; no extra fetch needed). The card
  // renders below in .print-area, so window.print() prints only it
  // (same pattern as the receipt page).
  const openReportCard = (exam: StudentResult) => {
    setPrintExam(exam);
    setPdfErr('');
    setTimeout(() => document.getElementById('student-report-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  // Report-card PDF download — same html2canvas + jsPDF pattern as
  // the receipt page (dynamically imported, A4 portrait here instead
  // of A5 landscape). The browser's own text rendering keeps Bengali
  // conjuncts correct; no server PDF engine is needed.
  const downloadReportPdf = async () => {
    const el = reportCardRef.current?.querySelector('.result-report-card') as HTMLElement | null;
    if (!el || !printExam) return;
    setPdfBusy(true);
    setPdfErr('');
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false });
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = 210;
      const pageH = 297;
      const imgW = pageW;
      const imgH = (canvas.height * imgW) / canvas.width;
      if (imgH <= pageH) {
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, imgW, imgH);
      } else {
        const h = pageH;
        const w = (canvas.width * h) / canvas.height;
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageW - w) / 2, 0, w, h);
      }
      pdf.save(`ReportCard-${printExam.id}.pdf`);
    } catch {
      setPdfErr(t('PDF ডাউনলোড করা যায়নি। আবার চেষ্টা করুন।'));
    }
    setPdfBusy(false);
  };
  // (month, component) pairs already covered by a pending online payment
  // — those components can never be selected again until the request is
  // approved or rejected. A pending request without a stored selection
  // covers all components of its months (legacy / full payment).
  const pendingPairs = new Set<string>();
  (data.pendingPayments || []).forEach((p) => {
    // Admission-only request: covers no monthly components, whatever
    // month value the backend stored on it.
    if (Number(p.admissionAmount) > 0 && !p.components && !(p.months && p.months.length)) return;
    const months = (p.months && p.months.length ? p.months : [p.month]).filter(Boolean);
    months.forEach((ym) => {
      const keys = p.components && p.components[ym] ? p.components[ym] : COMP_ORDER;
      keys.forEach((c) => pendingPairs.add(ym + '|' + c));
    });
  });
  const isPending = (ym: string, c: FeeComponentKey) => pendingPairs.has(ym + '|' + c);
  // Components of a month the student may choose right now: unpaid and
  // not pending.
  const selectableComps = (m: LedgerMonth): FeeComponentKey[] =>
    COMP_ORDER.filter((c) => compRem(m, c) > 0 && !isPending(m.month, c));
  // Months the student may pay now: due or partly paid, with at least one
  // selectable component.
  const payable = (ledger.months || []).filter(
    (m) => (m.status === 'due' || m.status === 'partly') && selectableComps(m).length > 0,
  );
  // Current selection: months with ≥1 chosen component, and its total.
  const selectedMonths = Object.keys(selected)
    .filter((ym) => (selected[ym] || []).length > 0)
    .sort();
  const monthOf = (ym: string) => (ledger.months || []).find((m) => m.month === ym);
  const selectedCount = selectedMonths.reduce((a, ym) => a + (selected[ym] || []).length, 0);
  const selectedTotal = selectedMonths.reduce((sum, ym) => {
    const m = monthOf(ym);
    if (!m) return sum;
    return sum + (selected[ym] || []).reduce((a, c) => a + compRem(m, c), 0);
  }, 0);
  // Admission one-time fee (2026-12-13): absent on older backends →
  // admDue 0 → no card, no change to the monthly flow. A pending
  // payment already covering it blocks selecting it again.
  const admission = admissionSummaryOf(ledger, data);
  const admDue = admission && admission.due > 0 ? admission.due : 0;
  const admPending = admDue > 0 ? pendingAdmissionPayment(data.pendingPayments) : null;
  const admPayAmount =
    admDue > 0 && admChecked && !admPending ? parseAdmissionPayAmount(admAmountStr, admDue) : null;
  const admInvalid = admDue > 0 && admChecked && !admPending && admPayAmount === null;
  const payTotal = selectedTotal + (admPayAmount || 0);
  const payCount = selectedCount + (admPayAmount ? 1 : 0);
  const toggleComponent = (m: LedgerMonth, c: FeeComponentKey) => {
    setSelected((prev) => {
      const cur = prev[m.month] || [];
      const next = cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c];
      return { ...prev, [m.month]: next };
    });
  };
  const toggleMonth = (m: LedgerMonth) => {
    const avail = selectableComps(m);
    setSelected((prev) => {
      const cur = prev[m.month] || [];
      const allOn = avail.length > 0 && avail.every((c) => cur.includes(c));
      return { ...prev, [m.month]: allOn ? [] : [...avail] };
    });
  };
  // Fee-progress ring (design 7, 2026-12-07): billable months are the
  // months from the admission month through the current month — statuses
  // paid/partly/due only ('upcoming' and pre-admission months never count).
  // Partly-paid months count as not-fully-paid.
  const billableMonths = (ledger.months || []).filter(
    (m) => m.status === 'paid' || m.status === 'partly' || m.status === 'due',
  );
  const paidMonths = billableMonths.filter((m) => m.status === 'paid');
  // Paid list, grouped BY PAYMENT (2026-12-08, approved mockup v1): one
  // block per receipt number. A month split across two payments appears
  // in two blocks; one receipt covering three months is one block.
  type PaidBlockEntry = { month: string; labelBn: string; tuition: number; exam: number; sheet: number; total: number; full: boolean };
  type PaidBlock = { receiptNo: string; date: string; entries: PaidBlockEntry[]; total: number };
  const blocksByReceipt = new Map<string, PaidBlock>();
  (ledger.months || []).forEach((m) => {
    (m.receipts || []).forEach((r) => {
      const total = (r.tuition || 0) + (r.exam || 0) + (r.sheet || 0);
      if (total <= 0) return;
      const expected = compExpected(m, 'tuition') + compExpected(m, 'exam') + compExpected(m, 'sheet');
      const entry: PaidBlockEntry = {
        month: m.month, labelBn: m.labelBn,
        tuition: r.tuition || 0, exam: r.exam || 0, sheet: r.sheet || 0, total,
        full: expected > 0 && total >= expected,
      };
      let b = blocksByReceipt.get(r.receiptNo);
      if (!b) {
        b = { receiptNo: r.receiptNo, date: r.date || '', entries: [], total: 0 };
        blocksByReceipt.set(r.receiptNo, b);
      }
      b.entries.push(entry);
      b.total += total;
      if (r.date && (!b.date || r.date < b.date)) b.date = r.date;
    });
  });
  // Older backends send no per-month receipts — build the same per-payment
  // blocks from the raw payment rows instead (grouped by receipt number,
  // with the component split per month). The old per-month tuition join
  // merged a later payment into its month and dropped exam/sheet amounts.
  if (blocksByReceipt.size === 0) {
    (data.payments || [])
      .filter((p) => p.status !== 'বাতিল' && !p.void)
      .forEach((p) => {
        const m = monthOf(p.month);
        if (!m) return;
        const c = p.head === 'Tuition Fee' || p.head === 'বেতন' ? 'tuition'
          : p.head === 'পরীক্ষার ফি' ? 'exam'
          : p.head === 'শীট ফি' ? 'sheet' : null;
        if (!c) return;
        let b = blocksByReceipt.get(p.receiptNo);
        if (!b) {
          b = { receiptNo: p.receiptNo, date: p.date || '', entries: [], total: 0 };
          blocksByReceipt.set(p.receiptNo, b);
        }
        let e = b.entries.find((x) => x.month === p.month);
        if (!e) {
          e = { month: m.month, labelBn: m.labelBn, tuition: 0, exam: 0, sheet: 0, total: 0, full: false };
          b.entries.push(e);
        }
        e[c] += p.amount;
        e.total += p.amount;
        b.total += p.amount;
        if (p.date && (!b.date || p.date < b.date)) b.date = p.date;
      });
    blocksByReceipt.forEach((b) => {
      b.entries.forEach((e) => {
        const m = monthOf(e.month);
        const expected = m ? compExpected(m, 'tuition') + compExpected(m, 'exam') + compExpected(m, 'sheet') : 0;
        e.full = expected > 0 && e.total >= expected;
      });
    });
  }
  const paidBlocks = [...blocksByReceipt.values()]
    .map((b) => ({ ...b, entries: [...b.entries].sort((x, y) => x.month.localeCompare(y.month)) }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.receiptNo.localeCompare(a.receiptNo));
  const paidTotal = paidBlocks.reduce((sum, b) => sum + b.total, 0);
  const paidCompTotals = paidBlocks.reduce(
    (acc, b) => {
      b.entries.forEach((e) => {
        acc.tuition += e.tuition;
        acc.exam += e.exam;
        acc.sheet += e.sheet;
      });
      return acc;
    },
    { tuition: 0, exam: 0, sheet: 0 },
  );
  const fullyPaidCount = (ledger.months || []).filter((m) => m.status === 'paid').length;
  const hasMultiMonthBlock = paidBlocks.some((b) => b.entries.length > 1);
  // Block title: one month → its label; consecutive months → a range
  // ("অক্টোবর – ডিসেম্বর ২০২৬"); otherwise the months joined with ' ও '.
  const blockTitle = (b: PaidBlock): string => {
    const months = b.entries.map((e) => e.month).sort();
    if (months.length === 1) return monthLabelBn(months[0]);
    const consecutive = months.every((ym, i) => i === 0 || ym === addMonth(months[i - 1], 1));
    if (consecutive) {
      const first = monthLabelBn(months[0]);
      const last = monthLabelBn(months[months.length - 1]);
      const sameYear = first.split(' ')[1] === last.split(' ')[1];
      return sameYear ? first.split(' ')[0] + ' – ' + last : first + ' – ' + last;
    }
    const labels = months.map((ym) => monthLabelBn(ym));
    return labels.slice(0, -1).join(', ') + ' ও ' + labels[labels.length - 1];
  };
  // Block pill: what this receipt covers at a glance.
  const blockPill = (b: PaidBlock): string | null => {
    if (b.entries.length === 1 && b.entries[0].full) return null;
    if (b.entries.every((e) => e.full)) return toBn(b.entries.length) + ' মাস একসাথে';
    const sets = b.entries.map((e) => COMP_ORDER.filter((c) => (e[c] || 0) > 0).join('+'));
    if (sets.every((s) => s === sets[0])) {
      const keys = COMP_ORDER.filter((c) => (b.entries[0][c] || 0) > 0);
      return keys.length === 1 ? 'শুধু ' + compLabel(keys[0]) : keys.map(compLabel).join(' + ');
    }
    if (b.entries.some((e) => e.full)) return 'বাকি অংশ + নতুন মাস';
    return 'আংশিক পেমেন্ট';
  };
  // Month-status summary (mockup Part 4): fully-paid and partly-paid
  // months with their status pill.
  const monthStatusRows = (ledger.months || []).filter((m) => m.status === 'paid' || m.status === 'partly');
  const ringPct =
    billableMonths.length === 0 ? 100 : Math.round((100 * paidMonths.length) / billableMonths.length);
  const ringMonthsLeft = billableMonths.length - paidMonths.length;
  // Earliest month still owed (due or partly paid) — for the due row. The
  // "ফি দিন" button uses the earliest month with no payment already
  // waiting for admin approval (firstPayable).
  const earliestDue = (ledger.months || []).find((m) => m.status === 'due' || m.status === 'partly');
  const firstPayable = payable[0];
  // Total of the months that can be paid right now (due/partly, no payment
  // waiting) — shown in the profile due row and the pay section's total box.
  const payableTotal = payable.reduce((sum, m) => sum + m.due, 0);
  const divisionBn =
    student.division === 'Science' ? t('বিজ্ঞান') : student.division === 'Arts' ? t('মানবিক') : '';
  // SVG ring geometry (r=43, 100px ring): circumference for the progress arc.
  const ringCirc = 2 * Math.PI * 43;
  // The ledger's collect buttons open the pay form; upcoming months never
  // show a button (the student may only pay due months).
  const ledgerForView: LedgerData = {
    ...ledger,
    months: (ledger.months || []).map((m) => (m.status === 'upcoming' ? { ...m, hasCollect: false } : m)),
  };

  // Pay flow (2026-12-09): the pay form lives on its own page
  // (/student/pay, approved mockup design 2). The selection is saved
  // to sessionStorage and the student is navigated there; the payment
  // page re-validates it against a fresh ledger before submitting
  // through the same endpoint as the old inline form.
  const goToPayPage = (sel: Record<string, FeeComponentKey[]>) => {
    const months = Object.keys(sel).filter((ym) => (sel[ym] || []).length > 0).sort();
    // Admission-only payment (no monthly components) is allowed; an
    // invalid ticked admission amount never navigates.
    if (admInvalid) return;
    if (months.length === 0 && !admPayAmount) return;
    savePaySelection({
      months,
      components: sel,
      ...(admPayAmount ? { admissionAmount: admPayAmount } : {}),
    });
    setMsg('');
    router.push('/student/pay');
  };

  const openPay = (month: string) => {
    // A ticked-but-invalid admission amount must be fixed first —
    // show the pay section (with its error) instead of doing nothing.
    if (admInvalid) {
      setOpenSection('pay');
      setTimeout(() => document.getElementById('student-pay')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      return;
    }
    // Pre-select the whole month's unpaid components (the month tick),
    // then go straight to the payment page with that month selected.
    const m = monthOf(month);
    if (!m) return;
    const next = { ...selected, [month]: selectableComps(m) };
    setSelected(next);
    goToPayPage(next);
  };

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setProfileErr(t('JPG, PNG বা WebP ছবি দিন।'));
      return;
    }
    if (file.size > 1024 * 1024) {
      setProfileErr(t('ছবি ১ MB-এর বেশি হতে পারবে না।'));
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setPhoto(dataUrl);
      // Auto-save the photo at once (photo only — never send mobile here,
      // the mobile is the login password).
      setProfileBusy(true);
      setProfileErr('');
      setProfileMsg('');
      const r = await api.studentProfile({ photo: dataUrl });
      setProfileBusy(false);
      if (!r.ok) {
        setProfileErr(r.error);
        return;
      }
      setData((prev) => (prev ? { ...prev, student: r.data.student } : prev));
      setProfileMsg(t('ছবি সংরক্ষিত হয়েছে।'));
    };
    reader.readAsDataURL(file);
  };

  const removePhoto = async () => {
    const prevPhoto = photo;
    setPhoto('');
    setProfileBusy(true);
    setProfileErr('');
    setProfileMsg('');
    const r = await api.studentProfile({ photo: '' });
    setProfileBusy(false);
    if (!r.ok) {
      setPhoto(prevPhoto);
      setProfileErr(r.error);
      return;
    }
    setData((prev) => (prev ? { ...prev, student: r.data.student } : prev));
    setProfileMsg(t('ছবি মুছে ফেলা হয়েছে।'));
  };

  const saveProfile = async () => {
    setProfileBusy(true);
    setProfileErr('');
    setProfileMsg('');
    const r = await api.studentProfile({ photo, mobile: mobile.trim() });
    setProfileBusy(false);
    if (!r.ok) {
      setProfileErr(r.error);
      return;
    }
    setData((prev) => (prev ? { ...prev, student: r.data.student } : prev));
    setProfileMsg(
      r.data.passwordChanged
        ? t('সংরক্ষিত হয়েছে। মোবাইল নম্বর বদলেছে, তাই আপনার পাসওয়ার্ড এখন নতুন মোবাইল নম্বর।')
        : t('সংরক্ষিত হয়েছে।'),
    );
  };

  const changePassword = async () => {
    if (!curPw || !newPw) {
      setPwErr(t('সব ঘর পূরণ করুন।'));
      return;
    }
    if (newPw !== newPw2) {
      setPwErr(t('নতুন পাসওয়ার্ড দুটি মিলছে না।'));
      return;
    }
    setPwBusy(true);
    setPwErr('');
    setPwMsg('');
    const r = await api.studentChangePassword({ currentPassword: curPw, newPassword: newPw });
    setPwBusy(false);
    if (!r.ok) {
      setPwErr(r.error);
      return;
    }
    setCurPw('');
    setNewPw('');
    setNewPw2('');
    setPwMsg(t('পাসওয়ার্ড বদলে গেছে।'));
  };

  const statusBn = (s: string) =>
    s === 'PENDING' ? t('অপেক্ষমাণ') : s === 'APPROVED' ? t('অনুমোদিত') : s === 'REJECTED' ? t('বাতিল') : s;

  // "আমার তথ্য" — important admission-form fields only, read-only
  // (2026-12-09, user-approved keep-list: 5 groups, 16 rows).
  // All fields come from studentOut(); empty values show '—'
  // (students admitted before the admission form have blanks).
  const infoVal = (v: string | number | null | undefined): string => {
    const s = v === null || v === undefined ? '' : String(v).trim();
    return s || '—';
  };
  const infoGroups: { title: string; rows: { label: string; value: string }[] }[] = [
    {
      title: t('শিক্ষার্থী'),
      rows: [
        { label: t('নাম'), value: infoVal(student.name) },
        { label: t('জন্ম তারিখ'), value: student.dob ? fmtDateBn(student.dob) : '—' },
        { label: t('ধর্ম'), value: infoVal(student.religion) },
      ],
    },
    {
      title: t('পিতা-মাতা'),
      rows: [
        { label: t('পিতার নাম'), value: infoVal(student.fatherName) },
        { label: t('মাতার নাম'), value: infoVal(student.motherName) },
      ],
    },
    {
      title: t('অভিভাবক'),
      rows: [
        { label: t('অভিভাবকের নাম'), value: infoVal(student.guardianName) },
        { label: t('সম্পর্ক'), value: infoVal(student.guardianRelation) },
        { label: t('মোবাইল (অভিভাবক)'), value: infoVal(student.mobile) },
      ],
    },
    {
      title: t('স্থায়ী ঠিকানা'),
      rows: [
        { label: t('গ্রাম'), value: infoVal(student.permVillage) },
        { label: t('উপজেলা'), value: infoVal(student.permUpazila) },
        { label: t('জেলা'), value: infoVal(student.permDistrict) },
      ],
    },
    {
      title: t('ভর্তির তথ্য'),
      rows: [
        { label: t('শ্রেণি'), value: infoVal(classBn(student.className)) },
        { label: t('বিভাগ'), value: divisionBn || infoVal(student.division) },
        { label: t('ভর্তির তারিখ'), value: student.admissionDate ? fmtDateBn(student.admissionDate) : '—' },
      ],
    },
  ];

  // Notices come oldest-first from the API (homepage board order) — the
  // dashboard shows the LATEST 4 first; "আরও দেখুন" reveals older ones.
  const noticesOrdered = notices; // API already returns latest first
  const noticesShown = noticesExpanded ? noticesOrdered : noticesOrdered.slice(0, 4);

  return (
    <div className="student-wrap">
      {/* PWA install — shows only when the browser offers it (or iOS hint). */}
      <InstallApp />

      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}

      {/* Profile — design 7 (2026-12-07): fee-progress ring.
          Rebuilt 2026-12-07 23:40 to the approved mockup: 100px ring
          (tap it to change the photo, Facebook-style), compact 5-line
          info (no wrapping), no top header, edit section in its own
          panel below. No heading, no admission/guardian/mobile lines. */}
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
          <span className="student-menu-title">{t('আমার ড্যাশবোর্ড')}</span>
          <button
            type="button"
            className="student-logout-btn"
            onClick={handleLogout}
            aria-label={t('লগআউট')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>{t('লগআউট')}</span>
          </button>
          {menuOpen && (
            <nav className="student-menu" aria-label={t('মেনু')}>
              {menuItems.map((item) => (
                <button key={item.id} type="button" className="student-menu-item" onClick={() => revealSection(item.key, item.id)}>
                  {t(item.label)}
                  <span className="student-menu-item-right">
                    {item.isNew && <span className="student-menu-new">{t('নতুন')}</span>}
                    {item.key === 'chat' && unread > 0 && (
                      <span className="student-menu-badge">{toBn(unread)}</span>
                    )}
                    <span aria-hidden="true">›</span>
                  </span>
                </button>
              ))}
            </nav>
          )}
        </div>
        <div className="student-ring-card">
          <button
            type="button"
            className="student-ring student-ring-btn"
            onClick={() => photoInputRef.current?.click()}
            aria-label={t('ছবি বদলান')}
          >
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
            <span className="student-ring-cam" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#085850" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
          </button>
          <div className="student-ring-info">
            <p className="student-ring-name">{student.name}</p>
            <p className="student-ring-sub">
              {classBn(student.className)} {t('শ্রেণি')}
              {divisionBn ? ` • ${divisionBn}` : ''} • {t('রোল')} {student.roll || '—'}
            </p>
            <p className="student-ring-id">{student.uniqueId}</p>
            <p className="student-ring-pct">
              {billableMonths.length === 0 ? (
                t('এখনো কোনো ফি নেই')
              ) : (
                <>
                  <b>{toBn(ringPct)}%</b> {t('ফি পরিশোধিত')}
                </>
              )}
            </p>
            {billableMonths.length > 0 && (
              <p className="student-ring-sub">
                {toBn(paidMonths.length)} {t('মাস দেওয়া হয়েছে')} • {toBn(ringMonthsLeft)} {t('মাস বাকি')}
              </p>
            )}
          </div>
        </div>
        <div className="student-ring-due">
          {firstPayable ? (
            <>
              <span>
                {toBn(payable.length)} {t('মাসের বকেয়া')}
              </span>
              <b style={{ color: '#d32f2f' }}>
                {t('বকেয়া')} ৳{toBn(payableTotal)}
              </b>
            </>
          ) : earliestDue ? (
            <>
              <span>{earliestDue.labelBn}</span>
              <b style={{ color: '#8a6d00' }}>{t('পেমেন্ট অপেক্ষমাণ')}</b>
            </>
          ) : (
            <b style={{ color: '#087868' }}>{t('সব ফি পরিশোধিত')}</b>
          )}
        </div>
        <div className="student-ring-btns">
          <button
            type="button"
            className="btn btn-pay"
            onClick={() => {
              // Always enabled (2026-12-08, approved mockup): with dues it
              // opens the pay form for the first payable month; with 0 dues
              // it opens the all-paid view (paid months + receipts).
              if (firstPayable) openPay(firstPayable.month);
              else {
                setOpenSection('pay');
                setTimeout(() => document.getElementById('student-pay')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
              }
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <circle cx="12" cy="12" r="2.5" />
              <path d="M6 12h.01M18 12h.01" />
            </svg>
            {t('ফি দিন')}
          </button>
          <button type="button" className="btn btn-routine" onClick={() => revealSection('routine', 'student-routine')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            {t('রুটিন')}
          </button>
          {features.chat && (<Link href="/student/chat" className="btn btn-chat">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {t('চ্যাট')}
            {unread > 0 && <span className="student-chat-badge">{toBn(unread)}</span>}
          </Link>)}
          {/* 4th button is শীট (2026-12-08, approved mockup v1) — the
              নোটিশ button was replaced by it; নোটিশ stays in the ☰ menu
              and still opens by default on dashboard load. */}
          {features.sheet && (
          <button type="button" className="btn btn-sheet" onClick={() => revealSection('sheets', 'student-sheets')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
            </svg>
            {t('শীট')}
          </button>
          )}
        </div>
      </section>

      {openSection === 'fee' && !firstPayable && (
        <p className="muted" style={{ fontSize: 13, margin: '0 4px 14px' }}>
          {earliestDue
            ? t('এই মাসের পেমেন্ট অপেক্ষমাণ — অ্যাডমিন অনুমোদন করলে পরিশোধিত দেখাবে।')
            : t('এই মুহূর্তে দেওয়ার মতো কোনো বকেয়া নেই।')}
        </p>
      )}

      {/* "আমার তথ্য" — important admission-form info only, read-only
          (2026-12-09, user-approved keep-list). All 5 groups shown at
          once; no collapse. Design 8 gradient group bars. */}
      {openSection === 'info' && (
      <section className="panel student-my-info-v8" id="student-my-info">
        <h2>{t('আমার তথ্য')}</h2>
        <p className="muted student-info-sub">{t('ভর্তির ফর্মে দেওয়া তথ্য')}</p>
        <div>
          {infoGroups.map((g) => (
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

      {/* Photo & mobile edit — its own panel below the profile box.
          Hidden until opened from the ☰ menu (2026-12-08). */}
      {/* Class chat */}
      {openSection === 'chat' && (
      <section className="panel" id="student-class-chat">
        <h2>{t('ক্লাস চ্যাট')}</h2>
        <p className="muted">
          {classBn(student.className)} {t('শ্রেণি')} — {t('নিজের ক্লাসের সবাই একসাথে মেসেজ করতে পারবে।')}
          {unread > 0 && (
            <>
              {' '}
              <b>
                {t('নতুন মেসেজ:')} {toBn(unread)}
              </b>
            </>
          )}
        </p>
        <Link href="/student/chat" className="btn">
          {t('চ্যাট খুলুন')}
        </Link>
      </section>)}

      {/* Push notifications — moved here from the chat page (2026-12-07):
          the chat is a fixed full screen now, so nothing may sit below it. */}
      {/* Fees & dues */}
      {openSection === 'fee' && (
      <section className="panel" id="student-fee">
        <h2>{t('ফি ও বকেয়া')}</h2>
        <p>
          {t('মোট বকেয়া:')} <b>৳{toBn(ledger.totalDue || 0)}</b> &nbsp;•&nbsp; {t('পরিশোধিত পর্যন্ত:')}{' '}
          <b>{ledger.paidThrough ? monthLabelBn(ledger.paidThrough) : '—'}</b>
        </p>
        <Ledger ledger={ledgerForView} onCollect={openPay} collectLabel="এই মাসের ফি দিন" />
        {/* Admission one-time fee (2026-12-13): total/paid/due + heads.
            A due can be paid online from the ফি দিন section (alone or
            with monthly fees), or at the office as before. */}
        {admission && (
          <div className="panel" style={{ marginTop: 14, marginBottom: 0 }}>
            <h3 style={{ margin: '0 0 4px' }}>{t('ভর্তির এককালীন ফি')}</h3>
            <AdmissionSummaryRows summary={admission} />
            {admission.due > 0 && (
              <p className="muted" style={{ marginTop: 8 }}>{t('এই ফি ‘ফি দিন’ অংশ থেকে অনলাইনেও দেওয়া যাবে।')}</p>
            )}
          </div>
        )}
      </section>)}

      {/* Pay fee — component-level selection (2026-12-08, approved dashboard
          mockup v2, Part 3 style ONLY): month tick + component chips,
          combined-total box for selected components only, paid list grouped
          BY PAYMENT into blocks with one receipt button per block. */}
      {openSection === 'pay' && (
      <section className="panel" id="student-pay">
        <h2>{t('ফি দিন')}</h2>
        <p className="muted" style={{ marginTop: -6 }}>{t('আংশিক পেমেন্ট — ফি’র অংশ বেছে নেওয়া')}</p>
        {/* Admission one-time fee (2026-12-13): tick + amount (full due
            prefilled, partial editable), paid alone or together with
            the monthly components below in one request. Hidden when
            there is no admission due / older backend. */}
        {admDue > 0 && (
          <AdmissionPaySelect
            due={admDue}
            checked={admChecked}
            amount={admAmountStr}
            pendingAmount={admPending ? Number(admPending.admissionAmount) : undefined}
            onToggle={setAdmChecked}
            onAmount={setAdmAmountStr}
          />
        )}
        {ledger.totalDue === 0 && admDue === 0 && paidBlocks.length > 0 && (
          <div className="student-paid-box">
            <div className="student-paid-total">
              <span aria-hidden="true">✓</span> {t('সব ফি পরিশোধিত')}
            </div>
            <div className="student-paid-meta">
              {toBn(fullyPaidCount)} {t('মাসের ফি দেওয়া হয়েছে')} • {t('মোট')} ৳{toBn(paidTotal)}
              {(paidCompTotals.exam > 0 || paidCompTotals.sheet > 0) && (
                <>
                  <br />
                  {t('মাসিক')} ৳{toBn(paidCompTotals.tuition)} • {t('পরীক্ষা')} ৳{toBn(paidCompTotals.exam)} • {t('শীট')} ৳{toBn(paidCompTotals.sheet)}
                </>
              )}
            </div>
          </div>
        )}
        {payable.length > 0 && (
          <>
            <h3 className="student-due-h">{t('বকেয়া মাসগুলো')}</h3>
            <div className="student-due-months">
              {payable.map((m) => {
                const avail = selectableComps(m);
                const cur = selected[m.month] || [];
                const onCount = avail.filter((c) => cur.includes(c)).length;
                const allOn = avail.length > 0 && onCount === avail.length;
                return (
                  <div key={m.month} className={`student-due-month${onCount > 0 ? ' selected' : ''}`}>
                    <div className="student-due-month-label" style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={allOn}
                          ref={(el) => {
                            if (el) el.indeterminate = onCount > 0 && !allOn;
                          }}
                          onChange={() => toggleMonth(m)}
                          aria-label={m.labelBn}
                          style={{ width: 20, height: 20, flex: 'none', accentColor: '#087868' }}
                        />
                        <b>{m.labelBn}</b>
                        <span style={{ color: m.status === 'partly' ? '#8a6d00' : '#d32f2f', marginLeft: 'auto', whiteSpace: 'nowrap' }}>
                          {m.status === 'partly' ? t('আংশিক পরিশোধিত') : t('বাকি')}
                        </span>
                      </div>
                      <div className="student-comp-chips">
                        {COMP_ORDER.map((c) => {
                          const rem = compRem(m, c);
                          const exp = compExpected(m, c);
                          if (exp <= 0 && rem <= 0) return null;
                          if (rem <= 0) {
                            return (
                              <span key={c} className="student-comp-chip paid">
                                ✓ {t(compLabel(c))} ৳{toBn(exp)}
                              </span>
                            );
                          }
                          if (isPending(m.month, c)) {
                            return (
                              <span key={c} className="student-comp-chip pending">
                                {t(compLabel(c))} ৳{toBn(rem)} • {t('অপেক্ষমাণ')}
                              </span>
                            );
                          }
                          const on = cur.includes(c);
                          const pct = compPct(m, c);
                          return (
                            <button
                              key={c}
                              type="button"
                              className={`student-comp-chip${on ? ' on' : ''}`}
                              onClick={() => toggleComponent(m, c)}
                              aria-pressed={on}
                            >
                              {on ? '☑' : '☐'} {t(compLabel(c))} ৳{toBn(rem)}
                              {pct > 0 ? ` (${toBn(pct)}% ${t('ছাড়')})` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        {/* Combined total: monthly components + admission fee when
            ticked. Shown for an admission-only selection too (no
            payable months), so that payment can proceed on its own.
            The pay form lives on its own page (/student/pay) — the
            button navigates there with this selection. */}
        {payCount > 0 && (
          <div className="student-combined-box">
            <div className="student-combined-head">
              <b>{t('নির্বাচিত ফি')}</b>
              <span>
                {toBn(payCount)} {t('টি ফি নির্বাচিত')}
              </span>
            </div>
            <div className="student-combined-total">
              {t('মোট')} ৳{toBn(payTotal)}
            </div>
            <button
              type="button"
              className="student-combined-btn"
              disabled={admInvalid}
              onClick={() => goToPayPage(selected)}
            >
              {t('নির্বাচিত ফি পেমেন্ট করুন')}
            </button>
          </div>
        )}
        {payable.length === 0 && ledger.totalDue === 0 && admDue === 0 && (
          <p className="student-paid-note">
            {t('এই মুহূর্তে দেওয়ার মতো কোনো বকেয়া নেই, তাই এখন পেমেন্ট করা যাবে না। নতুন মাসের ফি এলে এখান থেকেই দিতে পারবেন।')}
          </p>
        )}
        {payable.length === 0 && earliestDue && (
          <p className="muted">{t('এই মাসের পেমেন্ট অপেক্ষমাণ — অ্যাডমিন অনুমোদন করলে পরিশোধিত দেখাবে।')}</p>
        )}
        {paidBlocks.length > 0 && (
          <>
            <h3 className="student-due-h">{t('পরিশোধিত পেমেন্ট')}</h3>
            <div className="student-paid-months">
              {paidBlocks.map((b) => {
                const pill = blockPill(b);
                return (
                  <div key={b.receiptNo} className={`student-paid-block${b.entries.length > 1 ? ' multi' : ''}`}>
                    <div className="student-paid-block-head">
                      <div style={{ minWidth: 0 }}>
                        <b>{blockTitle(b)}</b>
                        {b.date && (
                          <span style={{ marginLeft: 8, color: '#64748b', fontWeight: 400, whiteSpace: 'nowrap' }}>
                            • {fmtDateBn(b.date)}
                          </span>
                        )}
                        {pill && (
                          <span className="student-due-picked" style={{ marginLeft: 8 }}>
                            {pill}
                          </span>
                        )}
                      </div>
                      <b style={{ whiteSpace: 'nowrap' }}>
                        {b.entries.length > 1 ? `${t('মোট')} ৳${toBn(b.total)}` : `৳${toBn(b.total)}`}
                      </b>
                    </div>
                    {b.entries.length === 1 ? (
                      <div className="student-paid-block-lines">
                        {COMP_ORDER.filter((c) => (b.entries[0][c] || 0) > 0).map((c) => (
                          <div key={c}>
                            {t(compLabel(c))} ৳{toBn(b.entries[0][c])}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="student-paid-block-lines">
                        {b.entries.map((e) => (
                          <div key={e.month} className="student-paid-block-row">
                            <span>
                              {e.labelBn}
                              {e.full ? '' : ' — ' + COMP_ORDER.filter((c) => (e[c] || 0) > 0).map((c) => t(compLabel(c))).join(' + ')}
                            </span>
                            <b>৳{toBn(e.total)}</b>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="student-paid-block-foot">
                      <div className="student-paid-month-label">
                        {b.date && <span>{t('পরিশোধ:')} {fmtDateBn(b.date)}</span>}
                        <span>
                          {t('রশিদ নং')} {toBn(b.receiptNo)}
                        </span>
                      </div>
                      <Link href={`/receipt/${b.receiptNo}`} target="_blank" rel="noreferrer" className="student-receipt-btn">
                        {t('রশিদ ডাউনলোড')}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
            {hasMultiMonthBlock && (
              <p className="student-paid-note" style={{ background: '#eef8f4', borderColor: '#bfe6cf', color: '#1f2937' }}>
                {t('এক পেমেন্টের একটাই রশিদ — যেকোনো মাসের পাশে নয়, পুরো ব্লকের একটাই রশিদ বোতাম।')}
              </p>
            )}
          </>
        )}
        {monthStatusRows.length > 0 && (
          <>
            <h3 className="student-due-h">{t('মাসের অবস্থা')}</h3>
            <div className="student-paid-months">
              {monthStatusRows.map((m) => {
                const remaining = COMP_ORDER.filter((c) => compRem(m, c) > 0);
                return (
                  <div key={m.month} className="student-paid-month">
                    <div className="student-paid-month-label">
                      <b>{m.labelBn}</b>
                      {m.status === 'partly' && remaining.length > 0 && (
                        <span>
                          {remaining.map((c) => t(compLabel(c))).join(' ও ')} {t('বাকি')}
                        </span>
                      )}
                    </div>
                    <div className="student-paid-month-amt">
                      {m.status === 'paid' ? (
                        <span className="student-due-picked">✓ {t('সম্পূর্ণ পরিশোধিত')}</span>
                      ) : (
                        <span className="student-status-partly">{t('আংশিক')}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
        {(data.pendingPayments || []).length > 0 && (
          <div style={{ marginTop: 16 }}>
            <h3>{t('অপেক্ষমাণ পেমেন্ট')}</h3>
            {(data.pendingPayments || []).map((p: StudentPayment) => {
              const months = (p.months && p.months.length ? p.months : [p.month]).filter(Boolean);
              const monthText = p.components
                ? months
                    .map(
                      (ym) =>
                        monthLabelBn(ym) +
                        (p.components && p.components[ym]
                          ? ' (' + p.components[ym].map((c) => t(compLabel(c))).join(', ') + ')'
                          : ''),
                    )
                    .join(', ')
                : months.map((ym) => monthLabelBn(ym)).join(', ');
              // Admission fee included in this request (2026-12-13) —
              // an admission-only request has no months at all.
              const compText = [
                monthText,
                Number(p.admissionAmount) > 0
                  ? `${t('ভর্তির এককালীন ফি')} ৳${toBn(Number(p.admissionAmount))}`
                  : '',
              ]
                .filter(Boolean)
                .join(', ');
              return (
                <p key={p.id} className="muted">
                  {compText} — ৳{toBn(p.amount)} ({p.method}, TrxID: {p.trxId}) • <b>{statusBn(p.status)}</b>
                </p>
              );
            })}
          </div>
        )}
      </section>)}

      {/* Payment history */}
      {openSection === 'history' && (
      <section className="panel" id="student-payment-history">
        <h2>{t('পেমেন্টের ইতিহাস')}</h2>
        {(data.payments || []).length === 0 ? (
          <p className="muted">{t('এখনো কোনো পেমেন্ট নেই।')}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('তারিখ')}</th>
                <th>{t('মাস')}</th>
                <th>{t('খাত')}</th>
                <th>{t('টাকা')}</th>
                <th>{t('রসিদ নং')}</th>
                <th>{t('মাধ্যম')}</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.map((p) => (
                <tr key={p.row}>
                  <td>{p.date}</td>
                  <td>{monthLabelBn(p.month)}</td>
                  <td>{p.head}</td>
                  <td>৳{toBn(p.amount)}</td>
                  <td>{p.receiptNo}</td>
                  <td>{p.method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>)}

      {/* Routine — own class only */}
      {openSection === 'routine' && (
      <section className="panel" id="student-routine">
        <PublicRoutine fixedClass={student.className} />
      </section>)}

      {/* Study sheets (2026-12-08): own class's sheets in serial order;
          download-only (2026-12-08, user decision) — tapping a row
          downloads the PDF directly; no in-app viewer of any kind.
          Empty until the admin uploads a sheet. */}
      {openSection === 'sheets' && (
      <section className="panel" id="student-sheets">
        <h2>{t('শীট')}</h2>
        <p className="muted student-info-sub">{t('ক্লাসের পড়ার শীট')}</p>
        {sheetsErr ? (
          <p className="err">{sheetsErr}</p>
        ) : !sheetsLoaded ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : sheets.length === 0 ? (
          <p className="muted">{t('এখনো কোনো শীট দেওয়া হয়নি।')}</p>
        ) : (
          <div className="student-sheet-list">
            {sheets.map((sh, i) => (
              <a
                key={sh.id}
                className="student-sheet-row"
                href={`/api/student/sheets/${sh.id}/file?download=1`}
              >
                <span className="student-sheet-num" aria-hidden="true">{toBn(i + 1)}</span>
                <span className="student-sheet-main">
                  <b>{sh.title}</b>
                  <span className="muted">
                    {sh.subject}
                    {sh.date ? ` • ${fmtDateBn(sh.date)}` : ''}
                  </span>
                </span>
                <span
                  className="student-sheet-dl"
                  aria-hidden="true"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
                  </svg>
                </span>
              </a>
            ))}
          </div>
        )}
      </section>)}

      {/* Notices — open by default on dashboard load (2026-12-08,
          approved); latest 4 first, "আরও দেখুন" reveals older ones. */}
      {openSection === 'notices' && (
      <section className="panel" id="student-notices">
        <h2>{t('নোটিশ')}</h2>
        {notices.length === 0 ? (
          <p className="muted">{t('এখনো কোনো নোটিশ প্রকাশিত হয়নি।')}</p>
        ) : (
          noticesShown.map((n) => (
            <div key={n.id} style={{ marginBottom: 12 }}>
              <b>{n.title}</b> <span className="muted">({n.date})</span>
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

      {/* Result — own published results (Phase 4, 2026-12-09):
          fully auto-dynamic from GET /api/student/results — the exam
          list, exam names, subjects and marks are never hardcoded.
          Marks only, no GPA / grades / positions anywhere. Tapping an
          exam expands its subject-wise marks; each exam has a প্রিন্ট
          button that opens its report card below. */}
      {openSection === 'result' && (
      <section className="panel" id="student-result">
        <h2>{t('রেজাল্ট')}</h2>
        <p className="muted student-info-sub">{t('প্রকাশিত পরীক্ষার ফলাফল')}</p>
        {resultsErr ? (
          <p className="err">{resultsErr}</p>
        ) : resultsLoading && !resultsData ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : resultsData ? (
          resultsData.results.length === 0 ? (
            <EmptyState kind="generic">{t('এখনো কোনো ফলাফল প্রকাশ হয়নি।')}</EmptyState>
          ) : (
            <div>
              {resultsData.results.map((exam) => {
                const expanded = expandedResultId === exam.id;
                return (
                  <div key={exam.id} style={{ border: '1px solid #d7dee8', borderRadius: 12, marginBottom: 10, overflow: 'hidden', minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => setExpandedResultId(expanded ? null : exam.id)}
                      aria-expanded={expanded}
                      style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, padding: 12, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start', fontFamily: 'inherit', minWidth: 0 }}
                    >
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: 'block', fontWeight: 800, fontSize: 15, overflowWrap: 'anywhere' }}>{exam.name || resultTypeBn(exam.type)}</span>
                        <span className="muted" style={{ display: 'block', fontSize: 13, marginTop: 2, overflowWrap: 'anywhere' }}>
                          {resultTypeBn(exam.type)}
                          {exam.label ? ` • ${exam.label}` : ''}
                          {exam.examDate ? ` • ${fmtDateBn(exam.examDate)}` : ''}
                        </span>
                      </span>
                      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
                        <b style={{ whiteSpace: 'nowrap' }}>{toBn(exam.totalObtained)} / {toBn(exam.totalFull)}</b>
                        <span aria-hidden="true" style={{ fontSize: 13 }}>{expanded ? '∧' : '∨'}</span>
                      </span>
                    </button>
                    {expanded && (
                      <div style={{ borderTop: '1px solid #d7dee8', padding: '10px 12px 12px', minWidth: 0 }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, tableLayout: 'fixed' }}>
                          <thead>
                            <tr>
                              <th style={{ textAlign: 'left', padding: '6px 4px', borderBottom: '1px solid #d7dee8' }}>{t('বিষয়')}</th>
                              <th style={{ textAlign: 'right', padding: '6px 4px', borderBottom: '1px solid #d7dee8', width: 74 }}>{t('প্রাপ্ত নম্বর')}</th>
                              <th style={{ textAlign: 'right', padding: '6px 4px', borderBottom: '1px solid #d7dee8', width: 64 }}>{t('পূর্ণমান')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {exam.subjects.map((s) => (
                              <tr key={s.subject}>
                                <td style={{ padding: '6px 4px', borderBottom: '1px solid #eef1f5', overflowWrap: 'anywhere' }}>{s.subject}</td>
                                <td style={{ textAlign: 'right', padding: '6px 4px', borderBottom: '1px solid #eef1f5', whiteSpace: 'nowrap' }}>{s.marks === null ? '—' : toBn(s.marks)}</td>
                                <td style={{ textAlign: 'right', padding: '6px 4px', borderBottom: '1px solid #eef1f5', whiteSpace: 'nowrap' }}>{toBn(s.fullMarks)}</td>
                              </tr>
                            ))}
                            <tr>
                              <td style={{ padding: '8px 4px 2px', fontWeight: 800 }}>{t('মোট')}</td>
                              <td style={{ textAlign: 'right', padding: '8px 4px 2px', fontWeight: 800, whiteSpace: 'nowrap' }}>{toBn(exam.totalObtained)}</td>
                              <td style={{ textAlign: 'right', padding: '8px 4px 2px', fontWeight: 800, whiteSpace: 'nowrap' }}>{toBn(exam.totalFull)}</td>
                            </tr>
                          </tbody>
                        </table>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                          <button type="button" className="btn small" onClick={() => openReportCard(exam)}>
                            {t('প্রিন্ট')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : null}

        {/* Report card — print view for one exam. BLACK-AND-WHITE
            SAFE (standing print rule): black line art + gray fills
            only, no information carried by color alone. The
            .print-area class makes window.print() print only this
            card (globals.css print rules, same as the receipt). */}
        {printExam && (
          <div id="student-report-card" style={{ marginTop: 16 }}>
            <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <button type="button" className="btn small" onClick={() => window.print()}>
                {t('প্রিন্ট')}
              </button>
              <button type="button" className="btn small secondary" onClick={downloadReportPdf} disabled={pdfBusy}>
                {pdfBusy ? t('ডাউনলোড হচ্ছে…') : t('PDF ডাউনলোড')}
              </button>
              <button type="button" className="btn small secondary" onClick={() => setPrintExam(null)}>
                {t('বন্ধ করুন')}
              </button>
            </div>
            {pdfErr && <div className="err no-print">{pdfErr}</div>}
            <div ref={reportCardRef}>
              <div className="print-area result-report-card" style={{ background: '#fff', color: '#000', border: '1px solid #000', borderRadius: 8, padding: 16, maxWidth: 720, margin: '0 auto', boxSizing: 'border-box' }}>
                <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: 10, marginBottom: 12 }}>
                  <div style={{ fontSize: 20, fontWeight: 800 }}>{info?.instituteName || '—'}</div>
                  <div style={{ fontSize: 13, marginTop: 2 }}>{info?.address || '—'}</div>
                  <div style={{ fontSize: 15, fontWeight: 800, marginTop: 8 }}>রিপোর্ট কার্ড</div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 20px', fontSize: 14, marginBottom: 12 }}>
                  <span><b>নাম:</b> {student.name}</span>
                  <span><b>শ্রেণি:</b> {classBn(student.className)}</span>
                  <span><b>রোল:</b> {toBn(student.roll)}</span>
                  {student.uniqueId ? <span><b>আইডি:</b> {student.uniqueId}</span> : null}
                </div>
                <div style={{ fontSize: 14, marginBottom: 10, overflowWrap: 'anywhere' }}>
                  <b>{printExam.name || resultTypeBn(printExam.type)}</b>
                  {printExam.label ? ` — ${printExam.label}` : ''}
                  {printExam.examDate ? ` (${fmtDateBn(printExam.examDate)})` : ''}
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, tableLayout: 'fixed' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '7px 8px', border: '1px solid #000', background: '#e8e8e8' }}>বিষয়</th>
                      <th style={{ textAlign: 'right', padding: '7px 8px', border: '1px solid #000', background: '#e8e8e8', width: 90 }}>প্রাপ্ত নম্বর</th>
                      <th style={{ textAlign: 'right', padding: '7px 8px', border: '1px solid #000', background: '#e8e8e8', width: 80 }}>পূর্ণমান</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printExam.subjects.map((s) => (
                      <tr key={s.subject}>
                        <td style={{ padding: '7px 8px', border: '1px solid #000', overflowWrap: 'anywhere' }}>{s.subject}</td>
                        <td style={{ textAlign: 'right', padding: '7px 8px', border: '1px solid #000', whiteSpace: 'nowrap' }}>{s.marks === null ? '—' : toBn(s.marks)}</td>
                        <td style={{ textAlign: 'right', padding: '7px 8px', border: '1px solid #000', whiteSpace: 'nowrap' }}>{toBn(s.fullMarks)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td style={{ padding: '7px 8px', border: '1px solid #000', fontWeight: 800, background: '#e8e8e8' }}>মোট</td>
                      <td style={{ textAlign: 'right', padding: '7px 8px', border: '1px solid #000', fontWeight: 800, background: '#e8e8e8', whiteSpace: 'nowrap' }}>{toBn(printExam.totalObtained)}</td>
                      <td style={{ textAlign: 'right', padding: '7px 8px', border: '1px solid #000', fontWeight: 800, background: '#e8e8e8', whiteSpace: 'nowrap' }}>{toBn(printExam.totalFull)}</td>
                    </tr>
                  </tbody>
                </table>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', marginTop: 36, fontSize: 13 }}>
                  <span>____________________<br />শিক্ষকের স্বাক্ষর</span>
                  <span style={{ textAlign: 'right' }}>____________________<br />প্রধান শিক্ষকের স্বাক্ষর</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>)}

      {/* Attendance — own attendance (Phase 4, 2026-12-09): month
          picker + summary + day-by-day list. Summary boxes and day
          rows wrap inside the phone width (flex-wrap, min-width: 0)
          — no horizontal overflow at 360px. */}
      {openSection === 'attendance' && (
      <section className="panel" id="student-attendance">
        <h2>{t('হাজিরা')}</h2>
        <p className="muted student-info-sub">{t('নিজের মাসের হাজিরা')}</p>
        <div>
          <label>{t('মাস')}</label>
          <input
            type="month"
            value={attMonth}
            onChange={(e) => {
              if (!e.target.value) return;
              setAttMonth(e.target.value);
              setAttData(null);
            }}
          />
        </div>
        {attErr ? (
          <p className="err">{attErr}</p>
        ) : attLoading && !attData ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : attData ? (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '12px 0' }}>
              {[
                { label: 'উপস্থিত', value: toBn(attData.summary.present) },
                { label: 'অনুপস্থিত', value: toBn(attData.summary.absent) },
                { label: 'দেরি', value: toBn(attData.summary.late) },
                { label: 'মোট দিন', value: toBn(attData.summary.total) },
                { label: 'উপস্থিতির হার', value: toBn(attData.summary.percent) + '%' },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{ flex: '1 1 30%', minWidth: 0, boxSizing: 'border-box', background: '#eef7f4', borderRadius: 12, padding: '10px 6px', textAlign: 'center', overflowWrap: 'anywhere' }}
                >
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#0b3d5c' }}>{s.value}</div>
                  <div className="muted" style={{ fontSize: 13 }}>{s.label}</div>
                </div>
              ))}
            </div>
            {attData.days.length === 0 ? (
              <p className="muted">{t('এই মাসে এখনো কোনো হাজিরা নেই।')}</p>
            ) : (
              <div>
                {attData.days.map((d) => (
                  <div key={d.date} className="student-info-row" style={{ flexWrap: 'wrap' }}>
                    <span className="student-info-label">{fmtDateBn(d.date)}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end', minWidth: 0 }}>
                      {d.time ? <span className="muted">{d.time}</span> : null}
                      {d.markedVia ? (
                        <span
                          style={{ fontSize: 12, fontWeight: 700, color: '#087868', background: '#eef7f4', borderRadius: 999, padding: '2px 8px', whiteSpace: 'nowrap' }}
                        >
                          {attViaBn(d.markedVia)}
                        </span>
                      ) : null}
                      <b style={{ color: attStatusColor(d.status), whiteSpace: 'nowrap' }}>{attStatusBn(d.status)}</b>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : null}
      </section>)}

      {/* Change password */}
      {openSection === 'settings' && (
      <section className="panel" id="student-settings">
        <h2>{t('পাসওয়ার্ড বদলান')}</h2>
        <p className="muted">{t('চাইলে নিজের পছন্দের পাসওয়ার্ড বসাতে পারেন — না বদলালে অভিভাবকের মোবাইল নম্বরই পাসওয়ার্ড থাকবে।')}</p>
        <div>
          <label>{t('বর্তমান পাসওয়ার্ড')}</label>
          <input type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} autoComplete="current-password" />
        </div>
        <div>
          <label>{t('নতুন পাসওয়ার্ড')}</label>
          <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" />
        </div>
        <div>
          <label>{t('নতুন পাসওয়ার্ড আবার দিন')}</label>
          <input type="password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} autoComplete="new-password" />
        </div>
        {pwErr && <div className="err">{pwErr}</div>}
        {pwMsg && <div className="msg-ok">{pwMsg}</div>}
        <button className="btn" disabled={pwBusy} onClick={changePassword}>
          {pwBusy ? t('বদলানো হচ্ছে…') : t('পাসওয়ার্ড বদলান')}
        </button>

        {/* নোটিফিকেশন — moved inside সেটিং 2026-12-08 (user): no
            separate section, no sub-menu; the controls live here.
            The id is kept so /student#notifications still lands here. */}
        <div id="notifications" style={{ marginTop: 28 }}>
          <h3>{t('নোটিফিকেশন')}</h3>
          {pushState === 'unsupported' ? (
            <p className="muted">{t('এই ব্রাউজারে নোটিফিকেশন চালু করা যাবে না।')}</p>
          ) : pushState === 'denied' ? (
            <p className="muted">
              {t('নোটিফিকেশনের অনুমতি বন্ধ আছে — ব্রাউজারের সাইট সেটিংস থেকে অনুমতি দিলে আবার চেষ্টা করুন।')}
            </p>
          ) : (
            <>
              <p className="muted">
                {pushState === 'on'
                  ? t('নোটিফিকেশন চালু আছে — নতুন মেসেজ এলে চ্যাট বন্ধ থাকলেও ফোনের উপরে জানানো হবে।')
                  : t('চালু করলে চ্যাট বন্ধ থাকলেও নতুন মেসেজ এলে ফোনের উপরে নোটিফিকেশন আসবে।')}
              </p>
              <button className="btn" disabled={pushBusy} onClick={togglePush}>
                {pushBusy ? t('অপেক্ষা করুন…') : pushState === 'on' ? t('নোটিফিকেশন বন্ধ করুন') : t('নোটিফিকেশন চালু করুন')}
              </button>
              <p className="muted" style={{ fontSize: 12, margin: '8px 0 0' }}>
                {t('আইফোনে নোটিফিকেশন পেতে ওয়েবসাইটটি হোম স্ক্রিনে যোগ করতে হয়।')}
              </p>
            </>
          )}
          {pushMsg && <div className="msg-ok">{pushMsg}</div>}
        </div>

        {/* ছবি ও মোবাইল — moved inside সেটিং 2026-12-08 (user): no
            separate section, no sub-menu; the form lives here. */}
        <div className="student-profile-edit" id="student-profile-edit" style={{ marginTop: 28 }}>
          <h3>{t('ছবি ও মোবাইল বদলান')}</h3>
          <div>
            <label>{t('ছবি')}</label>
            <div>
              <button type="button" className="btn small secondary" onClick={() => photoInputRef.current?.click()}>
                {photo ? t('ছবি বদলান') : t('ছবি বেছে নিন')}
              </button>
              {photo && (
                <button type="button" className="btn small secondary" style={{ marginLeft: 8 }} onClick={removePhoto}>
                  {t('ছবি মুছুন')}
                </button>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => {
                  pickPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
            <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              {t('JPG, PNG বা WebP — সর্বোচ্চ ১ MB।')}
            </div>
          </div>
          <div>
            <label>{t('অভিভাবকের মোবাইল নম্বর')}</label>
            <input value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="01XXXXXXXXX" />
            <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              {t('মোবাইল নম্বরই আপনার পাসওয়ার্ড — বদলালে পাসওয়ার্ডও বদলে যাবে।')}
            </div>
          </div>
          <div>
            <button className="btn" disabled={profileBusy} onClick={saveProfile}>
              {profileBusy ? t('সংরক্ষণ হচ্ছে…') : t('সংরক্ষণ করুন')}
            </button>
          </div>
          {profileErr && <div className="err">{profileErr}</div>}
          {profileMsg && <div className="msg-ok">{profileMsg}</div>}
        </div>
      </section>)}

      <p style={{ textAlign: 'center' }}>
        <Link href="/">{t('← প্রথম পাতায় ফিরুন')}</Link>
      </p>
    </div>
  );
}
