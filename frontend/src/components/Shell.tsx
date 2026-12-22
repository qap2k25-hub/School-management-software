'use client';

import Link from 'next/link';
import InstitutionLogo from '@/components/InstitutionLogo';
import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useBootstrap } from '@/components/BootstrapProvider';
import { useAuth } from '@/components/AuthProvider';
import { NavIcons } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { ADMIN_DIVISIONS, divisionLabel, type DivisionKey } from '@/lib/divisions';
import { useDivisionSwitches, fallbackDivision } from '@/lib/divisionSwitches';
import { MONTHS_BN, toBn } from '@/lib/utils';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';

const THEME_KEY = 'qap-theme';
const DIVISION_HOLD_MS = 5000;

function readStoredTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyTheme(next: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* storage unavailable — theme still applies for this visit */
  }
}

function ThemeToggle() {
  const { t } = useLang();
  const fmt = useFmt();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  // Self-heal on mount: the <head> script normally sets data-theme before
  // first paint, but if it ever misses (cached page, blocked script), the
  // stored choice is applied here so the toggle icon and the page can never
  // disagree — that disagreement is what made the toggle look broken.
  useEffect(() => {
    const stored = readStoredTheme();
    document.documentElement.setAttribute('data-theme', stored);
    setTheme(stored);
    setMounted(true);
  }, []);

  const toggle = () => {
    // The DOM attribute is the source of truth, not the React state, so the
    // toggle always flips the theme the page is actually showing.
    const current =
      document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  const isDark = mounted && theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={isDark ? t('লাইট মোড') : t('নাইট মোড')}
      title={isDark ? t('লাইট মোড') : t('নাইট মোড')}
    >
      {isDark ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}

// Sidebar structure (approved mockup, 2026-12-12): division switcher at
// the top, the selected division's menus in the middle (DIVISION_NAV_ENTRIES
// below, with expandable groups: 'Student Management',
// 'Admission Management', 'হিসাব ও অর্থ', 'অ্যাটেনডেন্স ম্যানেজমেন্ট',
// 'পরীক্ষা ব্যবস্থাপনা' and 'শিক্ষক ও কর্মচারী'), and at the bottom a
// separate bordered 'অ্যাডমিন' section holding everything common to all divisions — the Homepage
// Customize group, Users and Settings. The admin section is identical
// whichever division is selected.
type NavEntry = { type: 'link'; href: string } | { type: 'group'; key: 'students' | 'admission' | 'faculty' | 'homepage' | 'fees' | 'attendance' | 'exams' };
const DIVISION_NAV_ENTRIES: NavEntry[] = [
  { type: 'link', href: '/dashboard' },
  { type: 'group', key: 'students' },
  { type: 'group', key: 'admission' },
  { type: 'group', key: 'fees' },
  { type: 'group', key: 'attendance' },
  { type: 'group', key: 'exams' },
  { type: 'link', href: '/chats' },
  { type: 'link', href: '/sheets' },
  { type: 'link', href: '/expenses' },
  { type: 'group', key: 'faculty' },
  { type: 'link', href: '/routine' },
  { type: 'link', href: '/messages' },
  { type: 'link', href: '/subjects' },
  { type: 'link', href: '/reports' },
];
// The bordered 'অ্যাডমিন' section at the bottom of the sidebar: shared by
// every division, so it never changes when the division switcher changes.
const ADMIN_NAV_ENTRIES: NavEntry[] = [
  { type: 'group', key: 'homepage' },
  { type: 'link', href: '/users' },
  { type: 'link', href: '/settings' },
];
// 'Student Management' group (Rakibul, 2026-12-13): the old standalone
// 'ছাত্রছাত্রী' menu moved inside as 'Student List' — the only sub-menu
// here (the 'Add New Student' sub-menu added earlier the same day was
// removed on his word once 'Admission Management' below took over new
// admissions; the +নতুন ছাত্র button inside the list stays). Same
// sub-menu focus behaviour as every group; auto-opens on student routes.
// Labels follow the admin language (ছাত্র তালিকা in Bengali,
// Student List in English).
const STUDENT_GROUP_HREFS = ['/students'];
const STUDENT_GROUP_SUBS: { label: string; href: string; icon: string }[] = [
  { label: 'ছাত্র তালিকা', href: '/students', icon: '/students' },
];
// 'Admission Management' group (Rakibul, 2026-12-13), right after
// Student Management: New Admission (opens the existing add form on
// the students page via ?add=1 — the page removes the param when the
// form closes), Admission Applications (the old standalone ভর্তির
// আবেদন menu, moved inside), Admission Fee Setup (moved out of the
// ফি সেটআপ group, not duplicated) and Admission Report. Same
// sub-menu focus behaviour as every group; auto-opens on its routes
// (the ?add=1 form counts as its route, not Student Management's).
const ADMISSION_GROUP_HREFS = ['/admissions', '/admission-fee-setup', '/admission-report'];
const ADMISSION_GROUP_SUBS: { label: string; href: string; icon: string; add?: boolean }[] = [
  { label: 'নতুন ভর্তি', href: '/students', icon: '/students/add', add: true },
  { label: 'ভর্তির আবেদন', href: '/admissions', icon: '/notices' },
  { label: 'ভর্তি ফি সেটআপ', href: '/admission-fee-setup', icon: '/settings' },
  { label: 'ভর্তি প্রতিবেদন', href: '/admission-report', icon: '/reports' },
];

// Reports whether the URL carries ?add=1 (the New Admission sub-menu
// target) so the sidebar can highlight that sub-menu while the form is
// open. Kept in its own tiny component behind Suspense so the rest of
// the Shell never needs a Suspense boundary for useSearchParams.
function AddParamWatcher({ onChange }: { onChange: (add: boolean) => void }) {
  const add = useSearchParams().get('add') === '1';
  useEffect(() => {
    onChange(add);
  }, [add, onChange]);
  return null;
}
// 'ফি সেটআপ' group (approved mockup v1, 2026-12-08): every fee-related page
// lives under one expandable menu, with sub-menu focus like every group
// (2026-12-12): opening it hides all other menus. The group
// auto-opens on its own sub-pages. 'মাসিক ফি সেটআপ' links to the per-class
// amounts table in Settings (there is no standalone fee-setup page).
// Auto-open triggers for the ফি সেটআপ group. '/settings' is deliberately
// absent: it is also the অ্যাডমিন section's সেটিংস page, so a direct load
// there must not steal focus into the fee group (opening the group by
// hand and tapping মাসিক ফি সেটআপ still keeps it open, as state persists).
// Admission Fee Setup moved to the Admission Management group
// (Rakibul, 2026-12-13) — it no longer appears here.
const FEE_GROUP_HREFS = ['/fee-discounts', '/collect', '/dues', '/payments', '/student-payments'];
const FEE_GROUP_SUBS: { label: string; href: string; icon: string }[] = [
  { label: 'মাসিক ফি সেটআপ', href: '/settings', icon: '/settings' },
  { label: 'মাসিক ছাড়', href: '/fee-discounts', icon: '/fee-discounts' },
  { label: 'ফি আদায়', href: '/collect', icon: '/collect' },
  { label: 'বকেয়া তালিকা', href: '/dues', icon: '/dues' },
  { label: 'পেমেন্টের ইতিহাস', href: '/payments', icon: '/payments' },
  { label: 'ছাত্র পেমেন্ট', href: '/student-payments', icon: '/students' },
];
// 'অ্যাটেনডেন্স ম্যানেজমেন্ট' group (2026-12-09, Phase 2): same sub-menu
// focus behaviour as the ফি সেটআপ group, right after it. Both ADMIN and
// SUPER_ADMIN see it (the backend enforces the role on the endpoints).
const ATTENDANCE_GROUP_HREFS = ['/attendance/teachers', '/attendance/settings', '/attendance/cards', '/attendance/view'];
const ATTENDANCE_GROUP_SUBS: { label: string; href: string; icon: string }[] = [
  { label: 'শিক্ষক', href: '/attendance/teachers', icon: '/students' },
  { label: 'হাজিরার নিয়ম', href: '/attendance/settings', icon: '/settings' },
  { label: 'কার্ড', href: '/attendance/cards', icon: '/collect' },
  { label: 'হাজিরা দেখা', href: '/attendance/view', icon: '/routine' },
];
// 'পরীক্ষা ব্যবস্থাপনা' group (2026-12-09, Result system Phase 2): same
// sub-menu focus behaviour as the অ্যাটেনডেন্স group, right after it.
// Both ADMIN and SUPER_ADMIN see it (the backend enforces the role on
// the endpoints). Marks only — no GPA / grades / positions.
const EXAM_GROUP_HREFS = ['/exams', '/exams/weekly', '/exams/marks'];
const EXAM_GROUP_SUBS: { label: string; href: string; icon: string }[] = [
  { label: 'পরীক্ষার তালিকা', href: '/exams', icon: '/routine' },
  { label: 'সাপ্তাহিক পরীক্ষা চালু/বন্ধ', href: '/exams/weekly', icon: '/students' },
  { label: 'নম্বর দেওয়া ও প্রকাশ', href: '/exams/marks', icon: '/collect' },
];
// 'শিক্ষক ও কর্মচারী' (Faculty & Staff) group (Rakibul, 2026-12-13), in
// the old standalone Teachers menu's place: Teachers (moved inside,
// not duplicated), Staff, Salary and Attendance. Same sub-menu focus
// behaviour as every group.
const FACULTY_GROUP_HREFS = ['/teachers', '/staff', '/salary', '/faculty-attendance'];
const FACULTY_GROUP_SUBS: { label: string; href: string; icon: string }[] = [
  { label: 'শিক্ষক', href: '/teachers', icon: '/teachers' },
  { label: 'কর্মচারী', href: '/staff', icon: '/students' },
  { label: 'বেতন', href: '/salary', icon: '/payments' },
  { label: 'হাজিরা', href: '/faculty-attendance', icon: '/routine' },
];
// Pages scoped to the selected division (their hrefs carry ?division=<key>);
// the rest are shared and link plainly.
// Class-list pages joined 2026-12-13: their class picker reads the
// selected division's DB class list, so they need ?division= too.
const DIVISION_SCOPED_HREFS = [
  '/students', '/collect', '/dues', '/payments', '/teachers', '/staff', '/salary', '/faculty-attendance', '/dashboard',
  '/subjects', '/routine', '/sheets', '/fee-discounts', '/admission-fee-setup', '/admission-report',
  '/attendance/teachers', '/attendance/cards', '/attendance/view',
  '/exams', '/exams/weekly', '/exams/marks',
];
// 'হোমপেজ কাস্টমাইজ' group (approved 2026-12-04): the five homepage pages
// that used to sit scattered in the sidebar now live under one expandable
// menu. The group auto-opens on its own pages.
const HOMEPAGE_GROUP_HREFS = ['/banners', '/banner-generator', '/banner-settings', '/directors', '/testimonials', '/notices', '/events', '/video-gallery', '/board-results', '/admission-steps', '/division-customize', '/class-customize', '/class-group-cards'];
const NAV_LABELS: Record<string, string> = {
  '/dashboard': 'ড্যাশবোর্ড',
  '/students': 'ছাত্রছাত্রী',
  '/admissions': 'ভর্তির আবেদন',
  '/collect': 'ফি আদায়',
  '/dues': 'বকেয়া তালিকা',
  '/payments': 'পেমেন্টের ইতিহাস',
  '/student-payments': 'ছাত্র পেমেন্ট',
  '/chats': 'ছাত্র চ্যাট',
  '/sheets': 'শীট',
  '/fee-discounts': 'মাসিক ছাড়',
  '/admission-fee-setup': 'ভর্তি ফি সেটআপ',
  '/admission-report': 'ভর্তি প্রতিবেদন',
  '/expenses': 'ব্যয়ের হিসাব',
  '/teachers': 'শিক্ষক',
  '/staff': 'কর্মচারী',
  '/salary': 'বেতন',
  '/faculty-attendance': 'হাজিরা',
  '/routine': 'রুটিন',
  '/notices': 'নোটিশ বোর্ড',
  '/events': 'ইভেন্টসমূহ',
  '/video-gallery': 'ভিডিও গ্যালারি',
  '/board-results': 'বোর্ড ফলাফল',
  '/admission-steps': 'ভর্তি প্রক্রিয়া',
  '/division-customize': 'বিভাগ কাস্টমাইজ',
  '/class-customize': 'ক্লাস কাস্টমাইজ',
  '/class-group-cards': 'ক্লাস গ্রুপ কার্ড',
  '/testimonials': 'শিক্ষার্থীদের মন্তব্য',
  '/directors': 'পরিচালকবৃন্দ',
  '/banners': 'ব্যানার',
  '/banner-generator': 'ব্যানার জেনারেটর',
  '/banner-settings': 'ব্যানার সেটিংস',
  '/messages': 'মেসেজ',
  '/subjects': 'বিষয় ও শ্রেণি',
  '/reports': 'রিপোর্ট',
  '/attendance/teachers': 'শিক্ষক',
  '/attendance/settings': 'হাজিরার নিয়ম',
  '/attendance/cards': 'কার্ড',
  '/attendance/view': 'হাজিরা দেখা',
  '/exams': 'পরীক্ষার তালিকা',
  '/exams/weekly': 'সাপ্তাহিক পরীক্ষা চালু/বন্ধ',
  '/exams/marks': 'নম্বর দেওয়া ও প্রকাশ',
  '/users': 'ব্যবহারকারী',
  '/settings': 'সেটিংস',
};
const TITLE_LABELS: Record<string, string> = {
  ...NAV_LABELS,
  '/receipt': 'ফি রশিদ',
};

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const identity = useInstitutionIdentity();
  const router = useRouter();
  const { bootstrap } = useBootstrap();
  const { user, loading: authLoading, logout } = useAuth();
  const { t, lang } = useLang();
  const fmt = useFmt();
  const [navOpen, setNavOpen] = useState(false);
  // ?add=1 in the URL = the new-student form was opened from the
  // 'New Admission' sub-menu; drives that sub-menu's highlight.
  const [addStudentActive, setAddStudentActive] = useState(false);
  // Expandable menu groups share one openGroup state (exactly one open at
  // a time) with sub-menu focus (Rakibul, 2026-12-12): opening a group
  // hides ALL other menus — only the open group's header + sub-menus show
  // (the division switcher above stays visible when it is shown at all);
  // tapping the open group's
  // header again closes it and restores every menu. A division group open
  // hides the bordered 'অ্যাডমিন' box too; the Homepage Customize group
  // open inside that box hides the division menus.
  const [openGroup, setOpenGroup] = useState<'students' | 'admission' | 'faculty' | 'homepage' | 'fees' | 'attendance' | 'exams' | null>(null);
  // Current division (each division is treated as a "branch"): picked by
  // long-pressing the current division above the menu for five seconds
  // (Rakibul, 2026-12-12; a normal short tap does nothing), default
  // 'coaching'. Synced from ?division= on navigation (direct load / refresh
  // / back-button included); selecting from the opened list sets it
  // immediately and then pushes the same page with the new ?division=.
  const [currentDivision, setCurrentDivision] = useState<DivisionKey>('coaching');
  // Owner-panel division switches: only ON divisions appear in the
  // switch list. Fail-open (all ON) until/unless the fetch succeeds, so
  // the admin is never locked out (e.g. preview -> production backend
  // without the endpoint yet).
  const { switches: divisionSwitches, features, loaded: divisionSwitchesLoaded } = useDivisionSwitches();
  const enabledDivisions = ADMIN_DIVISIONS.filter((d) => divisionSwitches[d.key]);
  // Rakibul's rule (2026-12-12): with exactly one division ON there is
  // nothing to switch, so the whole division label/box is hidden and the
  // sidebar starts directly with the dashboard. While switches are still
  // loading — or if the fetch failed and fail-open values are in use —
  // keep the box visible to avoid flicker or locking the admin out.
  const showDivisionSwitcher = !divisionSwitchesLoaded || enabledDivisions.length !== 1;
  // If the selected division is switched OFF, the effective division
  // falls back to madrasa (core) or the first ON division; the switcher
  // box and division-scoped links use the effective one immediately.
  const effectiveDivision: DivisionKey = divisionSwitches[currentDivision]
    ? currentDivision
    : fallbackDivision(divisionSwitches, ADMIN_DIVISIONS.map((d) => d.key)) ?? currentDivision;
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [divisionHoldProgress, setDivisionHoldProgress] = useState(0);
  const divisionSwitcherRef = useRef<HTMLDivElement | null>(null);
  const divisionHoldFrameRef = useRef<number | null>(null);
  const divisionHoldStartRef = useRef<number | null>(null);
  const divisionHoldPointerIdRef = useRef<number | null>(null);
  const divisionHoldCompletedRef = useRef(false);
  const today = new Date();
  const dateBn = fmt.num(today.getDate()) + ' ' + fmt.monthName(today.getMonth()) + ' ' + fmt.num(today.getFullYear());

  // Management routes need a login: once auth has finished loading, an
  // anonymous visitor is sent to /login (the Shell only renders on
  // management routes — / and /login render bare, see AppFrame).
  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [authLoading, user, router]);

  // Close the mobile drawer whenever the route changes. The
  // addStudentActive dependency covers tapping 'New Admission' while
  // already on /students (pathname unchanged, only ?add=1 appears) —
  // the drawer must not stay open over the form.
  useEffect(() => {
    setNavOpen(false);
  }, [pathname, addStudentActive]);

  // Lock background scroll while the mobile drawer is open.
  useEffect(() => {
    document.body.style.overflow = navOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [navOpen]);

  const titleKey = Object.keys(TITLE_LABELS)
    .filter((k) => k !== '/dashboard')
    .find((k) => pathname === k || pathname.startsWith(k + '/'));
  const title = titleKey ? t(TITLE_LABELS[titleKey]) : t(TITLE_LABELS['/dashboard']);

  const isActive = (href: string) => {
    if (href === '/students') return pathname === '/students' || pathname.startsWith('/students/');
    if (href === '/collect') return pathname === '/collect';
    return pathname === href || pathname.startsWith(href + '/');
  };

  // The Homepage Customize group auto-opens on its own sub-pages (direct
  // load / refresh included). Auto-open only — it is closed by clicking its
  // header, never by navigation.
  const homeActive = HOMEPAGE_GROUP_HREFS.some((h) => isActive(h));
  useEffect(() => {
    if (homeActive) setOpenGroup('homepage');
  }, [homeActive]);

  // Same auto-open for the Student Management group on student routes
  // (list and profile pages) — except while the ?add=1 new-admission
  // form is open, which belongs to Admission Management below.
  const studentsActive = STUDENT_GROUP_HREFS.some((h) => isActive(h)) && !addStudentActive;
  useEffect(() => {
    if (studentsActive) setOpenGroup('students');
  }, [studentsActive]);

  // Same auto-open for the Admission Management group on its routes,
  // including the ?add=1 new-admission form on /students.
  const admissionActive =
    ADMISSION_GROUP_HREFS.some((h) => isActive(h)) ||
    (pathname === '/students' && addStudentActive);
  useEffect(() => {
    if (admissionActive) setOpenGroup('admission');
  }, [admissionActive]);

  // Same auto-open for the ফি সেটআপ group on its sub-pages.
  const feeActive = FEE_GROUP_HREFS.some((h) => isActive(h));
  useEffect(() => {
    if (feeActive) setOpenGroup('fees');
  }, [feeActive]);

  // Same auto-open for the অ্যাটেনডেন্স ম্যানেজমেন্ট group on its sub-pages.
  const attendanceActive = ATTENDANCE_GROUP_HREFS.some((h) => isActive(h));
  useEffect(() => {
    if (attendanceActive) setOpenGroup('attendance');
  }, [attendanceActive]);

  // Same auto-open for the পরীক্ষা ব্যবস্থাপনা group on its sub-pages.
  const examsActive = EXAM_GROUP_HREFS.some((h) => isActive(h));
  useEffect(() => {
    if (examsActive) setOpenGroup('exams');
  }, [examsActive]);

  // Same auto-open for the শিক্ষক ও কর্মচারী group on its sub-pages.
  const facultyActive = FACULTY_GROUP_HREFS.some((h) => isActive(h));
  useEffect(() => {
    if (facultyActive) setOpenGroup('faculty');
  }, [facultyActive]);

  // Read the current division from ?division= (no useSearchParams in the
  // Shell, so no Suspense boundary is needed). Runs on navigation and on
  // back/forward (popstate), so the switcher always matches the URL. With
  // no valid ?division= the selection is left as-is (default 'coaching').
  const syncDivisionFromUrl = () => {
    try {
      const div = new URLSearchParams(window.location.search).get('division');
      if (div && ADMIN_DIVISIONS.some((d) => d.key === div)) {
        setCurrentDivision(div as DivisionKey);
      }
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    syncDivisionFromUrl();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  useEffect(() => {
    window.addEventListener('popstate', syncDivisionFromUrl);
    return () => window.removeEventListener('popstate', syncDivisionFromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Owner switched the selected division OFF: settle on the fallback
  // division, and if the URL explicitly names the OFF division, rewrite
  // it so the page data matches the switcher box.
  useEffect(() => {
    if (!divisionSwitchesLoaded || divisionSwitches[currentDivision]) return;
    const fb = fallbackDivision(divisionSwitches, ADMIN_DIVISIONS.map((d) => d.key));
    if (!fb) return;
    setCurrentDivision(fb);
    try {
      const param = new URLSearchParams(window.location.search).get('division');
      if (param === currentDivision) router.replace(`${pathname}?division=${fb}`);
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [divisionSwitchesLoaded, divisionSwitches, currentDivision, pathname]);

  const currentDiv = ADMIN_DIVISIONS.find((d) => d.key === effectiveDivision) ?? ADMIN_DIVISIONS[0];
  const selectDivision = (key: DivisionKey) => {
    setCurrentDivision(key);
    setSwitcherOpen(false);
    router.push(`${pathname}?division=${key}`);
  };

  // Five-second press-and-hold on the current division opens the switch
  // list. Pointer Events cover touch and mouse with one path; releasing,
  // cancelling, or sliding off the box before five seconds resets the gold
  // progress fill without opening anything.
  const cancelDivisionHold = () => {
    if (divisionHoldFrameRef.current !== null) {
      cancelAnimationFrame(divisionHoldFrameRef.current);
    }
    divisionHoldFrameRef.current = null;
    divisionHoldStartRef.current = null;
    divisionHoldPointerIdRef.current = null;
    divisionHoldCompletedRef.current = false;
    setDivisionHoldProgress(0);
  };

  const startDivisionHold = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (switcherOpen || divisionHoldPointerIdRef.current !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture is a safeguard; the hold still works without it. */
    }

    divisionHoldPointerIdRef.current = event.pointerId;
    divisionHoldCompletedRef.current = false;
    divisionHoldStartRef.current = performance.now();
    setDivisionHoldProgress(0.01);

    const tick = (now: number) => {
      const startedAt = divisionHoldStartRef.current;
      if (startedAt === null) return;
      const progress = Math.min((now - startedAt) / DIVISION_HOLD_MS, 1);
      if (progress >= 1) {
        divisionHoldFrameRef.current = null;
        divisionHoldStartRef.current = null;
        divisionHoldCompletedRef.current = true;
        setDivisionHoldProgress(0);
        setSwitcherOpen(true);
        return;
      }
      setDivisionHoldProgress(progress);
      divisionHoldFrameRef.current = requestAnimationFrame(tick);
    };
    divisionHoldFrameRef.current = requestAnimationFrame(tick);
  };

  const endDivisionHold = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (divisionHoldPointerIdRef.current !== event.pointerId) return;
    if (divisionHoldCompletedRef.current) {
      divisionHoldPointerIdRef.current = null;
      divisionHoldCompletedRef.current = false;
      setDivisionHoldProgress(0);
      return;
    }
    cancelDivisionHold();
  };

  const moveDivisionHold = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (
      divisionHoldPointerIdRef.current !== event.pointerId ||
      divisionHoldCompletedRef.current ||
      divisionHoldStartRef.current === null
    ) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (outside) cancelDivisionHold();
  };

  // Once opened, tapping anywhere outside the switcher (or pressing Escape)
  // closes the list without switching. The × in the list does the same.
  useEffect(() => {
    if (!switcherOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (
        divisionSwitcherRef.current &&
        !divisionSwitcherRef.current.contains(event.target as Node)
      ) {
        setSwitcherOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSwitcherOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [switcherOpen]);

  // If switches change to a single ON division while the list is open
  // (e.g. flipped in the owner panel in another tab), close the list so
  // it cannot reappear unexpectedly when a second division returns.
  useEffect(() => {
    if (!showDivisionSwitcher && switcherOpen) setSwitcherOpen(false);
  }, [showDivisionSwitcher, switcherOpen]);

  useEffect(
    () => () => {
      if (divisionHoldFrameRef.current !== null) {
        cancelAnimationFrame(divisionHoldFrameRef.current);
      }
    },
    [],
  );

  // Role gating: Users is Super Admin only; Settings is hidden from Admins
  // (the backend also returns 403 for them). While auth is still loading
  // the role is unknown, so Settings stays visible to avoid a flash.
  const isSuper = user?.role === 'SUPER_ADMIN';
  const isAdmin = user?.role === 'ADMIN';
  const visibleEntry = (e: NavEntry) => {
    // Owner-panel feature switches hide their menus (2026-12-19).
    if (e.type === 'group') {
      if (e.key === 'attendance') return features.attendance;
      if (e.key === 'exams') return features.result;
      return true;
    }
    if (e.href === '/chats') return features.chat;
    if (e.href === '/sheets') return features.sheet;
    if (e.href === '/users') return isSuper;
    if (e.href === '/fee-discounts') return isSuper;
    if (e.href === '/settings') return !isAdmin;
    return true;
  };

  // Nav icons: the dashboard reuses the grid icon, Users reuses the people icon.
  const iconFor = (href: string) => {
    if (NavIcons[href]) return NavIcons[href];
    if (href === '/dashboard') return NavIcons['/'];
    return NavIcons['/students'];
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="layout">
      <Suspense fallback={null}>
        <AddParamWatcher onChange={setAddStudentActive} />
      </Suspense>
      {navOpen && <div className="nav-overlay" onClick={() => setNavOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar no-print${navOpen ? ' open' : ''}`}>
        <button type="button" className="nav-close" onClick={() => setNavOpen(false)} aria-label={t('মেনু বন্ধ করুন')}>
          ✕
        </button>
        <div className="brand">
          <InstitutionLogo />
          <b className="brand-short">{identity.isCustomer ? (identity.idPrefix || bootstrap?.idPrefix || '') : identity.known ? 'QAP' : ''}</b>
        </div>
        {showDivisionSwitcher && (
        <div className="div-switcher" ref={divisionSwitcherRef}>
          <div className="div-switcher-label">{t('বিভাগ')}</div>
          <button
            type="button"
            className={`div-switcher-btn${switcherOpen ? ' open' : ''}${divisionHoldProgress > 0 ? ' holding' : ''}`}
            style={
              {
                '--division-hold-progress': `${divisionHoldProgress * 100}%`,
              } as React.CSSProperties
            }
            onPointerDown={startDivisionHold}
            onPointerUp={endDivisionHold}
            onPointerCancel={endDivisionHold}
            onPointerMove={moveDivisionHold}
            onContextMenu={(event) => event.preventDefault()}
            onDragStart={(event) => event.preventDefault()}
            aria-haspopup="listbox"
            aria-expanded={switcherOpen}
            aria-label={`${t(divisionLabel(currentDiv.key, divisionSwitches.coreDivision))} — ${t('বিভাগ বদলাতে ৫ সেকেন্ড চেপে ধরুন')}`}
            title={t('বিভাগ বদলাতে ৫ সেকেন্ড চেপে ধরুন')}
          >
            <span className="div-switcher-hold-progress" aria-hidden="true" />
            <span
              className="div-switcher-dot"
              aria-hidden="true"
              style={{ backgroundColor: currentDiv.colour }}
            />
            <span className="div-switcher-name">{t(divisionLabel(currentDiv.key, divisionSwitches.coreDivision))}</span>
          </button>
          {switcherOpen && (
            <div className="div-switcher-opts" role="listbox" aria-label={t('বিভাগ')}>
              <div className="div-switcher-opts-head">
                <span>{t('বিভাগ বেছে নিন')}</span>
                <button
                  type="button"
                  className="div-switcher-close"
                  onClick={() => setSwitcherOpen(false)}
                  aria-label={t('বন্ধ করুন')}
                >
                  ✕
                </button>
              </div>
              {enabledDivisions.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  role="option"
                  aria-selected={d.key === effectiveDivision}
                  className={`div-switcher-opt${d.key === effectiveDivision ? ' active' : ''}`}
                  onClick={() => selectDivision(d.key)}
                >
                  <span
                    className="div-switcher-dot"
                    aria-hidden="true"
                    style={{ backgroundColor: d.colour }}
                  />
                  <span className="div-switcher-name">{t(divisionLabel(d.key, divisionSwitches.coreDivision))}</span>
                  {d.key === effectiveDivision && (
                    <span className="div-switcher-check" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        )}
        <nav className="nav">
          {(() => {
            const renderHomepageGroup = () => {
              const isOpen = openGroup === 'homepage';
              const subs = HOMEPAGE_GROUP_HREFS.map((h) => ({ label: NAV_LABELS[h], href: h, path: h }));
              return (
                <div className="nav-group" key="homepage">
                  <button
                    type="button"
                    className={`nav-group-btn${homeActive ? ' active' : ''}`}
                    onClick={() => setOpenGroup(isOpen ? null : 'homepage')}
                    aria-expanded={isOpen}
                  >
                    <span className="nav-ic" aria-hidden="true">
                      {NavIcons['/homepage-customize']}
                    </span>
                    {t('হোমপেজ কাস্টমাইজ')}
                    <span className={`nav-chev${isOpen ? ' open' : ''}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="nav-sub">
                      {subs.map((s) => (
                        <Link key={s.href} href={s.href} className={isActive(s.path) ? 'active' : ''}>
                          {t(s.label)}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            };
            const renderStudentGroup = () => {
              const isOpen = openGroup === 'students';
              return (
                <div className="nav-group" key="students">
                  <button
                    type="button"
                    className={`nav-group-btn${studentsActive ? ' active' : ''}`}
                    onClick={() => setOpenGroup(isOpen ? null : 'students')}
                    aria-expanded={isOpen}
                  >
                    <span className="nav-ic" aria-hidden="true">
                      {NavIcons['/students']}
                    </span>
                    {t('ছাত্র ব্যবস্থাপনা')}
                    <span className={`nav-chev${isOpen ? ' open' : ''}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="nav-sub">
                      {STUDENT_GROUP_SUBS.map((s) => {
                        const href = `${s.href}?division=${effectiveDivision}`;
                        // Student List highlights on the list/profile,
                        // except while the ?add=1 new-admission form is
                        // open (that highlights New Admission instead).
                        const active = isActive(s.href) && !addStudentActive;
                        return (
                          <Link key={s.label} href={href} className={active ? 'active' : ''}>
                            <span className="nav-ic" aria-hidden="true">
                              {NavIcons[s.icon]}
                            </span>
                            {t(s.label)}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            };
            const renderAdmissionGroup = () => {
              const isOpen = openGroup === 'admission';
              return (
                <div className="nav-group" key="admission">
                  <button
                    type="button"
                    className={`nav-group-btn${admissionActive ? ' active' : ''}`}
                    onClick={() => setOpenGroup(isOpen ? null : 'admission')}
                    aria-expanded={isOpen}
                  >
                    <span className="nav-ic" aria-hidden="true">
                      {NavIcons['/students/add']}
                    </span>
                    {t('ভর্তি ব্যবস্থাপনা')}
                    <span className={`nav-chev${isOpen ? ' open' : ''}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="nav-sub">
                      {ADMISSION_GROUP_SUBS.filter((s) => features.onlineAdmission || s.href !== '/admissions').map((s) => {
                        const href = s.add
                          ? `${s.href}?division=${effectiveDivision}&add=1`
                          : DIVISION_SCOPED_HREFS.includes(s.href)
                            ? `${s.href}?division=${effectiveDivision}`
                            : s.href;
                        // New Admission highlights while its form is
                        // open (?add=1); the rest highlight on their
                        // own routes.
                        const active = s.add
                          ? pathname === '/students' && addStudentActive
                          : isActive(s.href);
                        return (
                          <Link key={s.label} href={href} className={active ? 'active' : ''}>
                            <span className="nav-ic" aria-hidden="true">
                              {NavIcons[s.icon]}
                            </span>
                            {t(s.label)}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            };
            const renderFeeGroup = () => {
              const isOpen = openGroup === 'fees';
              // Role rules, as today: মাসিক ছাড় is Super Admin only;
              // মাসিক ফি সেটআপ lives in Settings, which Admins cannot see.
              const subs = FEE_GROUP_SUBS.filter((s) => {
                if (s.href === '/fee-discounts') return isSuper;
                if (s.href === '/settings') return !isAdmin;
                return true;
              });
              return (
                <div className="nav-group" key="fees">
                  <button
                    type="button"
                    className={`nav-group-btn${feeActive ? ' active' : ''}`}
                    onClick={() => setOpenGroup(isOpen ? null : 'fees')}
                    aria-expanded={isOpen}
                  >
                    <span className="nav-ic" aria-hidden="true">
                      {NavIcons['/settings']}
                    </span>
                    {t('হিসাব ও অর্থ')}
                    <span className={`nav-chev${isOpen ? ' open' : ''}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="nav-sub">
                      {subs.map((s) => {
                        const href = DIVISION_SCOPED_HREFS.includes(s.href)
                          ? `${s.href}?division=${effectiveDivision}`
                          : s.href;
                        return (
                          <Link key={s.href} href={href} className={isActive(s.href) ? 'active' : ''}>
                            <span className="nav-ic" aria-hidden="true">
                              {NavIcons[s.icon]}
                            </span>
                            {t(s.label)}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            };
            const renderAttendanceGroup = () => {
              const isOpen = openGroup === 'attendance';
              return (
                <div className="nav-group" key="attendance">
                  <button
                    type="button"
                    className={`nav-group-btn${attendanceActive ? ' active' : ''}`}
                    onClick={() => setOpenGroup(isOpen ? null : 'attendance')}
                    aria-expanded={isOpen}
                  >
                    <span className="nav-ic" aria-hidden="true">
                      {NavIcons['/students']}
                    </span>
                    {t('অ্যাটেনডেন্স ম্যানেজমেন্ট')}
                    <span className={`nav-chev${isOpen ? ' open' : ''}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="nav-sub">
                      {ATTENDANCE_GROUP_SUBS.map((s) => (
                        <Link key={s.href} href={s.href} className={isActive(s.href) ? 'active' : ''}>
                          <span className="nav-ic" aria-hidden="true">
                            {NavIcons[s.icon]}
                          </span>
                          {t(s.label)}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            };
            const renderExamsGroup = () => {
              const isOpen = openGroup === 'exams';
              return (
                <div className="nav-group" key="exams">
                  <button
                    type="button"
                    className={`nav-group-btn${examsActive ? ' active' : ''}`}
                    onClick={() => setOpenGroup(isOpen ? null : 'exams')}
                    aria-expanded={isOpen}
                  >
                    <span className="nav-ic" aria-hidden="true">
                      {NavIcons['/routine']}
                    </span>
                    {t('পরীক্ষা ব্যবস্থাপনা')}
                    <span className={`nav-chev${isOpen ? ' open' : ''}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="nav-sub">
                      {EXAM_GROUP_SUBS.map((s) => (
                        <Link key={s.href} href={s.href} className={isActive(s.href) ? 'active' : ''}>
                          <span className="nav-ic" aria-hidden="true">
                            {NavIcons[s.icon]}
                          </span>
                          {t(s.label)}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            };
            const renderFacultyGroup = () => {
              const isOpen = openGroup === 'faculty';
              return (
                <div className="nav-group" key="faculty">
                  <button
                    type="button"
                    className={`nav-group-btn${facultyActive ? ' active' : ''}`}
                    onClick={() => setOpenGroup(isOpen ? null : 'faculty')}
                    aria-expanded={isOpen}
                  >
                    <span className="nav-ic" aria-hidden="true">
                      {NavIcons['/teachers']}
                    </span>
                    {t('শিক্ষক ও কর্মচারী')}
                    <span className={`nav-chev${isOpen ? ' open' : ''}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="nav-sub">
                      {FACULTY_GROUP_SUBS.filter((s) => features.attendance || s.href !== '/faculty-attendance').map((s) => {
                        const href = DIVISION_SCOPED_HREFS.includes(s.href)
                          ? `${s.href}?division=${effectiveDivision}`
                          : s.href;
                        return (
                          <Link key={s.href} href={href} className={isActive(s.href) ? 'active' : ''}>
                            <span className="nav-ic" aria-hidden="true">
                              {NavIcons[s.icon]}
                            </span>
                            {t(s.label)}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            };
            const renderEntry = (e: NavEntry) => {
              if (e.type === 'group')
                return e.key === 'students' ? renderStudentGroup() : e.key === 'admission' ? renderAdmissionGroup() : e.key === 'faculty' ? renderFacultyGroup() : e.key === 'fees' ? renderFeeGroup() : e.key === 'attendance' ? renderAttendanceGroup() : e.key === 'exams' ? renderExamsGroup() : renderHomepageGroup();
              const href = DIVISION_SCOPED_HREFS.includes(e.href)
                ? `${e.href}?division=${effectiveDivision}`
                : e.href;
              return (
                <Link key={e.href} href={href} className={isActive(e.href) ? 'active' : ''}>
                  <span className="nav-ic" aria-hidden="true">
                    {iconFor(e.href)}
                  </span>
                  {t(NAV_LABELS[e.href])}
                </Link>
              );
            };
            // Sub-menu focus: with a group open, only that group (header +
            // sub-menus) shows — every other menu hides, including the
            // 'অ্যাডমিন' box when a division group is open, and the
            // division menus when Homepage Customize is open. Tapping the
            // open group's header closes it and restores all menus.
            if (openGroup === 'students') return renderStudentGroup();
            if (openGroup === 'admission') return renderAdmissionGroup();
            if (openGroup === 'fees') return renderFeeGroup();
            if (openGroup === 'attendance') return renderAttendanceGroup();
            if (openGroup === 'exams') return renderExamsGroup();
            if (openGroup === 'faculty') return renderFacultyGroup();
            if (openGroup === 'homepage')
              return (
                <div className="nav-admin">
                  <div className="nav-admin-label">{t('অ্যাডমিন')}</div>
                  {renderHomepageGroup()}
                </div>
              );
            // Division menus in the middle; the bordered 'অ্যাডমিন' section
            // (common to all divisions) stays at the bottom, unchanged
            // whichever division is selected.
            return (
              <>
                {DIVISION_NAV_ENTRIES.filter(visibleEntry).map(renderEntry)}
                <div className="nav-admin">
                  <div className="nav-admin-label">{t('অ্যাডমিন')}</div>
                  {ADMIN_NAV_ENTRIES.filter(visibleEntry).map(renderEntry)}
                </div>
              </>
            );
          })()}
        </nav>
        <div style={{ marginTop: 20, fontSize: 12, color: '#9fb0c8' }}>
          {t('স্কুল ম্যানেজমেন্ট সফটওয়্যার')}
          <br />
          {bootstrap?.settings?.instituteNameEn ? bootstrap.settings.instituteNameEn + (identity.isCustomer ? '' : ' (QAP)') : ''}
        </div>
      </aside>
      <div className="main">
        <header className="topbar no-print">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setNavOpen(true)}
              aria-label={t('মেনু')}
              aria-expanded={navOpen}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1>{title}</h1>
          </div>
          <div className="topbar-right">
            <ThemeToggle />
            <span className="top-date">{dateBn}</span>
            {bootstrap && <span className="badge top-db-badge">● {bootstrap.mode === 'postgres' ? 'PostgreSQL' : bootstrap.mode}</span>}
            {user && (
              <>
                <span className="badge">
                  {user.name} • {t(user.role === 'SUPER_ADMIN' ? 'সুপার অ্যাডমিন' : 'অ্যাডমিন')}
                </span>
                <button type="button" className="btn small secondary" onClick={handleLogout}>
                  {t('লগআউট')}
                </button>
              </>
            )}
          </div>
        </header>
        <main className="content">
          {authLoading || !user ? <p>{t('লোড হচ্ছে…')}</p> : children}
        </main>
      </div>
    </div>
  );
}
