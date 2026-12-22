// Same-origin: /api/* is proxied to the Express backend by the rewrites in
// next.config.js, so the session cookie is first-party (see next.config.js).
// The backend used to be called cross-site (different vercel.app subdomain),
// and iPhone Safari blocked that cross-site session cookie — a successful
// login bounced back to /login with no error. BASE is empty on purpose; the
// backend URL lives only in next.config.js now.
const BASE = '';

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

// Backend error messages are Bengali. In the admin panel with English
// selected, translate the common ones client-side (2026-12-13 sweep);
// unknown errors show as-is. Public/student/teacher/owner areas stay
// Bengali (BnLangProvider), so translation only applies on admin
// routes when the stored admin language is English.
const ERROR_EN: Record<string, string> = {
  'লগইন করুন।': 'Please log in.',
  'মালিক হিসেবে লগইন করুন।': 'Please log in as the owner.',
  'পরীক্ষা পাওয়া যায়নি।': 'Exam not found.',
  'ছাত্র পাওয়া যায়নি।': 'Student not found.',
  'শ্রেণি নির্বাচন করুন।': 'Please select a class.',
  'সঠিক শ্রেণি দিন।': 'Please give a valid class.',
  'বিভাগ নির্বাচন করুন।': 'Please select a division.',
  'সঠিক তারিখ দিন (YYYY-MM-DD)।': 'Please give a valid date (YYYY-MM-DD).',
  'সঠিক নম্বর দিন।': 'Please give valid marks.',
  'শিক্ষক পাওয়া যায়নি।': 'Teacher not found.',
  'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।': 'The password must be at least 6 characters.',
  'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।': 'The new password must be at least 6 characters.',
  'শ্রেণি নির্ধারিত নয় — অফিসে যোগাযোগ করুন।': 'Class is not set — please contact the office.',
  'এই শ্রেণির অনুমতি নেই।': 'You do not have permission for this class.',
  'টাকার পরিমাণ সঠিক নয়।': 'The amount is not valid.',
  'আপলোড আইডি সঠিক নয়।': 'The upload ID is not valid.',
  'শিক্ষকের নাম দিন।': 'Please enter the teacher’s name.',
  'শুধু PNG বা JPEG ছবি দেওয়া যাবে।': 'Only PNG or JPEG photos are allowed.',
  'বিষয়ের নাম দিন।': 'Please enter the subject name.',
  'শ্রেণির নাম দিন।': 'Please enter the class name.',
  'ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।': 'The username must be at least 3 characters.',
  'মোবাইল নম্বর দিন।': 'Please enter the mobile number.',
  'শ্রেণি পাওয়া যায়নি।': 'Class not found.',
  'মেসেজ পাওয়া যায়নি।': 'Message not found.',
  'ছবিটি JPG, PNG বা WebP হতে হবে।': 'The photo must be JPG, PNG or WebP.',
  'শ্রেণির কী ইংরেজি ছোট হাতের অক্ষরে দিন (যেমন: four)।': 'Please enter the class key in English lowercase letters (e.g. four).',
  'আবেদন পাওয়া যায়নি।': 'Application not found.',
  'সঠিক মাস দিন (YYYY-MM)।': 'Please give a valid month (YYYY-MM).',
  'সঠিক মোবাইল নম্বর দিন (১১ ডিজিট)।': 'Please give a valid mobile number (11 digits).',
  'বর্তমান পাসওয়ার্ড ভুল।': 'The current password is wrong.',
  'ভয়েস মেসেজ পাওয়া যায়নি।': 'Voice message not found.',
  'সঠিক ছাত্র নির্বাচন করুন।': 'Please select a valid student.',
  'প্রতিষ্ঠান পাওয়া যায়নি।': 'Institution not found.',
  'একটি সমস্যা হয়েছে।': 'Something went wrong.',
  'একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।': 'Something went wrong. Please try again.',
  'ক্যাটাগরির নাম দিন।': 'Please enter the category name.',
  'ক্যাটাগরি পাওয়া যায়নি।': 'Category not found.',
  'নাম দিন।': 'Please enter the name.',
  'নোটিশ পাওয়া যায়নি।': 'Notice not found.',
  'মেসেজ লিখুন।': 'Please write a message.',
  'ট্রানজেকশন আইডি (TrxID) দিন।': 'Please enter the Transaction ID (TrxID).',
  'এই ট্রানজেকশন আইডিটি ইতিমধ্যে ব্যবহার করা হয়েছে। অনুগ্রহ করে সঠিক ট্রানজেকশন আইডি দিন।': 'This Transaction ID has already been used. Please enter the correct Transaction ID.',
  'ছবিটি সঠিক নয়।': 'The photo is not valid.',
  'ব্যানার পাওয়া যায়নি।': 'Banner not found.',
  'ডিজাইনটি সঠিক নয়।': 'The design is not valid.',
  'বড় শিরোনাম লিখুন।': 'Please write the main title.',
  'লিংকটি সঠিক নয় — https:// দিয়ে শুরু করুন অথবা ওয়েবসাইটের পেজের ঠিকানা দিন (যেমন /admission)।': 'The link is not valid — start with https:// or give a page address of this website (e.g. /admission).',
  'শেষ তারিখটি সঠিক নয়।': 'The end date is not valid.',
  'ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।': 'The photo is larger than 1 MB — upload a smaller photo.',
  'বৈশিষ্ট্যের লেখা দিন।': 'Please enter the feature text.',
  'বৈশিষ্ট্য পাওয়া যায়নি।': 'Feature not found.',
  'পেমেন্ট পাওয়া যায়নি।': 'Payment not found.',
  'এই পেমেন্টটি ইতিমধ্যে নিষ্পত্তি হয়েছে।': 'This payment has already been settled.',
  'বিষয় দিন।': 'Please enter the subject.',
  'শীটের শিরোনাম দিন।': 'Please enter the sheet title.',
  'ফাইলটি PDF নয়।': 'The file is not a PDF.',
  'শীট পাওয়া যায়নি।': 'Sheet not found.',
  'শিক্ষকের মোবাইল নম্বর দিন।': 'Please enter the teacher’s mobile number.',
  'ভবিষ্যতের তারিখে হাজিরা দেওয়া যাবে না।': 'Attendance cannot be given for a future date.',
  'সব ছাত্রকে এই শ্রেণির সক্রিয় ছাত্র হতে হবে।': 'All students must be active students of this class.',
  'এই পরীক্ষাটি বন্ধ আছে — নম্বর দেওয়া যাবে না।': 'This exam is turned off — marks cannot be entered.',
  'পরীক্ষার ধরন সঠিক নয় (weekly / monthly / model)।': 'The exam type is not valid (weekly / monthly / model).',
  'ফলাফল ইতিমধ্যে প্রকাশ হয়েছে — প্রকাশের সময় আর বদলানো যাবে না।': 'The results have already been published — the publish time can no longer be changed.',
  'প্রতিষ্ঠানের নাম দিন।': 'Please enter the institution name.',
  'প্রকাশের সময় সঠিক নয়।': 'The publish time is not valid.',
  'পাওয়া যায়নি।': 'Not found.',
  'ছাত্রের নাম দিন।': 'Please enter the student’s name.',
  'ছাত্র নির্বাচন করুন।': 'Please select a student.',
  'কমপক্ষে একটি মাস নির্বাচন করুন।': 'Please select at least one month.',
  'বিবরণ দিন।': 'Please enter the description.',
  'ব্যয় পাওয়া যায়নি।': 'Expense not found.',
  'ছবি পাওয়া যায়নি।': 'Photo not found.',
  'বিষয় পাওয়া যায়নি।': 'Subject not found.',
  'সেটআপ ইতিমধ্যে সম্পন্ন হয়েছে।': 'Setup has already been completed.',
  'ভুল ইউজারনেম বা পাসওয়ার্ড।': 'Wrong username or password.',
  'এই ইউজারনেম ইতিমধ্যে ব্যবহৃত হচ্ছে।': 'This username is already in use.',
  'নিজের অ্যাকাউন্ট বন্ধ করা যাবে না।': 'You cannot disable your own account.',
  'আপনার নাম দিন।': 'Please enter your name.',
  'সার্ভারের সাথে সংযোগ করা যাচ্ছে না। ব্যাকএন্ড (পোর্ট ৪০০০) চালু আছে কি না দেখুন।': 'Cannot connect to the server. Please check whether the backend (port 4000) is running.',
  'সার্ভার থেকে ভুল উত্তর এসেছে।': 'The server sent an invalid response.',
  'অজানা ত্রুটি।': 'Unknown error.',
};

function translateError(error: string): string {
  try {
    if (typeof window === 'undefined') return error;
    const path = window.location.pathname;
    const bare =
      path === '/' || path === '/login' || path.startsWith('/notice') ||
      path.startsWith('/division') || path.startsWith('/class') ||
      path.startsWith('/admission') && !path.startsWith('/admissions') ||
      path.startsWith('/student') && !path.startsWith('/student-payments') ||
      path.startsWith('/teacher') || path.startsWith('/receipt') ||
      path.startsWith('/owner');
    if (bare) return error;
    // Admin default language is English on a new device (no stored
    // preference); only a stored Bengali choice keeps errors in Bengali.
    if (localStorage.getItem('qap-lang') === 'bn') return error;
    return ERROR_EN[error] || error;
  } catch {
    return error;
  }
}


async function call<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
  } catch {
    return { ok: false, error: translateError('সার্ভারের সাথে সংযোগ করা যাচ্ছে না। ব্যাকএন্ড (পোর্ট ৪০০০) চালু আছে কি না দেখুন।') };
  }
  let json: { ok?: boolean; data?: T; error?: string } = {};
  try {
    json = await res.json();
  } catch {
    return { ok: false, error: translateError('সার্ভার থেকে ভুল উত্তর এসেছে।') };
  }
  if (json.ok) return { ok: true, data: json.data as T };
  return { ok: false, error: translateError(json.error || 'অজানা ত্রুটি।') };
}

