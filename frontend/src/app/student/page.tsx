'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type FeeComponentKey, type LedgerData, type LedgerMonth, type PublicNotice, type Student, type StudentLedgerData, type StudentPayment, type StudySheet } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { classBn, fmtDateBn, money, monthLabelBn, toBn } from '@/lib/utils';
import Ledger from '@/components/Ledger';
import PublicRoutine from '@/components/PublicRoutine';
import InstallApp from '@/components/InstallApp';
import { EmptyState } from '@/components/graphics';
import { disablePush, enablePush, getPushState, type PushState } from '@/lib/push';

// ---- Fee components (2026-12-08, component-level payment) ----
// The three monthly fee components, in ledger order. A month is fully
// paid only when ALL its components are paid; a component already paid
// (or waiting in a pending request) can never be selected again.
const COMP_ORDER: FeeComponentKey[] = ['tuition', 'exam', 'sheet'];
const compLabel = (c: FeeComponentKey) =>
  c === 'tuition' ? 'মাসিক ফি' : c === 'exam' ? 'পরীক্ষার ফি' : 'শীট ফি';
// Remaining due of one component of one ledger month. Older backends send
// no component breakdown — then tuition falls back to the month's due
// and exam/sheet are 0 (not offered).
const compRem = (m: LedgerMonth, c: FeeComponentKey): number => {
  if (c === 'tuition' && m.tuition === undefined) {
    return m.status === 'due' || m.status === 'partly' ? m.due : 0;
  }
  const exp = c === 'tuition' ? m.tuition || 0 : c === 'exam' ? m.exam || 0 : m.sheet || 0;
  const paid = c === 'tuition' ? m.paidTuition || 0 : c === 'exam' ? m.paidExam || 0 : m.paidSheet || 0;
  return Math.max(0, exp - paid);
};
const compExpected = (m: LedgerMonth, c: FeeComponentKey): number => {
  if (c === 'tuition') return m.tuition === undefined ? compRem(m, 'tuition') : m.tuition || 0;
  if (c === 'exam') return m.exam || 0;
  return m.sheet || 0;
};
const compPct = (m: LedgerMonth, c: FeeComponentKey): number => (m.discountPct ? m.discountPct[c] || 0 : 0);
// "YYYY-MM" + n months.
const addMonth = (ym: string, n: number): string => {
  const p = ym.split('-').map(Number);
  const d = new Date(p[0] || 2000, (p[1] || 1) - 1 + n, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};

// Student dashboard — the logged-in student sees ONLY their own data:
// profile, fee & dues (12-month ledger), payment history, their class's
// routine, notices, online fee payment (bKash/Nagad send-money + TrxID,
// approved by the admin), and their own photo/mobile/password.
// ডাউনলোড ও রেজাল্ট are placeholders for now ("শীঘ্রই আসছে") — their
// content will be added later; no fake data is shown.
export default function StudentDashboardPage() {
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
  const [payFormOpen, setPayFormOpen] = useState(false);
  const [payMethod, setPayMethod] = useState('বিকাশ');
  const [payTrx, setPayTrx] = useState('');
  const [payBusy, setPayBusy] = useState(false);
  const [payErr, setPayErr] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);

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
  // "আমার তথ্য" panel — collapsed by default (first 3 groups), "আরও দেখুন"
  // expands to all 6 groups (2026-12-08, approved mockup v3).
  const [infoExpanded, setInfoExpanded] = useState(false);
  // Notices "আরও দেখুন" — collapsed by default (latest 4 only).
  const [noticesExpanded, setNoticesExpanded] = useState(false);
  // Study sheets (2026-12-08, approved mockup v1): own class's sheets,
  // loaded lazily on first open; openSheet = the sheet open in the reader.
  const [sheets, setSheets] = useState<StudySheet[]>([]);
  const [sheetsLoaded, setSheetsLoaded] = useState(false);
  const [sheetsErr, setSheetsErr] = useState('');
  const [openSheet, setOpenSheet] = useState<StudySheet | null>(null);
  // Study-sheet PDF viewer (2026-12-08, PDF.js): WKWebView cannot
  // display a PDF at all — not in an iframe, not even as a top-level
  // page — so the PDF is drawn page-by-page onto canvases inside the
  // app. The worker is self-hosted at /pdf.worker.min.mjs (same origin,
  // no CDN). pdfStatus tracks the current sheet's render.
  const [pdfStatus, setPdfStatus] = useState<'loading' | 'ready' | 'error-worker' | 'error-download' | 'error-render'>('loading');
  const pdfPagesRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuItems: { key: string; label: string; id: string; isNew?: boolean }[] = [
    { key: 'info', label: 'আমার তথ্য', id: 'student-my-info' },
    { key: 'fee', label: 'ফি', id: 'student-fee' },
    { key: 'history', label: 'পেমেন্টের ইতিহাস', id: 'student-payment-history' },
    { key: 'routine', label: 'রুটিন', id: 'student-routine' },
    { key: 'sheets', label: 'শীট', id: 'student-sheets', isNew: true },
    { key: 'chat', label: 'ক্লাস চ্যাট', id: 'student-class-chat' },
    { key: 'notices', label: 'নোটিশ', id: 'student-notices' },
    { key: 'notifications', label: 'নোটিফিকেশন', id: 'notifications' },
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

  // Study-sheet PDF viewer — PDF.js canvas rendering (2026-12-08):
  // whenever a sheet opens, fetch its PDF bytes (session cookie rides
  // along) and draw the pages onto canvases inside the app.
  // LAZY rendering (2026-12-08 fix): the first version rendered EVERY
  // page eagerly at 1.5 x devicePixelRatio — on an iPhone 12 (dpr 3)
  // each A4 canvas is ~2680x3790 px (~40 MB), so a 20-page handout
  // needed ~800 MB at once and the phone gave up. Now each canvas is
  // sized from the displayed width (reader width x 1.5, at most 2x —
  // ~0.5 MP per page, light enough for a cheap low-end phone) and pages
  // render
  // only as the user scrolls to them; pages that scrolled far away
  // are unloaded again, so only a few canvases live in memory at once.
  // pdfStatus is specific per stage, so a failure says what broke:
  // error-worker (PDF.js failed to load), error-download (the file
  // could not be fetched), error-render (the PDF would not parse or
  // a page would not draw).
  useEffect(() => {
    if (!openSheet) return;
    let cancelled = false;
    setPdfStatus('loading');
    const host = pdfPagesRef.current;
    if (host) host.innerHTML = '';
    let observer: IntersectionObserver | null = null;
    let pdfDoc: import('pdfjs-dist').PDFDocumentProxy | null = null;
    (async () => {
      // (a) Load the PDF.js library + worker.
      let pdfjsLib: typeof import('pdfjs-dist');
      try {
        pdfjsLib = await import('pdfjs-dist');
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      } catch {
        if (!cancelled) setPdfStatus('error-worker');
        return;
      }
      // (b) Download the PDF bytes (student session cookie rides along).
      let data: ArrayBuffer;
      try {
        const res = await fetch(`/api/student/sheets/${openSheet.id}/file`, { credentials: 'include' });
        if (!res.ok) throw new Error(`sheet fetch failed: ${res.status}`);
        data = await res.arrayBuffer();
      } catch {
        if (!cancelled) setPdfStatus('error-download');
        return;
      }
      // (c) Parse the PDF.
      let pdf: import('pdfjs-dist').PDFDocumentProxy;
      try {
        pdf = await pdfjsLib.getDocument({ data }).promise;
      } catch {
        if (!cancelled) setPdfStatus('error-render');
        return;
      }
      pdfDoc = pdf;
      if (cancelled) return;
      const hostEl = pdfPagesRef.current;
      if (!hostEl) return;
      const total = pdf.numPages;
      if (total < 1) {
        if (!cancelled) setPdfStatus('error-render');
        return;
      }
      // Canvas size comes from the DISPLAYED width, not PDF points x
      // dpr: reader width x 1.5 (never more than 2x) is ~540-800 px
      // wide, ~0.5 MP per page — sharp enough to read on a phone and
      // light enough for a cheap low-end phone (one page ~ one photo).
      const cssW = hostEl.clientWidth || 360;
      const targetW = Math.floor(Math.min(cssW * 1.5, cssW * 2));
      type Slot = { el: HTMLDivElement; num: number; rendered: boolean; rendering: boolean; token: number };
      const slots: Slot[] = [];
      // One placeholder slot per page, sized to the page's own aspect
      // ratio (cheap pre-pass: getPage only parses, it does not
      // rasterise), so the scroll height is right before a page renders.
      try {
        const pages = await Promise.all(
          Array.from({ length: total }, (_, i) => pdf.getPage(i + 1)),
        );
        if (cancelled) return;
        pages.forEach((page, i) => {
          const v = page.getViewport({ scale: 1 });
          const slotEl = document.createElement('div');
          slotEl.className = 'student-sheet-page-slot';
          slotEl.style.aspectRatio = `${Math.max(1, v.width)} / ${Math.max(1, v.height)}`;
          hostEl.appendChild(slotEl);
          slots.push({ el: slotEl, num: i + 1, rendered: false, rendering: false, token: 0 });
        });
      } catch {
        if (!cancelled) setPdfStatus('error-render');
        return;
      }
      const renderPage = async (slot: Slot) => {
        if (cancelled || slot.rendered || slot.rendering) return;
        slot.rendering = true;
        const token = ++slot.token;
        try {
          const page = await pdf.getPage(slot.num);
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: targetW / base.width });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          canvas.className = 'student-sheet-page';
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          await page.render({ canvasContext: ctx, viewport }).promise;
          if (cancelled || slot.token !== token || !slot.el.isConnected) return;
          slot.el.innerHTML = '';
          slot.el.appendChild(canvas);
          slot.rendered = true;
          if (slot.num === 1 && !cancelled) setPdfStatus('ready');
        } catch {
          if (!cancelled) setPdfStatus('error-render');
        } finally {
          slot.rendering = false;
        }
      };
      const unloadPage = (slot: Slot) => {
        if (!slot.rendered) return;
        slot.token += 1;
        slot.el.innerHTML = '';
        slot.rendered = false;
      };
      // Render only as the user scrolls near a page; unload pages that
      // scrolled far away, so only a few canvases live in memory at once.
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const slot = slots.find((s) => s.el === entry.target);
            if (!slot) return;
            if (entry.isIntersecting) void renderPage(slot);
            else unloadPage(slot);
          });
        },
        { rootMargin: '400px 0px 400px 0px' },
      );
      slots.forEach((slot) => observer!.observe(slot.el));
      // First pages at once, so the reader is never an empty white box.
      void renderPage(slots[0]);
      if (slots[1]) void renderPage(slots[1]);
    })();
    return () => {
      cancelled = true;
      if (observer) observer.disconnect();
      if (pdfDoc) void pdfDoc.destroy();
    };
  }, [openSheet]);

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
  // (month, component) pairs already covered by a pending online payment
  // — those components can never be selected again until the request is
  // approved or rejected. A pending request without a stored selection
  // covers all components of its months (legacy / full payment).
  const pendingPairs = new Set<string>();
  (data.pendingPayments || []).forEach((p) => {
    const months = p.months && p.months.length ? p.months : [p.month];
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
  // Older backends send no per-month receipts — fall back to the old
  // per-month tuition join (one block per paid month).
  if (blocksByReceipt.size === 0) {
    (ledger.months || [])
      .filter((m) => m.status === 'paid')
      .forEach((m) => {
        const pay = (data.payments || [])
          .filter((p) => p.month === m.month && (p.head === 'Tuition Fee' || p.head === 'বেতন') && p.status !== 'বাতিল')
          .sort((a, b) => b.row - a.row)[0];
        if (!pay) return;
        blocksByReceipt.set(pay.receiptNo, {
          receiptNo: pay.receiptNo, date: pay.date || '', total: m.paid,
          entries: [{ month: m.month, labelBn: m.labelBn, tuition: m.paid, exam: 0, sheet: 0, total: m.paid, full: true }],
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

  // Copy the office bKash/Nagad number (shown in the how-to-pay steps).
  const copyPayNumber = async () => {
    try {
      await navigator.clipboard.writeText('01776997688');
      setCopiedNum(true);
      setTimeout(() => setCopiedNum(false), 2000);
    } catch {
      setCopiedNum(false);
    }
  };

  const openPay = (month: string) => {
    // Pre-select the whole month's unpaid components (the month tick),
    // then reveal the pay form (one section at a time) and scroll to it.
    const m = monthOf(month);
    if (m) setSelected((prev) => ({ ...prev, [month]: selectableComps(m) }));
    setPayFormOpen(true);
    setPayTrx('');
    setPayErr('');
    setMsg('');
    setOpenSection('pay');
    setTimeout(() => document.getElementById('student-pay')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const submitPay = async () => {
    if (!selectedMonths.length || selectedTotal <= 0) return;
    if (!payTrx.trim()) {
      setPayErr(t('ট্রানজেকশন আইডি (TrxID) দিন।'));
      return;
    }
    setPayBusy(true);
    setPayErr('');
    const components: Record<string, FeeComponentKey[]> = {};
    selectedMonths.forEach((ym) => {
      components[ym] = selected[ym] || [];
    });
    const r = await api.studentPay({
      month: selectedMonths[0],
      months: selectedMonths,
      components,
      amount: selectedTotal,
      method: payMethod,
      trxId: payTrx.trim(),
    });
    setPayBusy(false);
    if (!r.ok) {
      setPayErr(r.error);
      return;
    }
    setMsg(t('পেমেন্ট জমা হয়েছে — অ্যাডমিন অনুমোদন করলে নির্বাচিত ফি পরিশোধিত দেখাবে।'));
    setSelected({});
    setPayFormOpen(false);
    setPayTrx('');
    load();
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

  // "আমার তথ্য" — admission-form fields, read-only (2026-12-08, approved
  // mockup v3). All fields come from studentOut(); empty values show '—'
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
        { label: t('নাম (English)'), value: infoVal(student.nameEn) },
        { label: t('জন্ম তারিখ'), value: student.dob ? fmtDateBn(student.dob) : '—' },
        { label: t('জাতীয়তা'), value: infoVal(student.nationality) },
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
        { label: t('শ্রেণি'), value: infoVal(classBn(student.className)) },
        { label: t('বিভাগ'), value: divisionBn || infoVal(student.division) },
        { label: t('প্রতিষ্ঠান'), value: infoVal(student.institution) },
        { label: t('প্রোগ্রাম'), value: infoVal(student.program) },
        { label: t('পূর্বের প্রতিষ্ঠান'), value: infoVal(student.prevInstitution) },
        { label: t('পূর্বের শ্রেণি'), value: infoVal(student.prevClass) },
        { label: t('ভর্তির তারিখ'), value: student.admissionDate ? fmtDateBn(student.admissionDate) : '—' },
        { label: t('মাসিক ফি'), value: `৳${toBn(student.monthlyFee)}` },
      ],
    },
  ];
  // Collapsed by default: first 3 groups (12 rows); "আরও দেখুন" shows all 6.
  const infoVisibleGroups = infoExpanded ? infoGroups : infoGroups.slice(0, 3);

  // Notices come oldest-first from the API (homepage board order) — the
  // dashboard shows the LATEST 4 first; "আরও দেখুন" reveals older ones.
  const noticesOrdered = [...notices].reverse();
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
          <Link href="/student/chat" className="btn btn-chat">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {t('চ্যাট')}
            {unread > 0 && <span className="student-chat-badge">{toBn(unread)}</span>}
          </Link>
          {/* 4th button is শীট (2026-12-08, approved mockup v1) — the
              নোটিশ button was replaced by it; নোটিশ stays in the ☰ menu
              and still opens by default on dashboard load. */}
          <button type="button" className="btn btn-sheet" onClick={() => revealSection('sheets', 'student-sheets')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
            </svg>
            {t('শীট')}
          </button>
        </div>
      </section>

      {openSection === 'fee' && !firstPayable && (
        <p className="muted" style={{ fontSize: 13, margin: '0 4px 14px' }}>
          {earliestDue
            ? t('এই মাসের পেমেন্ট অপেক্ষমাণ — অ্যাডমিন অনুমোদন করলে পরিশোধিত দেখাবে।')
            : t('এই মুহূর্তে দেওয়ার মতো কোনো বকেয়া নেই।')}
        </p>
      )}

      {/* "আমার তথ্য" — admission-form info, read-only (2026-12-08,
          approved mockup v3). Collapsed by default (first 3 groups);
          "আরও দেখুন" expands to all 6 groups, "কম দেখুন" collapses. */}
      {openSection === 'info' && (
      <section className="panel" id="student-my-info">
        <h2>{t('আমার তথ্য')}</h2>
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

      {/* Photo & mobile edit — its own panel below the profile box.
          Hidden until opened from the ☰ menu (2026-12-08). */}
      {openSection === 'edit' && (
      <section className="panel" id="student-profile-edit">
        <div className="student-profile-edit">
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
      {openSection === 'notifications' && (
      <section className="panel" id="notifications">
        <h2>{t('নোটিফিকেশন')}</h2>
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
      </section>)}

      {/* Fees & dues */}
      {openSection === 'fee' && (
      <section className="panel" id="student-fee">
        <h2>{t('ফি ও বকেয়া')}</h2>
        <p>
          {t('মোট বকেয়া:')} <b>৳{toBn(ledger.totalDue || 0)}</b> &nbsp;•&nbsp; {t('পরিশোধিত পর্যন্ত:')}{' '}
          <b>{ledger.paidThrough ? monthLabelBn(ledger.paidThrough) : '—'}</b>
        </p>
        <Ledger ledger={ledgerForView} onCollect={openPay} collectLabel="এই মাসের ফি দিন" />
      </section>)}

      {/* Pay fee — component-level selection (2026-12-08, approved dashboard
          mockup v2, Part 3 style ONLY): month tick + component chips,
          combined-total box for selected components only, paid list grouped
          BY PAYMENT into blocks with one receipt button per block. */}
      {openSection === 'pay' && (
      <section className="panel" id="student-pay">
        <h2>{t('ফি দিন')}</h2>
        <p className="muted" style={{ marginTop: -6 }}>{t('আংশিক পেমেন্ট — ফি’র অংশ বেছে নেওয়া')}</p>
        {ledger.totalDue === 0 && paidBlocks.length > 0 && (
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
            {selectedCount > 0 && (
              <div className="student-combined-box">
                <div className="student-combined-head">
                  <b>{t('নির্বাচিত ফি')}</b>
                  <span>
                    {toBn(selectedCount)} {t('টি ফি নির্বাচিত')}
                  </span>
                </div>
                <div className="student-combined-total">
                  {t('মোট')} ৳{toBn(selectedTotal)}
                </div>
                <button type="button" className="student-combined-btn" onClick={() => setPayFormOpen((v) => !v)}>
                  {t('নির্বাচিত ফি পেমেন্ট করুন')}
                </button>
              </div>
            )}
            {selectedCount > 0 && payFormOpen && (
              <>
                <h3 className="student-due-h">{t('কিভাবে ফি দেবেন')}</h3>
                <div className="student-howto">
                  <div className="student-howto-step">
                    <b className="student-howto-num">১.</b>
                    <span>{t('বিকাশ বা নগদ অ্যাপ খুলে Send Money-তে যান')}</span>
                  </div>
                  <div className="student-howto-step">
                    <b className="student-howto-num">২.</b>
                    <span>
                      <a href="tel:01776997688">০১৭৭৬-৯৯৭৬৮৮</a>
                      <button type="button" className="student-copy-chip" onClick={copyPayNumber}>
                        {copiedNum ? t('কপি হয়েছে') : t('কপি করুন')}
                      </button>
                      <br />
                      {t('নম্বরে টাকা পাঠান')}
                    </span>
                  </div>
                  <div className="student-howto-step">
                    <b className="student-howto-num">৩.</b>
                    <span>{t('নিচে মাধ্যম ও ট্রানজেকশন আইডি দিন')}</span>
                  </div>
                  <div className="student-howto-step">
                    <b className="student-howto-num">৪.</b>
                    <span>{t('অ্যাডমিন যাচাই করে অনুমোদন করবেন')}</span>
                  </div>
                  <p className="student-howto-note">
                    {t('একসাথে একাধিক মাসের ফি দেওয়া যাবে — বেছে নেওয়া ফিগুলোর মোট টাকা একবারে পাঠান।')}
                  </p>
                </div>
                <div>
                  <p>
                    {t('নির্বাচিত:')} <b>{selectedMonths.map((ym) => monthLabelBn(ym)).join(', ')}</b> — {t('মোট')}{' '}
                    <b>৳{toBn(selectedTotal)}</b>
                  </p>
                  <div>
                    <label>{t('মাধ্যম')}</label>
                    <div>
                      <label style={{ marginRight: 16 }}>
                        <input type="radio" checked={payMethod === 'বিকাশ'} onChange={() => setPayMethod('বিকাশ')} /> {t('বিকাশ')}
                      </label>
                      <label>
                        <input type="radio" checked={payMethod === 'নগদ'} onChange={() => setPayMethod('নগদ')} /> {t('নগদ')}
                      </label>
                    </div>
                  </div>
                  <div>
                    <label>{t('ট্রানজেকশন আইডি (TrxID)')}</label>
                    <input value={payTrx} onChange={(e) => setPayTrx(e.target.value)} placeholder="TrxID" />
                  </div>
                  {payErr && <div className="err">{payErr}</div>}
                  <button className="btn" disabled={payBusy} onClick={submitPay}>
                    {payBusy ? t('জমা হচ্ছে…') : t('পেমেন্ট জমা দিন')}
                  </button>
                </div>
              </>
            )}
          </>
        )}
        {payable.length === 0 && ledger.totalDue === 0 && (
          <p className="student-paid-note">
            {t('এই মুহূর্তে দেওয়ার মতো কোনো বকেয়া নেই, তাই এখন পেমেন্ট করা যাবে না। নতুন মাসের ফি এলে এখান থেকেই দিতে পারবেন।')}
          </p>
        )}
        {payable.length === 0 && earliestDue && (
          <p className="muted">{t('এই মাসের পেমেন্ট অপেক্ষমাণ — অ্যাডমিন অনুমোদন করলে পরিশোধিত দেখাবে।')}</p>
        )}
        {paidBlocks.length > 0 && (
          <>
            <h3 className="student-due-h">{t('পরিশোধিত মাসগুলো')}</h3>
            <div className="student-paid-months">
              {paidBlocks.map((b) => {
                const pill = blockPill(b);
                return (
                  <div key={b.receiptNo} className={`student-paid-block${b.entries.length > 1 ? ' multi' : ''}`}>
                    <div className="student-paid-block-head">
                      <div style={{ minWidth: 0 }}>
                        <b>{blockTitle(b)}</b>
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
                {t('৩ মাসের একটাই রশিদ — যেকোনো মাসের পাশে নয়, পুরো ব্লকের একটাই রশিদ বোতাম।')}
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
              const months = p.months && p.months.length ? p.months : [p.month];
              const compText = p.components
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
          tap a row to read it in the app — the PDF is drawn page-by-page
          onto canvases by PDF.js (WKWebView cannot display a PDF at all,
          not in an iframe, not even as a top-level page), or the download
          icon to save the PDF. Empty until the admin uploads a sheet. */}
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
              {openSheet.date ? ` • ${fmtDateBn(openSheet.date)}` : ''}
            </p>
            {/* PDF.js inline viewer: the pages are drawn onto canvases
                inside the app — no iframe, no new tab, no browser PDF
                viewer involved (WKWebView has none). */}
            {pdfStatus === 'loading' && (
              <p className="muted" style={{ margin: '12px 0', fontSize: 14, textAlign: 'center' }}>
                {t('লোড হচ্ছে…')}
              </p>
            )}
            {pdfStatus === 'error-worker' && (
              <p className="err" style={{ margin: '12px 0', fontSize: 14, textAlign: 'center' }}>
                {t('PDF রিডার চালু করা যাচ্ছে না — ডাউনলোড করে দেখুন।')}
              </p>
            )}
            {pdfStatus === 'error-download' && (
              <p className="err" style={{ margin: '12px 0', fontSize: 14, textAlign: 'center' }}>
                {t('PDF ফাইলটি নামানো যাচ্ছে না — নেট চেক করে আবার চেষ্টা করুন।')}
              </p>
            )}
            {pdfStatus === 'error-render' && (
              <p className="err" style={{ margin: '12px 0', fontSize: 14, textAlign: 'center' }}>
                {t('PDF-টি পড়া যাচ্ছে না — ডাউনলোড করে দেখুন।')}
              </p>
            )}
            <div ref={pdfPagesRef} className="student-sheet-pages" />
            <p className="muted" style={{ margin: '8px 0 0', fontSize: 13, textAlign: 'center' }}>
              {t('পাতাগুলো অ্যাপের ভেতরেই দেখা যাবে — নিচে স্ক্রল করুন।')}
            </p>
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
                <span className="student-sheet-num" aria-hidden="true">{toBn(i + 1)}</span>
                <span className="student-sheet-main">
                  <b>{sh.title}</b>
                  <span className="muted">
                    {sh.subject}
                    {sh.date ? ` • ${fmtDateBn(sh.date)}` : ''}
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

      {/* Download — placeholder (content later) */}
      {openSection === 'download' && (
      <section className="panel" id="student-download">
        <h2>{t('ডাউনলোড')}</h2>
        <EmptyState kind="generic">{t('শীঘ্রই আসছে।')}</EmptyState>
      </section>)}

      {/* Result — placeholder (content later) */}
      {openSection === 'result' && (
      <section className="panel" id="student-result">
        <h2>{t('রেজাল্ট')}</h2>
        <EmptyState kind="generic">{t('শীঘ্রই আসছে।')}</EmptyState>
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
      </section>)}

      <p style={{ textAlign: 'center' }}>
        <Link href="/">{t('← প্রথম পাতায় ফিরুন')}</Link>
      </p>
    </div>
  );
}