export const api = {
  get: <T>(path: string) => call<T>(path),
  post: <T>(path: string, body?: unknown) =>
    call<T>(path, { method: 'POST', body: body === undefined ? '{}' : JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    call<T>(path, { method: 'PUT', body: body === undefined ? '{}' : JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    call<T>(path, { method: 'PATCH', body: body === undefined ? '{}' : JSON.stringify(body) }),
  del: <T>(path: string) => call<T>(path, { method: 'DELETE' }),

  bootstrap: () => call<Bootstrap>('/api/bootstrap'),
  dashboard: (month: string, division?: string) =>
    call<DashboardData>(`/api/dashboard?month=${encodeURIComponent(month)}${division ? `&division=${encodeURIComponent(division)}` : ''}`),
  dues: (month: string) => call<PendingFee[]>(`/api/dues?month=${encodeURIComponent(month)}`),
  reports: (month: string) => call<ReportData>(`/api/reports?month=${encodeURIComponent(month)}`),

  // ---- Auth (session cookie, see backend API contract) ----
  // authStatus also returns the current session user, so the login page
  // needs only this one call (no separate /me first).
  authStatus: () => call<{ setupNeeded: boolean; user: AuthUser | null }>('/api/auth/status'),
  setup: (body: { name: string; username: string; password: string }) =>
    call<{ user: AuthUser }>('/api/auth/setup', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { username: string; password: string }) =>
    call<{ user: AuthUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => call<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: '{}' }),
  me: () => call<{ user: AuthUser }>('/api/auth/me'),
  listUsers: () => call<AuthUser[]>('/api/auth/users'),
  createUser: (body: { name: string; username: string; password: string }) =>
    call<{ user: AuthUser }>('/api/auth/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id: number, body: { active?: boolean; password?: string }) =>
    call<{ user: AuthUser }>(`/api/auth/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  // ---- Public (no login needed) ----
  // Owner-panel division switches for this institution (which divisions
  // are ON). The admin sidebar and public site hide OFF divisions; on
  // any failure callers fall back to all divisions visible.
  publicDivisions: () => call<PublicDivisionSwitches>('/api/public/divisions'),
  // Homepage template chosen in the owner panel ('classic' | 'green-gold').
  publicTemplate: () => call<{ template: string }>('/api/public/template'),
  publicInfo: () => call<PublicInfo>('/api/public/info'),
  // "Live Visitor" badge: registers this browser's visitor id for
  // today (Dhaka) and returns today's unique visitor count.
  publicVisitor: (visitorId: string) =>
    call<{ date: string; count: number }>('/api/public/visitor', {
      method: 'POST',
      body: JSON.stringify({ visitorId }),
    }),
  publicNotices: () => call<PublicNotice[]>('/api/public/notices'),
  publicTestimonials: () => call<PublicTestimonial[]>('/api/public/testimonials'),
  publicDirectors: () => call<PublicDirector[]>('/api/public/directors'),
  publicEvents: () => call<PublicEvent[]>('/api/public/events'),
  publicBoardResults: () => call<PublicBoardResult[]>('/api/public/board-results'),
  publicVideoGallery: () => call<PublicVideo[]>('/api/public/video-gallery'),
  publicAdmissionSteps: (division: string) =>
    call<PublicAdmissionStep[]>(`/api/public/admission-steps?division=${encodeURIComponent(division)}`),
  publicDivisionContent: (division: string) =>
    call<PublicDivisionContent>(`/api/public/division-content?division=${encodeURIComponent(division)}`),
  publicClassDetails: (classKey?: string) =>
    call<PublicClassDetail[]>(
      classKey
        ? `/api/public/class-details?class=${encodeURIComponent(classKey)}`
        : '/api/public/class-details',
    ),
  publicActiveBanner: () => call<PublicBanner | null>('/api/public/banners/active'),
  publicGeneratedBanner: () =>
    call<GeneratedBannerAdmin | null>('/api/public/generated-banner/active'),
  publicBannerSettings: () => call<BannerSettings>('/api/public/banner-settings'),
  publicNotice: (id: number) => call<PublicNotice>(`/api/public/notices/${id}`),
  publicRoutine: () => call<RoutineData>('/api/public/routine'),
  sendMessage: (body: MessageInput) =>
    call<{ id: number }>('/api/public/messages', { method: 'POST', body: JSON.stringify(body) }),

  // ---- Notices (admin) ----
  listNotices: () => call<NoticeAdmin[]>('/api/notices'),
  createNotice: (body: NoticeInput) =>
    call<{ row: number; id: number }>('/api/notices', { method: 'POST', body: JSON.stringify(body) }),
  updateNotice: (id: number, body: Partial<NoticeInput>) =>
    call<{ row: number }>(`/api/notices/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteNotice: (id: number) => call<{ deleted: boolean }>(`/api/notices/${id}`, { method: 'DELETE' }),

  // ---- Testimonials (admin) ----
  listTestimonials: () => call<TestimonialAdmin[]>('/api/testimonials'),
  createTestimonial: (body: TestimonialInput) =>
    call<{ row: number; id: number }>('/api/testimonials', { method: 'POST', body: JSON.stringify(body) }),
  updateTestimonial: (id: number, body: Partial<TestimonialInput>) =>
    call<{ row: number }>(`/api/testimonials/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTestimonial: (id: number) => call<{ deleted: boolean }>(`/api/testimonials/${id}`, { method: 'DELETE' }),

  // ---- Directors (admin) ----
  listDirectors: () => call<DirectorAdmin[]>('/api/directors'),
  createDirector: (body: DirectorInput) =>
    call<{ row: number; id: number }>('/api/directors', { method: 'POST', body: JSON.stringify(body) }),
  updateDirector: (id: number, body: Partial<DirectorInput>) =>
    call<{ row: number }>(`/api/directors/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDirector: (id: number) => call<{ deleted: boolean }>(`/api/directors/${id}`, { method: 'DELETE' }),

  // ---- Events (admin) ----
  // Event photos for the homepage Events marquee (base64 data URL, max
  // ~1MB). The public homepage reads the active ones from
  // /api/public/events; with none active it shows placeholder images.
  listEvents: () => call<EventAdmin[]>('/api/events'),
  createEvent: (body: EventInput) =>
    call<{ row: number; id: number }>('/api/events', { method: 'POST', body: JSON.stringify(body) }),
  updateEvent: (id: number, body: Partial<EventInput>) =>
    call<{ row: number }>(`/api/events/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteEvent: (id: number) => call<{ deleted: boolean }>(`/api/events/${id}`, { method: 'DELETE' }),
  // ---- Board exam results (admin) ----
  // Homepage results section: division -> exam-type tabs -> year
  // cards. Exam type is admin-named free text (add/edit/delete).
  listBoardResults: () => call<BoardResultAdmin[]>('/api/board-results'),
  createBoardResult: (body: BoardResultInput) =>
    call<{ row: number; id: number }>('/api/board-results', { method: 'POST', body: JSON.stringify(body) }),
  updateBoardResult: (id: number, body: Partial<BoardResultInput>) =>
    call<{ row: number }>(`/api/board-results/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteBoardResult: (id: number) => call<{ deleted: boolean }>(`/api/board-results/${id}`, { method: 'DELETE' }),
  // ---- Video gallery (admin) ----
  // Homepage section below the events: YouTube/Facebook links,
  // optional custom thumbnail (base64, ≤1MB) + duration label.
  listVideoGallery: () => call<VideoAdmin[]>('/api/video-gallery'),
  createVideo: (body: VideoInput) =>
    call<{ row: number; id: number }>('/api/video-gallery', { method: 'POST', body: JSON.stringify(body) }),
  updateVideo: (id: number, body: Partial<VideoInput>) =>
    call<{ row: number }>(`/api/video-gallery/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteVideo: (id: number) => call<{ deleted: boolean }>(`/api/video-gallery/${id}`, { method: 'DELETE' }),

  // ---- Admission steps (admin) ----
  // The "ভর্তি প্রক্রিয়া" steps on every public division page (Ten Minute
  // School checklist card). The public page reads the active ones from
  // /api/public/admission-steps?division=; with no rows for a division it
  // falls back to the hardcoded steps in divisions.ts.
  listAdmissionSteps: () => call<AdmissionStepAdmin[]>('/api/admission-steps'),
  createAdmissionStep: (body: AdmissionStepInput) =>
    call<{ row: number; id: number }>('/api/admission-steps', { method: 'POST', body: JSON.stringify(body) }),
  updateAdmissionStep: (id: number, body: Partial<AdmissionStepInput>) =>
    call<{ row: number }>(`/api/admission-steps/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteAdmissionStep: (id: number) => call<{ deleted: boolean }>(`/api/admission-steps/${id}`, { method: 'DELETE' }),

  // ---- Division content (admin) ----
  // Per-division public-page content (info, docs, courses, features),
  // edited from /division-customize. The public page reads it from
  // /api/public/division-content?division= and falls back to divisions.ts.
  getDivisionInfo: (division: string) =>
    call<DivisionInfoAdmin | null>(`/api/division-info?division=${encodeURIComponent(division)}`),
  saveDivisionInfo: (body: DivisionInfoInput) =>
    call<{ row: number; id: number }>('/api/division-info', { method: 'PUT', body: JSON.stringify(body) }),
  listDivisionDocs: (division: string) =>
    call<DivisionDocAdmin[]>(`/api/division-docs?division=${encodeURIComponent(division)}`),
  createDivisionDoc: (body: DivisionDocInput) =>
    call<{ row: number; id: number }>('/api/division-docs', { method: 'POST', body: JSON.stringify(body) }),
  updateDivisionDoc: (id: number, body: Partial<DivisionDocInput>) =>
    call<{ row: number }>(`/api/division-docs/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDivisionDoc: (id: number) => call<{ deleted: boolean }>(`/api/division-docs/${id}`, { method: 'DELETE' }),
  listDivisionCourses: (division: string) =>
    call<DivisionCourseAdmin[]>(`/api/division-courses?division=${encodeURIComponent(division)}`),
  createDivisionCourse: (body: DivisionCourseInput) =>
    call<{ row: number; id: number }>('/api/division-courses', { method: 'POST', body: JSON.stringify(body) }),
  updateDivisionCourse: (id: number, body: Partial<DivisionCourseInput>) =>
    call<{ row: number }>(`/api/division-courses/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDivisionCourse: (id: number) => call<{ deleted: boolean }>(`/api/division-courses/${id}`, { method: 'DELETE' }),
  listDivisionFeatures: (division: string) =>
    call<DivisionFeatureAdmin[]>(`/api/division-features?division=${encodeURIComponent(division)}`),
  createDivisionFeature: (body: DivisionFeatureInput) =>
    call<{ row: number; id: number }>('/api/division-features', { method: 'POST', body: JSON.stringify(body) }),
  updateDivisionFeature: (id: number, body: Partial<DivisionFeatureInput>) =>
    call<{ row: number }>(`/api/division-features/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteDivisionFeature: (id: number) => call<{ deleted: boolean }>(`/api/division-features/${id}`, { method: 'DELETE' }),
  // ---- Class group cards (admin, batch 10) ----
  // Admin-defined level/batch cards per division (e.g. ক্লাস প্লে–২);
  // classKeys lists the ClassDetail keys the card groups, in order.
  // The public division page reads the active ones from
  // /api/public/division-content?division= as `classGroupCards`.
  listClassGroupCards: (division?: string) =>
    call<ClassGroupCardAdmin[]>(
      division
        ? `/api/class-group-cards?division=${encodeURIComponent(division)}`
        : '/api/class-group-cards',
    ),
  createClassGroupCard: (body: ClassGroupCardInput) =>
    call<{ row: number; id: number; card: ClassGroupCardAdmin }>('/api/class-group-cards', { method: 'POST', body: JSON.stringify(body) }),
  updateClassGroupCard: (id: number, body: Partial<ClassGroupCardInput>) =>
    call<{ row: number; card: ClassGroupCardAdmin }>(`/api/class-group-cards/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteClassGroupCard: (id: number) => call<{ deleted: boolean }>(`/api/class-group-cards/${id}`, { method: 'DELETE' }),

  // ---- Class details (admin, /class-customize) ----
  getClassDetail: (classKey: string) =>
    call<ClassDetailAdmin | null>(`/api/class-details?class=${encodeURIComponent(classKey)}`),
  listClassDetails: () => call<ClassDetailAdmin[]>('/api/class-details'),
  createClassDetail: (body: ClassDetailInput) =>
    call<{ row: number; id: number }>('/api/class-details', { method: 'POST', body: JSON.stringify(body) }),
  saveClassDetail: (body: ClassDetailInput) =>
    call<{ row: number; id: number }>('/api/class-details', { method: 'PUT', body: JSON.stringify(body) }),
  deleteClassDetail: (id: number) => call<{ deleted: boolean }>(`/api/class-details/${id}`, { method: 'DELETE' }),
  listClassFeatures: (classKey: string) =>
    call<ClassFeatureAdmin[]>(`/api/class-features?class=${encodeURIComponent(classKey)}`),
  createClassFeature: (body: ClassFeatureInput) =>
    call<{ row: number; id: number }>('/api/class-features', { method: 'POST', body: JSON.stringify(body) }),
  updateClassFeature: (id: number, body: Partial<ClassFeatureInput>) =>
    call<{ row: number }>(`/api/class-features/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteClassFeature: (id: number) => call<{ deleted: boolean }>(`/api/class-features/${id}`, { method: 'DELETE' }),
  // ---- Class section lists (admin, /class-customize) ----
  // Accordion ("কী কী থাকছে"), exclusive features, syllabus, FAQ — each
  // list/create/update/delete, same pattern as the features above.
  listClassAccordion: (classKey: string) =>
    call<ClassSectionAdmin[]>(`/api/class-accordion?class=${encodeURIComponent(classKey)}`),
  createClassAccordion: (body: ClassSectionInput) =>
    call<{ row: number; id: number }>('/api/class-accordion', { method: 'POST', body: JSON.stringify(body) }),
  updateClassAccordion: (id: number, body: Partial<ClassSectionInput>) =>
    call<{ row: number }>(`/api/class-accordion/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteClassAccordion: (id: number) => call<{ deleted: boolean }>(`/api/class-accordion/${id}`, { method: 'DELETE' }),
  listClassExclusive: (classKey: string) =>
    call<ClassSectionAdmin[]>(`/api/class-exclusive?class=${encodeURIComponent(classKey)}`),
  createClassExclusive: (body: ClassSectionInput) =>
    call<{ row: number; id: number }>('/api/class-exclusive', { method: 'POST', body: JSON.stringify(body) }),
  updateClassExclusive: (id: number, body: Partial<ClassSectionInput>) =>
    call<{ row: number }>(`/api/class-exclusive/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteClassExclusive: (id: number) => call<{ deleted: boolean }>(`/api/class-exclusive/${id}`, { method: 'DELETE' }),
  listClassSyllabus: (classKey: string) =>
    call<ClassSectionAdmin[]>(`/api/class-syllabus?class=${encodeURIComponent(classKey)}`),
  createClassSyllabus: (body: ClassSectionInput) =>
    call<{ row: number; id: number }>('/api/class-syllabus', { method: 'POST', body: JSON.stringify(body) }),
  updateClassSyllabus: (id: number, body: Partial<ClassSectionInput>) =>
    call<{ row: number }>(`/api/class-syllabus/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteClassSyllabus: (id: number) => call<{ deleted: boolean }>(`/api/class-syllabus/${id}`, { method: 'DELETE' }),
  listClassFaq: (classKey: string) =>
    call<ClassSectionAdmin[]>(`/api/class-faq?class=${encodeURIComponent(classKey)}`),
  createClassFaq: (body: ClassSectionInput) =>
    call<{ row: number; id: number }>('/api/class-faq', { method: 'POST', body: JSON.stringify(body) }),
  updateClassFaq: (id: number, body: Partial<ClassSectionInput>) =>
    call<{ row: number }>(`/api/class-faq/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteClassFaq: (id: number) => call<{ deleted: boolean }>(`/api/class-faq/${id}`, { method: 'DELETE' }),

  // ---- Banners (admin) ----
  // Uploaded homepage banner images (base64 data URL, max ~500KB). The
  // active one is shown on the homepage instead of the HTML admission banner.
  listBanners: () => call<BannerAdmin[]>('/api/banners'),
  createBanner: (body: BannerInput) =>
    call<{ row: number; id: number }>('/api/banners', { method: 'POST', body: JSON.stringify(body) }),
  updateBanner: (id: number, body: Partial<BannerInput>) =>
    call<{ row: number }>(`/api/banners/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  activateBanner: (id: number) =>
    call<{ row: number }>(`/api/banners/${id}/activate`, { method: 'POST', body: '{}' }),
  deleteBanner: (id: number) => call<{ deleted: boolean }>(`/api/banners/${id}`, { method: 'DELETE' }),

  // ---- Generated banners / ব্যানার জেনারেটর (admin) ----
  // Ready-design ribbon banners filled in from /banner-generator. The
  // active one shows at the top of the public site (before the uploaded
  // and HTML banners); clicking it opens linkUrl.
  listGeneratedBanners: () => call<GeneratedBannerAdmin[]>('/api/generated-banners'),
  createGeneratedBanner: (body: GeneratedBannerInput) =>
    call<GeneratedBannerAdmin>('/api/generated-banners', { method: 'POST', body: JSON.stringify(body) }),
  updateGeneratedBanner: (id: number, body: GeneratedBannerInput) =>
    call<GeneratedBannerAdmin>(`/api/generated-banners/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  activateGeneratedBanner: (id: number) =>
    call<GeneratedBannerAdmin>(`/api/generated-banners/${id}/activate`, { method: 'POST', body: '{}' }),
  deleteGeneratedBanner: (id: number) =>
    call<{ deleted: boolean }>(`/api/generated-banners/${id}`, { method: 'DELETE' }),

  // ---- Banner text settings (admin) ----
  // The HTML admission banner's text (lines, badge, button labels, phone)
  // is edited from /banner-settings; the homepage reads the same values
  // from the public route above.
  getBannerSettings: () => call<BannerSettings>('/api/admin/banner-settings'),
  updateBannerSettings: (body: BannerSettingsInput) =>
    call<BannerSettings>('/api/admin/banner-settings', { method: 'PUT', body: JSON.stringify(body) }),

  // ---- Messages (admin inbox) ----
  listMessages: () => call<MessageAdmin[]>('/api/messages'),
  updateMessage: (id: number, body: Partial<Pick<MessageAdmin, 'read' | 'replied'>>) =>
    call<MessageAdmin>(`/api/messages/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteMessage: (id: number) => call<{ deleted: boolean }>(`/api/messages/${id}`, { method: 'DELETE' }),

  // ---- Admissions (online ভর্তির আবেদন ফরম) ----
  // Public submit (no login); the admin inbox below is SUPER_ADMIN/ADMIN.
  submitAdmission: (body: AdmissionInput) =>
    call<{ id: number; amount: number }>('/api/public/admissions', { method: 'POST', body: JSON.stringify(body) }),
  listAdmissions: (status?: string) =>
    call<AdmissionAdmin[]>(status ? `/api/admissions?status=${encodeURIComponent(status)}` : '/api/admissions'),
  getAdmission: (id: number) => call<AdmissionDetail>(`/api/admissions/${id}`),
  updateAdmission: (id: number, body: { status: 'approved' | 'rejected'; admissionMonthFee?: number }) =>
    call<AdmissionApproveResult>(`/api/admissions/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAdmission: (id: number) => call<{ deleted: boolean }>(`/api/admissions/${id}`, { method: 'DELETE' }),

  // ---- Student login + dashboard ----
  // Students log in with their Student ID (uniqueId) + the guardian's
  // mobile as password (own session cookie, qap_student_session).
  studentLogin: (body: { uniqueId: string; password: string }) =>
    call<{ student: Student }>('/api/public/student/login', { method: 'POST', body: JSON.stringify(body) }),
  studentLogout: () => call<{ ok: boolean }>('/api/public/student/logout', { method: 'POST', body: '{}' }),
  studentMe: () => call<{ student: Student }>('/api/student/me'),
  studentLedger: () => call<StudentLedgerData>('/api/student/ledger'),
  // admissionAmount (2026-12-13): optional one-time admission fee paid
  // in the same request (partial allowed, ≤ admission due) — alone
  // (no month/months/components) or together with monthly components,
  // one TrxID; `amount` must equal component due + admissionAmount.
  studentPay: (body: { month?: string; months?: string[]; components?: Record<string, FeeComponentKey[]>; admissionAmount?: number; amount: number; method: string; trxId: string }) =>
    call<{ payment: StudentPayment }>('/api/student/payments', { method: 'POST', body: JSON.stringify(body) }),
  studentProfile: (body: { photo?: string; mobile?: string }) =>
    call<{ student: Student; passwordChanged: boolean }>('/api/student/profile', { method: 'POST', body: JSON.stringify(body) }),
  studentChangePassword: (body: { currentPassword: string; newPassword: string }) =>
    call<{ ok: boolean }>('/api/student/change-password', { method: 'POST', body: JSON.stringify(body) }),

  // ---- Study sheets (student) ----
  // Own class's sheets only (server-enforced); metadata, no file bytes.
  studentSheets: () => call<StudySheet[]>('/api/student/sheets'),

  // ---- Attendance (2026-12-09, Phase 1 PR #37) ----
  // Teacher login + marking, admin attendance management, student view.
  // Contract: backend/API.md. The preview frontend proxies to the
  // PRODUCTION backend, which lacks these endpoints until main deploys —
  // the UI must show a plain error until then, not a crash.
  teacherLogin: (body: { email: string; password: string }) =>
    call<{ teacher: TeacherLoginOut }>('/api/public/teacher/login', { method: 'POST', body: JSON.stringify(body) }),
  teacherLogout: () => call<{ ok: boolean }>('/api/public/teacher/logout', { method: 'POST', body: '{}' }),
  teacherMe: () => call<{ teacher: TeacherLoginOut }>('/api/teacher/me'),
  teacherClasses: () => call<{ classes: TeacherClassInfo[] }>('/api/teacher/classes'),
  teacherClassStudents: (className: string, date?: string) =>
    call<{ className: string; date: string; students: TeacherClassStudent[] }>(
      `/api/teacher/class/${encodeURIComponent(className)}/students${date ? `?date=${encodeURIComponent(date)}` : ''}`,
    ),
  teacherMarkAttendance: (body: { className: string; date: string; marks: { studentId: number; status: AttendanceStatus }[] }) =>
    call<{ date: string; className: string; records: AttendanceRecordOut[] }>('/api/teacher/attendance', { method: 'POST', body: JSON.stringify(body) }),
  teacherChangePassword: (body: { currentPassword: string; newPassword: string }) =>
    call<{ ok: boolean }>('/api/teacher/change-password', { method: 'POST', body: JSON.stringify(body) }),

  // ---- Result system (Phase 3, 2026-12-09) — teacher marks entry ----
  // Teacher scope: only their assigned classes, any subject of an exam
  // in an assigned class (no teacher-subject assignment). Contract:
  // backend/API.md "Result system (Phase 1)". Locked exams (disabled /
  // published) are returned too, so the UI can show the lock reason.
  teacherExams: (className?: string) =>
    call<{ exams: ResultExam[] }>(
      className ? `/api/teacher/exams?className=${encodeURIComponent(className)}` : '/api/teacher/exams',
    ),
  teacherExamMarks: (examId: number) =>
    call<ResultExamMarksData>(`/api/teacher/exams/${examId}/marks`),
  teacherSaveExamMarks: (examId: number, body: { marks: { studentId: number; subject: string; marks: number }[] }) =>
    call<ResultExamMarksData>(`/api/teacher/exams/${examId}/marks`, { method: 'POST', body: JSON.stringify(body) }),

  // ---- Attendance (admin) ----
  listAttendanceTeachers: () => call<AttendanceTeacher[]>('/api/attendance/teachers'),
  createAttendanceTeacher: (body: { teacherId?: number; name?: string; mobile?: string; email: string; designation?: string; password: string; classes: string[] }) =>
    call<{ teacher: AttendanceTeacher }>('/api/attendance/teachers', { method: 'POST', body: JSON.stringify(body) }),
  updateAttendanceTeacher: (id: number, body: { name?: string; mobile?: string; email?: string; designation?: string; active?: boolean; classes?: string[]; password?: string }) =>
    call<{ teacher: AttendanceTeacher }>(`/api/attendance/teachers/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  resetAttendanceTeacherPassword: (id: number) =>
    call<{ ok: boolean }>(`/api/attendance/teachers/${id}/reset-password`, { method: 'POST', body: '{}' }),
  getAttendanceSettings: () => call<AttendanceSettings>('/api/attendance/settings'),
  saveAttendanceSettings: (body: AttendanceSettings) =>
    call<AttendanceSettings>('/api/attendance/settings', { method: 'PUT', body: JSON.stringify(body) }),
  getAdmsDevices: () => call<{ serials: string[] }>('/api/attendance/adms-devices'),
  saveAdmsDevices: (serials: string[]) =>
    call<{ serials: string[] }>('/api/attendance/adms-devices', { method: 'PUT', body: JSON.stringify({ serials }) }),
  listRfidCards: () => call<RfidCardOut[]>('/api/attendance/cards'),
  linkRfidCard: (body: { cardUid: string; studentId: number }) =>
    call<RfidCardOut>('/api/attendance/cards', { method: 'POST', body: JSON.stringify(body) }),
  unlinkRfidCard: (id: number) => call<{ deleted: boolean }>(`/api/attendance/cards/${id}`, { method: 'DELETE' }),
  getRfidKey: () => call<{ key: string | null; hasKey: boolean }>('/api/attendance/rfid-key'),
  regenerateRfidKey: () => call<{ key: string }>('/api/attendance/rfid-key/regenerate', { method: 'POST', body: '{}' }),
  attendanceDay: (className: string, date: string) =>
    call<{ date: string; className: string; records: AttendanceRecordOut[] }>(
      `/api/attendance/records?className=${encodeURIComponent(className)}&date=${encodeURIComponent(date)}`,
    ),
  attendanceMonth: (className: string, month: string) =>
    call<{ month: string; className: string; summary: AttendanceMonthSummary[] }>(
      `/api/attendance/records?className=${encodeURIComponent(className)}&month=${encodeURIComponent(month)}`,
    ),
  adminMarkAttendance: (body: { className: string; date: string; marks: { studentId: number; status: AttendanceStatus }[] }) =>
    call<{ date: string; className: string; records: AttendanceRecordOut[] }>('/api/attendance/records', { method: 'POST', body: JSON.stringify(body) }),

  // ---- Attendance (student) ----
  studentAttendance: (month?: string) =>
    call<StudentAttendanceData>(month ? `/api/student/attendance?month=${encodeURIComponent(month)}` : '/api/student/attendance'),

  // ---- Results (student, Phase 4, 2026-12-09, backend PR #40) ----
  // Own published results only (server-enforced, session-derived).
  // FULLY AUTO-DYNAMIC: the list, exam names, subjects and marks all
  // come from GET /api/student/results at open time — any exam the
  // admin creates/publishes appears automatically, no code change.
  // Draft, future-scheduled and disabled exams are hidden by the backend.
  studentResults: () => call<StudentResultsData>('/api/student/results'),
  studentResult: (examId: number) =>
    call<StudentResult>(`/api/student/results/${examId}`),

  // ---- Result system: exams (admin, Phase 1 PR #40) ----
  // Marks only — no GPA / grades / positions. Contract: backend/API.md,
  // "Result system (Phase 1)". Admin may correct marks even after
  // publishing; teachers are locked once published (their UI uses the
  // /api/teacher/exams/* endpoints instead).
  listExams: (filters?: { className?: string; type?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (filters?.className) q.set('className', filters.className);
    if (filters?.type) q.set('type', filters.type);
    if (filters?.status) q.set('status', filters.status);
    const qs = q.toString();
    return call<Exam[]>(qs ? `/api/exams?${qs}` : '/api/exams');
  },
  createExam: (body: ExamInput) =>
    call<Exam>('/api/exams', { method: 'POST', body: JSON.stringify(body) }),
  updateExam: (id: number, body: Partial<ExamInput>) =>
    call<Exam>(`/api/exams/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  toggleExam: (id: number) =>
    call<Exam>(`/api/exams/${id}/toggle`, { method: 'POST', body: '{}' }),
  getExamMarks: (id: number) => call<ExamMarksData>(`/api/exams/${id}/marks`),
  saveExamMarks: (id: number, marks: ExamMarkInput[]) =>
    call<ExamMarksData>(`/api/exams/${id}/marks`, { method: 'POST', body: JSON.stringify({ marks }) }),
  publishExam: (id: number, publishAt?: string | null) =>
    call<Exam>(`/api/exams/${id}/publish`, { method: 'POST', body: JSON.stringify({ publishAt: publishAt ?? null }) }),
  publishExamNow: (id: number) =>
    call<Exam>(`/api/exams/${id}/publish-now`, { method: 'POST', body: '{}' }),
  scheduleExam: (id: number, publishAt: string) =>
    call<Exam>(`/api/exams/${id}/schedule`, { method: 'PATCH', body: JSON.stringify({ publishAt }) }),

  // ---- Study sheets (admin) ----
  listSheets: () => call<StudySheetAdmin[]>('/api/sheets'),
  createSheet: (body: StudySheetInput) =>
    call<{ row: number; id: number }>('/api/sheets', { method: 'POST', body: JSON.stringify(body) }),
  sheetChunk: (uploadId: string, chunkIndex: number, data: string) =>
    call<{ received: number; chunks: number }>('/api/sheets/chunks', {
      method: 'POST',
      body: JSON.stringify({ uploadId, chunkIndex, data }),
    }),
  sheetFinish: (uploadId: string, body: Omit<StudySheetInput, 'file'>) =>
    call<{ row: number; id: number }>('/api/sheets/finish', {
      method: 'POST',
      body: JSON.stringify({ uploadId, ...body }),
    }),
  deleteSheet: (id: number) => call<{ deleted: boolean }>(`/api/sheets/${id}`, { method: 'DELETE' }),

  // ---- Online student payments (admin review) ----
  listStudentPayments: (status?: string) =>
    call<StudentPaymentAdmin[]>(status ? `/api/admin/student-payments?status=${encodeURIComponent(status)}` : '/api/admin/student-payments'),
  approveStudentPayment: (id: number) =>
    call<{ receiptNo: string; receiptNos: string[]; payment: StudentPayment }>(`/api/admin/student-payments/${id}/approve`, { method: 'POST', body: '{}' }),
  rejectStudentPayment: (id: number) =>
    call<{ payment: StudentPayment }>(`/api/admin/student-payments/${id}/reject`, { method: 'POST', body: '{}' }),

  // ---- Monthly fee discounts (admin, Super Admin only) ----
  listFeeDiscounts: (division?: string) =>
    call<MonthlyDiscount[]>(`/api/fee-discounts${division ? `?division=${encodeURIComponent(division)}` : ''}`),
  saveFeeDiscount: (body: { division?: string; month: string; className: string; feeType: string; percent: number }) =>
    call<MonthlyDiscount>('/api/fee-discounts', { method: 'POST', body: JSON.stringify(body) }),
  deleteFeeDiscount: (id: number) =>
    call<{ deleted: boolean }>(`/api/fee-discounts/${id}`, { method: 'DELETE' }),

  // ---- Admission one-time fee heads (2026-12-13) ----
  // Per division+class head list (ভর্তি ফি / সেশন চার্জ / …) edited in
  // /admission-fee-setup; a new student's charge snapshots these heads
  // (amounts editable per student for a discount). The preview proxies
  // to the production backend, which lacks these endpoints until main
  // deploys — every caller degrades gracefully on error (empty state /
  // note, never a crash, never blocking admission).
  getAdmissionFeeHeads: (division: string, className: string) =>
    call<AdmissionFeeHeadsData>(
      `/api/admission-fee-heads?division=${encodeURIComponent(division)}&className=${encodeURIComponent(className)}`,
    ),
  saveAdmissionFeeHeads: (body: {
    division: string;
    className: string;
    heads: { nameBn: string; nameEn: string; amount: number; active?: boolean }[];
  }) => call<AdmissionFeeHeadsData>('/api/admission-fee-heads', { method: 'PUT', body: JSON.stringify(body) }),
  getStudentAdmissionCharge: (id: number) =>
    call<AdmissionChargeData>(`/api/students/${id}/admission-charge`),
  saveStudentAdmissionCharge: (id: number, heads: AdmissionChargeHead[]) =>
    call<AdmissionChargeData>(`/api/students/${id}/admission-charge`, {
      method: 'PUT',
      body: JSON.stringify({ heads }),
    }),

  // ---- Student class chat + push notifications ----
  // Per-class group chat (room = the student's own className). Polling is
  // 3s, client-side, only while the chat view is open and the tab is visible.
  vapidKey: () => call<{ publicKey: string }>('/api/public/vapid-key'),
  chatMessages: (before?: number) =>
    call<ChatMessagesData>(before ? `/api/student/chat/messages?before=${before}` : '/api/student/chat/messages'),
  chatSend: (text: string, replyToId?: number) =>
    call<{ message: ChatMessage }>('/api/student/chat/messages', {
      method: 'POST',
      body: JSON.stringify({ text, replyToId }),
    }),
  // Chat media (mockup #5): send a photo or voice note. mediaUrl is a
  // base64 data URL (client-compressed image / MediaRecorder audio).
  chatSendMedia: (kind: 'IMAGE' | 'AUDIO', mediaUrl: string, caption?: string, audioDuration?: number, replyToId?: number) =>
    call<{ message: ChatMessage }>('/api/student/chat/messages', {
      method: 'POST',
      body: JSON.stringify({ kind, mediaUrl, caption, audioDuration, replyToId }),
    }),
  // Long voice notes (up to 30 min, one bubble): chunked upload — one
  // ~1MB piece at a time (base64, no data: prefix), then finalize into
  // a single message. Chunk upload is idempotent, so the client retries
  // a failed chunk once.
  chatVoiceChunk: (uploadId: string, chunkIndex: number, data: string) =>
    call<{ received: number; chunks: number }>('/api/student/chat/voice-chunks', {
      method: 'POST',
      body: JSON.stringify({ uploadId, chunkIndex, data }),
    }),
  chatVoiceFinish: (uploadId: string, durationSec: number, mimeType: string, replyToId?: number) =>
    call<{ message: ChatMessage }>('/api/student/chat/voice-finish', {
      method: 'POST',
      body: JSON.stringify({ uploadId, durationSec, mimeType, replyToId }),
    }),
  chatRead: (lastReadMessageId: number) =>
    call<{ ok: boolean }>('/api/student/chat/read', { method: 'POST', body: JSON.stringify({ lastReadMessageId }) }),
  chatTyping: (isTyping: boolean) =>
    call<{ ok: boolean }>('/api/student/chat/typing', { method: 'POST', body: JSON.stringify({ isTyping }) }),
  chatUnread: () => call<{ unread: number; classKey: string }>('/api/student/chat/unread'),
  pushSubscribe: (subscription: unknown) =>
    call<{ ok: boolean }>('/api/student/push-subscribe', { method: 'POST', body: JSON.stringify({ subscription }) }),
  pushUnsubscribe: (endpoint: string) =>
    call<{ ok: boolean }>('/api/student/push-unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint }) }),

  // ---- Class chat moderation (admin) ----
  adminChatClasses: () => call<ChatClassSummary[]>('/api/admin/chats'),
  adminChatMessages: (classKey: string, before?: number) =>
    call<ChatMessagesData>(
      before
        ? `/api/admin/chats/${encodeURIComponent(classKey)}/messages?before=${before}`
        : `/api/admin/chats/${encodeURIComponent(classKey)}/messages`,
    ),
  adminDeleteChatMessage: (id: number) =>
    call<{ deleted: boolean }>(`/api/admin/chats/messages/${id}`, { method: 'DELETE' }),
};

// ---------- Types (shapes from backend/API.md) ----------

// Institution settings from the Setting table (admin Settings page).
// New fields are optional so a preview against an older backend still
// type-checks; missing values render as blank/'—', never hardcoded.
export interface SocialLinks {
  facebook: string;
  instagram: string;
  youtube: string;
  tiktok: string;
  twitter: string;
  // Optional (new template social row); empty/missing hides the icon.
  whatsapp?: string;
  telegram?: string;
}
export interface ProrationConfig {
  reducedFromDay: number;
  officeFromDay: number;
  percent: number;
}
// New-class section template (Setting JSON, admin Settings page): the
// default sections a newly added class gets. {instituteName} /
// {address} / {phone} in a text are filled from the site settings when
// the rows are inserted for a new class.
export interface ClassTemplate {
  features: string[];
  featuresSsc: string[];
  accordion: { title: string; description: string }[];
  exclusive: { title: string; description: string }[];
  faq: { question: string; answer: string }[];
  syllabusTopics: string;
  paymentInfo: string;
}

export interface Settings {
  instituteName: string;
  classTemplate?: ClassTemplate;
  instituteNameEn?: string;
  address: string;
  addressEn?: string;
  phone: string;
  email: string;
  session: string;
  slogan?: string;
  goalText?: string;
  // প্রতিষ্ঠান প্রধানের বাণী (new homepage template principal card).
  principalMessage?: string;
  // প্রিন্সিপালের নাম/পদবি/ঠিকানা (admin Settings); blank name/title
  // fall back to the first director, blank address is omitted.
  principalName?: string;
  principalTitle?: string;
  principalAddress?: string;
  // প্রতিষ্ঠান প্রধানের কার্ড ছবি — designed card picture (path or
  // uploaded data URL); '' = CSS founder card fallback.
  principalCardImage?: string;
  // প্রতিষ্ঠানের লোগো — header/footer/login logo + favicon (path or
  // uploaded data URL); '' = initial placeholder on a customer
  // domain, QAP's logo file on QAP's own domain.
  logoImage?: string;
  // হোমপেজের উপরের ছবি — green-gold hero background (uploaded data
  // URL); ''/missing = plain green gradient hero.
  heroImage?: string;
  admissionFormFee?: number;
  bkashNumber?: string;
  nagadNumber?: string;
  social?: SocialLinks;
  mapLat?: string;
  mapLng?: string;
  // Google Maps share link or "lat,lng" pasted in admin Settings;
  // homepage map embed/buttons prefer it over the pin/address.
  mapLink?: string;
  proration?: ProrationConfig;
  admissionFee?: number;
  smsSenderId?: string;
  smsTokenSaved?: boolean;
  smsFeeTemplate?: string;
  smsCheckInTemplate?: string;
  smsCheckOutTemplate?: string;
  smsBirthdayTemplate?: string;
  smsResultTemplate?: string;
  autoFee?: boolean;
  autoAttendance?: boolean;
  autoBirthday?: boolean;
  rangeDays?: number;
  rangeStart?: string;
  sheetUrl?: string;
  dataMode?: string;
}

export interface Student {
  row: number;
  name: string;
  className: string;
  roll: string;
  mobile: string;
  monthlyFee: number;
  admissionDate: string;
  status: string;
  division: string; // গ্রুপ: 'Science' | 'Arts' | 'Commerce' | ''
  program: string;
  course: string;
  // Student-list fields (2026-12-13): শিফট/সেকশন/সেশন; '' = not set.
  // Optional so older API responses (preview → production backend
  // before the migration deploys) still type-check at runtime.
  shift?: string;
  section?: string;
  sessionYear?: string;
  uniqueId: string;
  institution: string;
  dob: string;
  // Admission-form fields (see backend Student model) — the manual
  // add/edit form uses these; older students have ''.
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
  admissionId: number | null;
  admissionMonthFee: number | null; // pro-rated fee owed for the admission month only (null = full monthly fee)
  // Per-student fee overrides (2026-12-08): null override = class
  // default; waived = the student never pays that fee.
  examFeeOverride: number | null;
  examFeeWaived: boolean;
  sheetFeeOverride: number | null;
  sheetFeeWaived: boolean;
  waivedMonths?: string[]; // principal-waived tuition months ["2026-01", …]
}

export interface Teacher {
  row: number;
  name: string;
  nameBn?: string;
  mobile: string;
  monthlySalary: number;
  employeeId: string;
  email: string;
  designation: string;
  department: string;
  joiningDate: string;
  gender: string;
  bloodGroup: string;
  address: string;
  photo: string;
  biometricId: string;
  hasPassword: boolean;
  qualifications: string;
  divisions: string[];
}

// Non-teaching staff (কর্মচারী, 2026-12-13) — Faculty & Staff menu.
export interface Staff {
  row: number;
  name: string;
  nameEn: string;
  designation: string;
  mobile: string;
  joiningDate: string;
  monthlySalary: number;
  employeeId: string;
  biometricId: string;
  address: string;
  photo: string;
  divisions: string[];
  status: string; // 'সক্রিয়' | 'নিষ্ক্রিয়'
}

// ---- Attendance (2026-12-09, Phase 1 PR #37) ----
export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface TeacherLoginOut {
  id: number;
  name: string;
  mobile: string;
  employeeId: string;
  designation: string;
  classes: string[];
}

export interface TeacherClassInfo {
  className: string;
  studentCount: number;
}

export interface TeacherClassStudent {
  id: number;
  name: string;
  roll: string;
  photo: string;
  status: AttendanceStatus | null;
  time: string;
  markedVia: string;
}

export interface AttendanceTeacher {
  id: number;
  name: string;
  mobile: string;
  email: string;
  employeeId: string;
  designation: string;
  active: boolean;
  hasPassword: boolean;
  classes: string[];
}

export interface AttendanceSettings {
  lateAfterMinutes: number;
  startTime: string;
}

export interface RfidCardOut {
  id: number;
  cardUid: string;
  studentId: number;
  studentName: string;
  roll: string;
  className: string;
  active: boolean;
}

export interface AttendanceRecordOut {
  id: number;
  studentId: number;
  studentName: string;
  roll: string;
  className: string;
  date: string;
  status: AttendanceStatus;
  time: string;
  markedBy: number;
  markedByType: string;
  markedVia: string;
}

export interface AttendanceMonthSummary {
  studentId: number;
  name: string;
  roll: string;
  className: string;
  present: number;
  absent: number;
  late: number;
  total: number;
  percent: number;
}

export interface StudentAttendanceData {
  month: string;
  summary: { present: number; absent: number; late: number; total: number; percent: number };
  days: { date: string; status: AttendanceStatus; time: string; markedVia: string }[];
}

// ---- Result system (student view, Phase 4, 2026-12-09) ----
// Marks only — no GPA / grades / positions. One entry per published
// exam of the student's own class; `marks: null` = not yet entered.
// `totalObtained` sums entered marks only, `totalFull` sums every
// subject's fullMarks. Read live from GET /api/student/results.
export interface StudentResultSubject {
  subject: string;
  fullMarks: number;
  marks: number | null;
}

export interface StudentResult {
  id: number;
  type: ResultExamType;
  name: string;
  className: string;
  label: string;
  examDate: string;
  status: string;
  subjects: StudentResultSubject[];
  totalObtained: number;
  totalFull: number;
}

export interface StudentResultsData {
  studentId: number;
  className: string;
  results: StudentResult[];
}

// ---- Result system (Phase 3, 2026-12-09) — exams + marks (no GPA/grades/positions) ----
export type ResultExamType = 'weekly' | 'monthly' | 'model';
export type ResultExamStatus = 'active' | 'disabled';
export type ResultPublishStatus = 'draft' | 'scheduled' | 'published';

export interface ResultExamSubject {
  subject: string;
  fullMarks: number;
}

export interface ResultExam {
  id: number;
  type: ResultExamType;
  name: string;
  className: string;
  label: string;
  examDate: string;
  status: ResultExamStatus;
  publishStatus: ResultPublishStatus;
  publishAt: string | null;
  subjects: ResultExamSubject[];
  createdAt: string;
  updatedAt: string;
}

export interface ResultExamMarksStudent {
  studentId: number;
  name: string;
  roll: string;
  marks: Record<string, number | null>;
}

export interface ResultExamMarksData {
  exam: ResultExam;
  students: ResultExamMarksStudent[];
}

// ---- Result system: exams (2026-12-09, Phase 1 PR #40) ----
// Marks only — no GPA / grades / positions anywhere. publishAt is an ISO
// UTC datetime (or null); the UI formats it in Asia/Dhaka.
export type ExamType = 'weekly' | 'monthly' | 'model';
export type ExamStatus = 'active' | 'disabled';
export type ExamPublishStatus = 'draft' | 'scheduled' | 'published';

export interface ExamSubject {
  subject: string;
  fullMarks: number;
}

export interface Exam {
  id: number;
  type: ExamType;
  name: string;
  className: string;
  label: string;
  examDate: string;
  status: ExamStatus;
  publishStatus: ExamPublishStatus;
  publishAt: string | null;
  subjects: ExamSubject[];
  createdAt: string;
  updatedAt: string;
}

export interface ExamInput {
  type: ExamType;
  className: string;
  name?: string;
  label: string;
  examDate?: string;
  subjects: { name?: string; subject?: string; fullMarks: number }[];
}

export interface ExamMarkStudent {
  studentId: number;
  name: string;
  roll: string;
  marks: Record<string, number | null>;
}

export interface ExamMarksData {
  exam: Exam;
  students: ExamMarkStudent[];
}

export interface ExamMarkInput {
  studentId: number;
  subject: string;
  marks: number;
}

export interface Subject {
  id: number;
  row: number;
  division?: string;
  name: string;
  code: string;
  className: string;
  type: string;
}

export interface Category {
  row: number;
  name: string;
  status: string;
  description: string;
}

export interface RoutineCell {
  className: string;
  dayIndex: number;
  day?: string;
  period: number;
  subject: string;
  teacher: string;
  start: string;
  end: string;
}

export interface PeriodTime {
  period: number;
  start: string;
  end: string;
}

export interface RoutineData {
  savedCells: RoutineCell[];
  periodTimes: PeriodTime[];
  rangeDays: number;
  rangeStart: string;
}

export interface AuthUser {
  id: number;
  name: string;
  username: string;
  role: string;
  active: boolean;
  createdAt?: string;
}

export interface PublicClassInfo {
  className: string;
  labelBn?: string;
  sortOrder?: number;
  monthlyFee: number;
  admissionFee?: number;
}

// One DB class-list row (2026-12-13): division-wise, admin-editable.
export interface ClassInfo {
  id?: number;
  division: string;
  name: string;
  labelBn: string;
  sortOrder: number;
  active?: boolean;
}

export interface PublicTeacherInfo {
  name: string;
  nameBn?: string;
  classes?: string[];
  designation?: string;
  department?: string;
  photo?: string;
  qualifications?: string;
  mobile?: string;
}

// Owner-panel division switches (GET /api/public/divisions): true = the
// division is ON and visible in the admin sidebar + public site.
export interface PublicDivisionSwitches {
  coaching: boolean;
  madrasa: boolean;
  quran: boolean;
  computer: boolean;
  coreDivision: string;
  // Owner-panel feature switches (only explicit false = OFF).
  features?: {
    attendance: boolean;
    result: boolean;
    chat: boolean;
    sheet: boolean;
    onlineAdmission: boolean;
    sms: boolean;
  };
}

export interface PublicInfo {
  instituteName: string;
  instituteNameEn?: string;
  address: string;
  addressEn?: string;
  phone: string;
  email: string;
  session: string;
  slogan?: string;
  goalText?: string;
  // প্রতিষ্ঠান প্রধানের বাণী (new homepage template); '' hides the card.
  principalMessage?: string;
  // প্রিন্সিপালের নাম/পদবি/ঠিকানা (admin Settings); blank name/title
  // fall back to the first director, blank address is omitted.
  principalName?: string;
  principalTitle?: string;
  principalAddress?: string;
  // প্রতিষ্ঠান প্রধানের কার্ড ছবি (designed card picture, path or data
  // URL); ''/missing = CSS founder card fallback.
  principalCardImage?: string;
  // প্রতিষ্ঠানের লোগো (path or data URL); ''/missing = initial
  // placeholder on a customer domain, QAP's logo on QAP's domain.
  logoImage?: string;
  // হোমপেজের উপরের ছবি — green-gold hero background (uploaded data
  // URL); ''/missing = plain green gradient hero.
  heroImage?: string;
  // True only on a customer institution's own domain.
  isCustomerDomain?: boolean;
  // Student ID prefix for this institution ('QAP' on QAP's domain).
  idPrefix?: string;
  admissionFormFee?: number;
  bkashNumber?: string;
  nagadNumber?: string;
  social?: SocialLinks;
  mapLat?: string;
  mapLng?: string;
  // Google Maps share link or "lat,lng" pasted in admin Settings;
  // homepage map embed/buttons prefer it over the pin/address.
  mapLink?: string;
  proration?: ProrationConfig;
  classes: PublicClassInfo[];
  // Core (madrasa) division class list Play–Ten for the new template;
  // optional so a preview against an older backend still works (the
  // template then falls back to `classes`).
  coreClasses?: PublicClassInfo[];
  teachers: PublicTeacherInfo[];
  rangeDays: number;
  rangeStart: string;
}

export interface PublicNotice {
  id: number;
  title: string;
  body: string;
  date: string;
  category: string;
  downloadable: boolean;
}

export interface PublicTestimonial {
  id: number;
  name: string;
  classLabel: string;
  comment: string;
  avatarKind: string;
  gradient: string;
}

export interface TestimonialAdmin {
  row: number;
  id: number;
  name: string;
  classLabel: string;
  comment: string;
  avatarKind: string;
  gradient: string;
  active: boolean;
  sortOrder: number;
}

export interface TestimonialInput {
  name: string;
  classLabel: string;
  comment: string;
  avatarKind: string;
  gradient: string;
  active: boolean;
  sortOrder?: number;
}

// Directors — the homepage Director Panel. The public version is what the
// homepage renders; tapping a card expands it to show the qualifications
// (newline-separated in the admin, one per line) and the mobile with a
// WhatsApp link. The photo is a base64 data URL (uploaded) or a
// /directors/*.jpg path; empty shows the name's first letter.
export interface PublicDirector {
  id: number;
  name: string;
  role: string;
  mobile: string;
  qualifications: string;
  photo: string;
}

export interface DirectorAdmin {
  row: number;
  id: number;
  name: string;
  role: string;
  mobile: string;
  qualifications: string;
  photo: string;
  active: boolean;
  sortOrder: number;
}

export interface DirectorInput {
  name: string;
  role: string;
  mobile: string;
  qualifications: string;
  photo: string;
  active: boolean;
  sortOrder?: number;
}

// Events — the homepage Events marquee (two photo rows scrolling in
// opposite directions, like Ten Minute School's gallery wall). The public
// version is what the homepage renders; the marquee shows the photos only
// (title/date are the admin's labels for managing the list). The image is
// a base64 data URL (uploaded, ≤1MB) or a site image path. With no active
// events the homepage hides the section (the DB is the only source).
export interface PublicEvent {
  id: number;
  title: string;
  eventDate: string;
  description?: string | null;
  image: string;
  images?: string[];
}

export interface EventAdmin {
  row: number;
  id: number;
  title: string;
  eventDate: string;
  description?: string | null;
  image: string;
  images?: string[];
  active: boolean;
  sortOrder: number;
}

export interface EventInput {
  title: string;
  eventDate: string;
  description?: string | null;
  image: string;
  images?: string[];
  active: boolean;
  sortOrder?: number;
}

// Board exam results — homepage section (division selector ->
// exam-type tabs -> year cards, approved mockup 2026-12-21).
// Pass % is computed from grade counts (F = fail).
export interface PublicBoardResult {
  id: number;
  division: string;
  examType: string;
  year: number;
  students: number;
  scholarship: string;
  gradeAPlus: number;
  gradeA: number;
  gradeAMinus: number;
  gradeB: number;
  gradeC: number;
  gradeF: number;
  sortOrder: number;
}

export interface BoardResultAdmin extends PublicBoardResult {
  row: number;
  active: boolean;
}

export interface BoardResultInput {
  division: string;
  examType: string;
  year: number;
  students: number;
  scholarship: string;
  gradeAPlus: number;
  gradeA: number;
  gradeAMinus: number;
  gradeB: number;
  gradeC: number;
  gradeF: number;
  active: boolean;
  sortOrder?: number;
}

// Video gallery — homepage section below the events (approved
// mockup video-gallery-v1.html, 2026-12-21). platform is derived
// server-side from the link; thumbnail '' = YouTube's own cover.
export interface PublicVideo {
  id: number;
  title: string;
  url: string;
  platform: string; // 'youtube' | 'facebook'
  thumbnail: string;
  duration: string;
  sortOrder: number;
  createdAt: string;
}

export interface VideoAdmin extends PublicVideo {
  row: number;
  active: boolean;
  // Facebook's own cover fetched server-side; shown when no
  // custom thumbnail is set (custom always overrides).
  autoThumbnail: string;
}

export interface VideoInput {
  title: string;
  url: string;
  thumbnail: string;
  duration: string;
  active: boolean;
  sortOrder?: number;
}

// Admission steps — the "ভর্তি প্রক্রিয়া" checklist on every public
// division page (Ten Minute School card: white card, green circled
// checkmarks, flowing regular text). The text is one flowing line per
// step ("title — description"). The admin edits it from /admission-steps;
// the public page reads the active ones per division.
export interface PublicAdmissionStep {
  id: number;
  division: string;
  text: string;
  sortOrder: number;
  active: boolean;
}

export interface AdmissionStepAdmin {
  row: number;
  id: number;
  division: string;
  text: string;
  active: boolean;
  sortOrder: number;
}

export interface AdmissionStepInput {
  division: string;
  text: string;
  active: boolean;
  sortOrder?: number;
}

// Division content — per-division public-page content (info, docs,
// courses, features), edited from /division-customize. The public page
// reads it from /api/public/division-content?division= and falls back to
// the hardcoded values in divisions.ts when a division has no rows.
export interface PublicDivisionInfo {
  id: number;
  division: string;
  name: string;
  sub: string;
  tagline: string;
  about: string;
  dates: string;
  schedule: string;
  img: string;
  // Division-page banner photo; '' = use img. Optional so a preview
  // against an older backend still type-checks.
  bannerImg?: string;
}

export interface PublicDivisionDoc {
  id: number;
  division: string;
  text: string;
  sortOrder: number;
  active: boolean;
}

export interface PublicDivisionCourse {
  id: number;
  division: string;
  name: string;
  detail: string;
  fee: string;
  sortOrder: number;
  active: boolean;
}

export interface PublicDivisionFeature {
  id: number;
  division: string;
  title: string;
  text: string;
  sortOrder: number;
  active: boolean;
}

export interface PublicDivisionContent {
  info: PublicDivisionInfo | null;
  // Every division's info row (name/sub/img) — the homepage cards and
  // the "অন্যান্য বিভাগ" cards render from these. Optional so a preview
  // against an older backend still type-checks.
  infos?: PublicDivisionInfo[];
  docs: PublicDivisionDoc[];
  courses: PublicDivisionCourse[];
  features: PublicDivisionFeature[];
  // Active class group cards for the division (batch 10). Optional so
  // a preview against an older backend still type-checks.
  classGroupCards?: PublicClassGroupCard[];
}

export interface DivisionInfoAdmin {
  row: number;
  id: number;
  division: string;
  name: string;
  sub: string;
  tagline: string;
  about: string;
  dates: string;
  schedule: string;
  img: string;
  bannerImg?: string;
}

export interface DivisionInfoInput {
  division: string;
  name: string;
  sub: string;
  tagline: string;
  about: string;
  dates: string;
  schedule: string;
  img: string;
  bannerImg: string;
}

export interface DivisionDocAdmin {
  row: number;
  id: number;
  division: string;
  text: string;
  active: boolean;
  sortOrder: number;
}

export interface DivisionDocInput {
  division: string;
  text: string;
  active: boolean;
  sortOrder?: number;
}

export interface DivisionCourseAdmin {
  row: number;
  id: number;
  division: string;
  name: string;
  detail: string;
  fee: string;
  active: boolean;
  sortOrder: number;
}

export interface DivisionCourseInput {
  division: string;
  name: string;
  detail: string;
  fee: string;
  active: boolean;
  sortOrder?: number;
}

export interface DivisionFeatureAdmin {
  row: number;
  id: number;
  division: string;
  title: string;
  text: string;
  active: boolean;
  sortOrder: number;
}

export interface DivisionFeatureInput {
  division: string;
  title: string;
  text: string;
  active: boolean;
  sortOrder?: number;
}

// ---- Class group cards (batch 10) ----
// One admin-defined level/batch card on a division page. `name` is
// the card title (title/sub/detail are backend aliases of
// name/subtitle/description); classKeys are ClassDetail keys in card
// order. Empty color/gradient/icon/image/fee = template default/none.
//
// Demo/fee (2026-12-22): cards that existed before the flag are
// demo (isDemo=true); a card created in admin is main, and ANY
// edit (PUT) of a demo card converts that same card to main
// server-side. feeMode: 'auto' = fee derived from the classes,
// 'hidden' = no fee line, 'custom' = show feeText. fee and
// feeText are the same stored text (feeText is the current name).
export type ClassGroupCardFeeMode = 'auto' | 'hidden' | 'custom';

export interface PublicClassGroupCard {
  row?: number;
  id: number;
  division: string;
  name: string;
  title: string;
  subtitle: string;
  sub: string;
  description: string;
  detail: string;
  classKeys: string[];
  image: string;
  color: string;
  gradient: string;
  icon: string;
  fee: string;
  feeText: string;
  isDemo: boolean;
  feeMode: ClassGroupCardFeeMode;
  active: boolean;
  sortOrder: number;
}

export interface ClassGroupCardAdmin extends PublicClassGroupCard {
  row: number;
}

export interface ClassGroupCardInput {
  division: string;
  name: string;
  subtitle?: string;
  description?: string;
  classKeys?: string[];
  image?: string;
  color?: string;
  gradient?: string;
  icon?: string;
  fee?: string;
  feeText?: string;
  feeMode?: ClassGroupCardFeeMode;
  // Create: only explicit true makes a demo card (default main).
  // Update of a demo card always converts it to main server-side.
  isDemo?: boolean;
  active?: boolean;
  sortOrder?: number;
}

// One subject photo on a class page (ClassDetail.subjectImages,
// stored as JSON text; image is a data URL or URL).
export interface SubjectImage {
  subject: string;
  image: string;
}

// A teacher shown on a public class page: the class teacher /
// admin-picked teachers, or TeacherClass assignments as fallback.
export interface PublicClassTeacher {
  id: number;
  name: string;
  nameBn: string;
  designation: string;
  department: string;
  photo: string;
  qualifications: string;
  mobile: string;
  divisions: string[];
  classes: string[];
  isClassTeacher: boolean;
}

// ---- Class details (public /class/[key] + admin /class-customize) ----
export interface PublicClassFeature {
  id: number;
  classKey: string;
  text: string;
  sortOrder: number;
  active: boolean;
}

export interface PublicClassDetail {
  id: number;
  key: string;
  name: string;
  subjects: string;
  description: string;
  bannerDescription?: string;
  fee: number;
  group: string;
  paymentInfo: string;
  // New-template class-page sections: newline-separated items, '' hides.
  teachingSystem?: string;
  classroomItems?: string;
  islamicIntegration?: string;
  // Batch-10 extras (optional for older-backend previews): division
  // key ('' = not set), class video link, picked teacher ids, subject
  // photos, and the resolved public teachers (class teacher first).
  division?: string;
  videoUrl?: string;
  classTeacherId?: number | null;
  teacherIds?: number[];
  subjectImages?: SubjectImage[];
  classTeacher?: PublicClassTeacher | null;
  teachers?: PublicClassTeacher[];
  active: boolean;
  features: PublicClassFeature[];
  accordion: PublicClassAccordion[];
  exclusive: PublicClassExclusive[];
  syllabus: PublicClassSyllabus[];
  faq: PublicClassFaq[];
}

export interface PublicClassAccordion {
  id: number;
  classKey: string;
  title: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

export interface PublicClassExclusive {
  id: number;
  classKey: string;
  title: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

export interface PublicClassSyllabus {
  id: number;
  classKey: string;
  subject: string;
  topics: string;
  sortOrder: number;
  active: boolean;
}

export interface PublicClassFaq {
  id: number;
  classKey: string;
  question: string;
  answer: string;
  sortOrder: number;
  active: boolean;
}

export interface ClassDetailAdmin {
  row: number;
  id: number;
  key: string;
  name: string;
  subjects: string;
  description: string;
  bannerDescription?: string;
  fee: number;
  group: string;
  paymentInfo: string;
  teachingSystem?: string;
  classroomItems?: string;
  islamicIntegration?: string;
  division?: string;
  videoUrl?: string;
  classTeacherId?: number | null;
  teacherIds?: number[];
  subjectImages?: SubjectImage[];
  active: boolean;
  sortOrder: number;
}

export interface ClassDetailInput {
  key: string;
  name: string;
  subjects: string;
  description: string;
  bannerDescription?: string;
  fee: number;
  group: string;
  paymentInfo: string;
  teachingSystem?: string;
  classroomItems?: string;
  islamicIntegration?: string;
  // Batch-10 extras; omitted = keep stored value on save.
  division?: string;
  videoUrl?: string;
  classTeacherId?: number | null;
  teacherIds?: number[];
  subjectImages?: SubjectImage[];
  active: boolean;
  sortOrder?: number;
}

export interface ClassFeatureAdmin {
  row: number;
  id: number;
  classKey: string;
  text: string;
  active: boolean;
  sortOrder: number;
}

export interface ClassFeatureInput {
  classKey: string;
  text: string;
  active: boolean;
  sortOrder?: number;
}

// One admin row of any of the four two-field section lists (accordion /
// exclusive / syllabus / faq). f1/f2 are the two text fields: title+
// description, subject+topics, or question+answer, depending on the list.
export interface ClassSectionAdmin {
  row: number;
  id: number;
  classKey: string;
  f1: string;
  f2: string;
  active: boolean;
  sortOrder: number;
}

export interface ClassSectionInput {
  classKey: string;
  f1: string;
  f2: string;
  active: boolean;
  sortOrder?: number;
}

export interface PublicBanner {
  id: number;
  imageUrl: string;
  linkUrl: string;
  title: string;
}

export interface BannerAdmin {
  row: number;
  id: number;
  imageUrl: string;
  linkUrl: string;
  title: string;
  active: boolean;
  sortOrder: number;
}

export interface BannerInput {
  imageUrl: string;
  linkUrl: string;
  title: string;
  active: boolean;
  sortOrder?: number;
}

// Generated banner (ব্যানার জেনারেটর) — one DB row per saved banner.
export interface GeneratedBannerItem {
  icon: string;
  text: string;
}

export interface GeneratedBannerData {
  template: string; // b1..b6
  eyebrow: string;
  titleMain: string;
  titleAccent: string;
  titleSuffix: string;
  items: GeneratedBannerItem[];
  logoIcon: string;
  icon: string;
  note: string;
  buttonText: string;
  linkUrl: string;
  texture: string; // none|mesh|aurora|wave|sunset|dots|stripes|rings|geometric|glass|orb|band|islamic
  eyebrowColor: string; // "" = template colour, else #rrggbb
  titleColor: string;
  accentColor: string;
  itemsColor: string;
}

export interface GeneratedBannerAdmin extends GeneratedBannerData {
  row: number;
  id: number;
  active: boolean;
  endsAt: string | null;
}

export interface GeneratedBannerInput extends GeneratedBannerData {
  active: boolean;
  endsAt: string | null;
}

// HTML admission banner text settings — the single row (id=1) edited from
// /banner-settings and read by the homepage from /api/public/banner-settings.
// stripBadge/stripText (2026-12-22) are the green-gold red admission
// strip's badge + line; the backend always returns them ('' = auto:
// badge 'ভর্তি চলছে!', line = class range + session). Optional here
// so existing form/default literals stay valid until they add them.
export interface BannerSettings {
  id: number;
  isActive: boolean;
  line1: string;
  badge: string;
  line3: string;
  greenLabel: string;
  greenText: string;
  redLabel: string;
  phone: string;
  showPhoto: boolean;
  stripBadge?: string;
  stripText?: string;
}

export interface BannerSettingsInput {
  isActive?: boolean;
  line1?: string;
  badge?: string;
  line3?: string;
  greenLabel?: string;
  greenText?: string;
  redLabel?: string;
  phone?: string;
  showPhoto?: boolean;
  stripBadge?: string;
  stripText?: string;
}

export interface NoticeAdmin {
  row: number;
  id: number;
  title: string;
  body: string;
  date: string;
  active: boolean;
  category: string;
  downloadable: boolean;
}

// Study sheet (2026-12-08): a class study sheet (PDF). The list carries
// metadata only — the PDF streams from /api/student/sheets/:id/file.
export interface StudySheet {
  id: number;
  className: string;
  subject: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sortOrder: number;
  date: string;
  createdAt: string;
}

export type StudySheetAdmin = StudySheet;

export interface StudySheetInput {
  className: string;
  subject: string;
  title: string;
  fileName: string;
  file: string; // data:application/pdf;base64,... (direct upload, max 3MB; over 3MB uses chunked upload, max 30MB)
  sortOrder: number;
  date: string;
}

export interface NoticeInput {
  title: string;
  body: string;
  date: string;
  active: boolean;
  category: string;
  downloadable: boolean;
}

export interface MessageAdmin {
  id: number;
  name: string;
  phone: string;
  message: string;
  read: boolean;
  replied: boolean;
  createdAt: string;
}

export interface MessageInput {
  name: string;
  phone: string;
  message: string;
}

// ---- Admissions (online ভর্তির আবেদন ফরম) ----
// The public form submits AdmissionInput; the admin inbox lists
// AdmissionAdmin (no photo — the list stays light) and opens one
// AdmissionDetail (with photo). Approving returns the created student.
export interface AdmissionInput {
  classKey: string;
  stream: string;
  institution: string;
  section: string;
  studentNameBn: string;
  studentNameEn: string;
  fatherNameBn: string;
  fatherNameEn: string;
  motherNameBn: string;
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
  dob: string;
  prevInstitution: string;
  prevClass: string;
  nationality: string;
  religion: string;
  gender: string; // 'ছেলে' | 'মেয়ে'
  bloodGroup: string; // A+ | A- | B+ | B- | AB+ | AB- | O+ | O- | ''
  currentInstitution: string; // বর্তমান প্রতিষ্ঠানের নাম
  behavior: Record<string, string>; // the 5 behavior answers
  birthCertDoc: string; // base64 data URL (image or PDF)
  passportPhotoDoc: string; // base64 data URL (image)
  fatherOccupation: string;
  motherOccupation: string;
  fatherWhatsapp: string;
  mobile1: string;
  mobile1Relation: string;
  mobile2: string;
  mobile2Relation: string;
  mobile3: string;
  mobile3Relation: string;
  photo: string;
  paymentMethod: string;
  trxId: string;
  declaration: boolean;
}

export interface AdmissionAdmin {
  id: number;
  classKey: string;
  division: string;
  stream: string;
  institution: string;
  section: string;
  studentNameBn: string;
  studentNameEn: string;
  fatherNameBn: string;
  fatherNameEn: string;
  motherNameBn: string;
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
  dob: string;
  prevInstitution: string;
  prevClass: string;
  nationality: string;
  religion: string;
  gender: string;
  bloodGroup: string;
  currentInstitution: string;
  behavior: string; // JSON map of the 5 behavior answers ('' for old rows)
  fatherOccupation: string;
  motherOccupation: string;
  fatherWhatsapp: string;
  mobile1: string;
  mobile1Relation: string;
  mobile2: string;
  mobile2Relation: string;
  mobile3: string;
  mobile3Relation: string;
  paymentMethod: string;
  trxId: string;
  formFee: number;
  monthlyFee: number;
  proration: string; // 'full' | 'reduced' | 'office'
  amount: number;
  status: string;
  studentId: number | null;
  receiptNo: string;
  createdAt: string;
}

export interface AdmissionDetail extends AdmissionAdmin {
  photo: string;
  birthCertDoc: string;
  passportPhotoDoc: string;
}

export interface AdmissionApproveResult {
  admission: AdmissionDetail;
  student: { row: number; uniqueId: string; name: string };
  receiptNo: string;
  amount: number;
}

export interface Bootstrap {
  pinLockOn: boolean;
  mode: string;
  settings: Settings;
  isCustomerDomain?: boolean;
  idPrefix?: string;
  classes: string[];
  classesByDivision?: Record<string, ClassInfo[]>;
  feeSetup: Record<string, number>;
  feeSetupByDivision?: Record<string, Record<string, number>>;
  feeCategories: Category[];
  expenseCategories: Category[];
  subjects: Subject[];
  teachers: Teacher[];
  students: Student[];
  routine: RoutineData;
  sms: { senderId: string; tokenSaved: boolean; autoFee: boolean; autoAttendance: boolean; autoBirthday: boolean };
}

export interface PaymentRow {
  row: number;
  receiptNo: string;
  date: string;
  studentName: string;
  roll: string;
  className: string;
  month: string;
  amount: number;
  method: string;
  note: string;
  head: string;
  status: string;
  void: boolean;
}

export interface PendingFee {
  row: number;
  name: string;
  className: string;
  roll: string;
  mobile: string;
  monthlyFee: number;
  due: number;
  paidThrough: string;
}

export interface DashboardData {
  division?: string | null;
  activeStudents: number;
  totalStudents: number;
  totalTeachers: number;
  expected: number;
  collected: number;
  dueCount: number;
  paidCount: number;
  totalDueAmount: number;
  totalExpenses: number;
  teacherSalaryForMonth: number;
  net: number;
  recentPayments: PaymentRow[];
  feeByMonth: { month: string; labelBn: string; collected: number; pending: number }[];
  classPerformance: { className: string; students: number; collected: number }[];
  pendingFees: PendingFee[];
}

export interface LedgerMonth {
  month: string;
  labelBn: string;
  labelEn: string;
  paid: number;
  due: number;
  status: 'not-admitted' | 'upcoming' | 'paid' | 'partly' | 'due' | 'waived';
  hasCollect: boolean;
  waived?: boolean;
  // Three-component breakdown (2026-12-08 exam+sheet fee feature):
  // expected amounts after discounts, and what was paid per component.
  // Older backends omit these — the UI falls back to tuition-only.
  tuition?: number;
  exam?: number;
  sheet?: number;
  paidTuition?: number;
  paidExam?: number;
  paidSheet?: number;
  discountPct?: { tuition: number; exam: number; sheet: number };
  isCoaching?: boolean;
  // Receipts that paid this month, per component — a month split across
  // two payments lists two receipts here (paid list groups BY receipt).
  receipts?: { receiptNo: string; date: string; tuition: number; exam: number; sheet: number }[];
}

export interface LedgerData {
  admissionMonth: string;
  billableStart?: string; // session January (madrasa/core) / admission month (coaching)
  waivedMonths?: string[];
  monthlyFee: number;
  paidThrough: string;
  totalDue: number;
  months: LedgerMonth[];
  isCoaching?: boolean;
  examFee?: number;
  sheetFee?: number;
  // Admission one-time fee summary (2026-12-13); absent/null on older
  // backends or when the student has no admission charge.
  admission?: AdmissionSummary | null;
}

export interface StudentDetailData {
  student: Student;
  payments: PaymentRow[];
  ledger: LedgerData;
  totalPaid: number;
  totalDue: number;
  admission?: AdmissionSummary | null;
}

// ---- Admission one-time fee heads (2026-12-13) ----
// Setup head (per division+class, admin-editable). `active: false`
// heads stay stored but are not offered on the admission form.
export interface AdmissionFeeHead {
  id?: number;
  nameBn: string;
  nameEn: string;
  amount: number;
  sortOrder?: number;
  active?: boolean;
}

export interface AdmissionFeeHeadsData {
  division: string;
  className: string;
  heads: AdmissionFeeHead[];
  total: number;
}

// One head of a student's admission-charge snapshot.
export interface AdmissionChargeHead {
  nameBn: string;
  nameEn: string;
  amount: number;
}

export interface AdmissionCharge {
  id: number;
  division: string;
  className: string;
  heads: AdmissionChargeHead[];
  total: number;
}

export interface AdmissionChargeData {
  charge: AdmissionCharge | null;
  paid: number;
  due: number;
}

// Ledger-embedded summary (admin profile, collect, student panel).
export interface AdmissionSummary {
  total: number;
  paid: number;
  due: number;
  heads: AdmissionChargeHead[];
}

// ---- Student login + dashboard (2026-12-07) ----
// An online fee payment submitted by a student: PENDING until the admin
// approves it from /student-payments (which creates the real Payment row).
// `months` is the full covered-month list (one request = one TrxID = one
// combined receipt); `components` is the month → component-key map, or
// null = all due components of the covered months (legacy/full payment).
export type FeeComponentKey = 'tuition' | 'exam' | 'sheet';
export interface StudentPayment {
  id: number;
  studentId: number;
  month: string;
  months?: string[];
  components?: Record<string, FeeComponentKey[]> | null;
  // One-time admission fee included in this request (2026-12-13);
  // absent/0 on older backends and monthly-only payments.
  admissionAmount?: number;
  amount: number;
  method: string;
  trxId: string;
  status: string; // PENDING | APPROVED | REJECTED
  note: string;
  createdAt: string;
}

export interface StudentPaymentAdmin extends StudentPayment {
  studentName: string;
  roll: string;
  className: string;
  uniqueId: string;
  mobile: string;
  // Per-month breakdown (current remaining due + which components this
  // request covers): `selected` null = all due components.
  monthBreakdown?: {
    month: string;
    due: number;
    status: string;
    tuitionDue: number;
    examDue: number;
    sheetDue: number;
    selected: FeeComponentKey[] | null;
  }[];
}

export interface StudentLedgerData {
  student: Student;
  ledger: LedgerData;
  payments: PaymentRow[];
  pendingPayments: StudentPayment[];
  admission?: AdmissionSummary | null;
}

// ---- Student class chat (2026-12-07) ----
// Per-class group chat: one room per class (classKey = Student.className,
// e.g. 'Nine'). A student only sees their own class's room. Push
// notifications are VAPID Web Push (free, no Firebase, no SMS).
export interface ChatMessage {
  id: number;
  classKey: string;
  senderId: number;
  senderName: string;
  senderUniqueId: string;
  mine: boolean;
  text: string;
  createdAt: string;
  // Chat media (mockup #5): 'TEXT' | 'IMAGE' | 'AUDIO'. mediaUrl is a
  // base64 data URL for photo/voice messages; caption is an optional
  // photo caption; audioDuration is the voice length in seconds.
  kind: 'TEXT' | 'IMAGE' | 'AUDIO';
  mediaUrl?: string;
  caption?: string;
  audioDuration?: number;
  // Read receipt (WhatsApp-style redesign): how many classmates have
  // read up to this message. Own messages show blue ticks once readBy >= 1.
  readBy?: number;
  // Swipe-to-reply (2026-12-09): the quoted message, or null for a
  // plain message / a quote that was deleted.
  replyTo?: {
    id: number;
    senderId: number;
    senderName: string;
    kind: 'TEXT' | 'IMAGE' | 'AUDIO';
    preview: string;
  } | null;
  // Client-side only: an optimistic message still being sent shows a
  // single gray tick until the server confirms it.
  status?: 'sending';
}

export interface ChatMessagesData {
  classKey: string;
  messages: ChatMessage[];
  hasMore: boolean;
  // WhatsApp-style redesign (student endpoint only; the admin endpoint
  // leaves these out): class size, classmates online right now, and who
  // is currently typing.
  memberCount?: number;
  onlineCount?: number;
  typingNames?: string[];
}

// Admin moderation list: one row per class that has students.
export interface ChatClassSummary {
  classKey: string;
  labelBn?: string;
  messageCount: number;
  latestText: string;
  latestSenderName: string;
  latestCreatedAt: string;
}

export interface ReceiptLine {
  month: string;
  monthEn: string;
  monthBn: string;
  head: string;
  description: string;
  amount: number;
}

export interface ReceiptData {
  receiptNo: string;
  date: string;
  instituteNameBn: string;
  instituteDeptBn: string;
  addressBn: string;
  phone: string;
  sessionBn: string;
  instituteNameEn: string;
  addressEn: string;
  email: string;
  sessionEn: string;
  studentNameEn: string;
  studentNameBn: string;
  uniqueId: string;
  roll: string;
  className: string;
  classNameBn: string;
  division: string;
  institution: string;
  program: string;
  guardianMobile: string;
  paidThroughMonth: string;
  paidThroughMonthBn: string;
  lines: ReceiptLine[];
  total: number;
  totalInWords: string;
  method: string;
  methodBn: string;
  note: string;
  totalDueAfter: number;
  /** Set server-side from the session on GET /api/receipt/:no: 'admin' sees
      both copies, 'student' sees ONLY the Student Copy. Absent (e.g. the
      receipt returned by admin payment approval) means admin — both copies. */
  viewer?: 'admin' | 'student';
  // Admission one-time fee snapshot (2026-12-13), present when the
  // receipt has an admission line. All optional/defensive: older
  // backends omit them and the receipt falls back to the single line.
  admission?: AdmissionSummary | null;
  admissionHeads?: AdmissionChargeHead[];
  admissionTotal?: number;
  admissionPaid?: number;
  admissionDue?: number;
}

export interface PaymentResult {
  receiptNo: string;
  date: string;
  lines: unknown[];
  total: number;
  paidThrough: string;
  totalDueAfter: number;
  receipt: ReceiptData;
  smsStatus: { sent: boolean; reason: string };
}

export interface Expense {
  row: number;
  date: string;
  description: string;
  head: string;
  amount: number;
  note: string;
  vendor: string;
  method: string;
  voucherNo: string;
  refNo: string;
  photoUrl: string;
  dataUrl: string;
}

export interface SalaryRecord {
  row: number;
  date: string;
  teacherName: string;
  mobile: string;
  month: string;
  amount: number;
  method: string;
  note: string;
  teacherRow: number | null;
}

// Staff salary payment (2026-12-13); teachers use SalaryRecord above.
export interface SalaryPaymentRecord {
  row: number;
  personType: string;
  staffRow: number | null;
  personName: string;
  month: string;
  amount: number;
  paidAt: string;
  method: string;
  note: string;
}

export interface StaffAttendanceRecord {
  row: number;
  staffRow: number;
  date: string;
  status: string; // 'present' | 'absent' | 'late'
}

export interface FeeSetupRow {
  row: number;
  division?: string;
  className: string;
  monthlyFee: number;
  admissionFee: number;
  otherFee: number;
  note: string;
  // Monthly exam + sheet fees (2026-12-08, coaching only; ৳0 = unset).
  examFee?: number;
  sheetFee?: number;
}

// Monthly special discount (2026-12-08): one month + one class
// ('ALL' = every class) + one fee type + a percent. That month only.
export interface MonthlyDiscount {
  id: number;
  division?: string;
  month: string;
  className: string;
  feeType: 'tuition' | 'exam' | 'sheet' | 'all';
  percent: number;
  active: boolean;
}

export interface ReportData {
  month: string;
  dayBook: { date: string; type: string; description: string; amount: number }[];
  classReport: { className: string; students: number; expected: number; collected: number; due: number }[];
  defaulters: PendingFee[];
}
