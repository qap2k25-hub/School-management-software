// Result-system e2e test against the SCRATCH backend (port 4001).
// Run: node scripts/scratch-result-test.mjs  (backend must be up with
// the scratch DATABASE_URL). Exits non-zero on the first failure and
// prints a PASS/FAIL line per check plus a summary count.
const BASE = 'http://localhost:4001';

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, extra = '') {
  if (cond) { pass += 1; console.log('PASS  ' + name); }
  else { fail += 1; failures.push(name); console.log('FAIL  ' + name + (extra ? '  :: ' + extra : '')); }
}

const jars = { admin: '', teacher: '', s1: '', s3: '' };
async function call(method, path, body, jarName) {
  const headers = { 'Content-Type': 'application/json' };
  if (jarName && jars[jarName]) headers.Cookie = jars[jarName];
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie && jarName) {
    jars[jarName] = setCookie.split(';')[0];
  }
  let json = null;
  try { json = await res.json(); } catch { /* non-json */ }
  return { status: res.status, json };
}

async function main() {
  const health = await call('GET', '/api/health');
  check('backend boots (/api/health 200)', health.status === 200 && health.json?.ok === true, JSON.stringify(health));

  // ---- logins ----
  const adminLogin = await call('POST', '/api/auth/login', { username: 'scratchadmin', password: 'scratch-admin-123' }, 'admin');
  check('admin login', adminLogin.status === 200 && adminLogin.json?.ok === true, JSON.stringify(adminLogin.json));
  const teacherLogin = await call('POST', '/api/public/teacher/login', { mobile: '01700000001', password: 'teacher-123' }, 'teacher');
  check('teacher login', teacherLogin.status === 200 && teacherLogin.json?.ok === true, JSON.stringify(teacherLogin.json));
  const s1Login = await call('POST', '/api/public/student/login', { uniqueId: 'QAP-DEMO-001', password: '01700000011' }, 's1');
  check('student One (Nine) login', s1Login.status === 200 && s1Login.json?.ok === true, JSON.stringify(s1Login.json));
  const s3Login = await call('POST', '/api/public/student/login', { uniqueId: 'QAP-DEMO-003', password: '01700000013' }, 's3');
  check('student Three (Ten) login', s3Login.status === 200 && s3Login.json?.ok === true, JSON.stringify(s3Login.json));

  // Student ids from the seed output are deterministic on a fresh DB:
  // students are created s1, s2, s3 in order. Resolve them via the
  // admin students list instead of assuming ids.
  const students = await call('GET', '/api/students', undefined, 'admin');
  const byUid = {};
  (students.json?.data || []).forEach((st) => { byUid[st.uniqueId] = st.row; });
  const S1 = byUid['QAP-DEMO-001']; const S2 = byUid['QAP-DEMO-002']; const S3 = byUid['QAP-DEMO-003'];
  check('demo students found via admin list', !!(S1 && S2 && S3), JSON.stringify(byUid));

  // ---- create exams (admin) ----
  const weekly = await call('POST', '/api/exams', {
    type: 'weekly', className: 'Nine', label: '2026-12 সপ্তাহ ১', examDate: '2026-12-09',
    subjects: [{ name: 'বাংলা', fullMarks: 100 }, { name: 'গণিত', fullMarks: 100 }],
  }, 'admin');
  check('create weekly exam', weekly.status === 200 && weekly.json?.ok === true, JSON.stringify(weekly.json));
  const W = weekly.json?.data?.id;
  check('weekly defaults: name/type/status/draft', weekly.json?.data?.name === 'সাপ্তাহিক পরীক্ষা' && weekly.json?.data?.publishStatus === 'draft' && weekly.json?.data?.publishAt === null && weekly.json?.data?.status === 'active', JSON.stringify(weekly.json?.data));

  const monthly = await call('POST', '/api/exams', {
    type: 'monthly', className: 'Nine', label: '2026-12', examDate: '2026-12-20',
    subjects: [{ name: 'বাংলা', fullMarks: 100 }, { name: 'গণিত', fullMarks: 100 }],
  }, 'admin');
  const M = monthly.json?.data?.id;
  check('create monthly exam', monthly.status === 200 && M, JSON.stringify(monthly.json));

  const badType = await call('POST', '/api/exams', { type: 'yearly', className: 'Nine', label: 'x', subjects: [{ name: 'বাংলা', fullMarks: 100 }] }, 'admin');
  check('reject bad exam type', badType.status === 400, JSON.stringify(badType.json));
  const badFm = await call('POST', '/api/exams', { type: 'weekly', className: 'Nine', label: 'x', subjects: [{ name: 'বাংলা', fullMarks: 0 }] }, 'admin');
  check('reject fullMarks 0', badFm.status === 400, JSON.stringify(badFm.json));
  const noSubj = await call('POST', '/api/exams', { type: 'weekly', className: 'Nine', label: 'x', subjects: [] }, 'admin');
  check('reject no subjects', noSubj.status === 400, JSON.stringify(noSubj.json));

  const list = await call('GET', '/api/exams?className=Nine', undefined, 'admin');
  check('admin list shows 2 Nine exams with publish fields', list.status === 200 && (list.json?.data || []).length === 2 && list.json.data.every((e) => 'publishStatus' in e && 'publishAt' in e), JSON.stringify(list.json?.data?.map((e) => e.id)));

  // ---- draft exams hidden from students ----
  const res0 = await call('GET', '/api/student/results', undefined, 's1');
  check('DRAFT exams hidden from student results', res0.status === 200 && (res0.json?.data?.results || []).length === 0, JSON.stringify(res0.json?.data));

  // ---- teacher enters marks (weekly) ----
  const tExams = await call('GET', '/api/teacher/exams?className=Nine', undefined, 'teacher');
  check('teacher sees 2 exams incl. draft + status', tExams.status === 200 && (tExams.json?.data?.exams || []).length === 2, JSON.stringify(tExams.json?.data));
  const tMarks = await call('POST', `/api/teacher/exams/${W}/marks`, {
    marks: [
      { studentId: S1, subject: 'বাংলা', marks: 80 },
      { studentId: S1, subject: 'গণিত', marks: 90 },
      { studentId: S2, subject: 'বাংলা', marks: 0 },
      { studentId: S2, subject: 'গণিত', marks: 70 },
    ],
  }, 'teacher');
  check('teacher enters marks (incl. 0 for absent)', tMarks.status === 200 && tMarks.json?.ok === true, JSON.stringify(tMarks.json));

  // marks > fullMarks rejected; wrong-class student rejected; unknown subject rejected
  const over = await call('POST', `/api/teacher/exams/${W}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 101 }] }, 'teacher');
  check('reject marks > fullMarks', over.status === 400, JSON.stringify(over.json));
  const wrongClass = await call('POST', `/api/teacher/exams/${W}/marks`, { marks: [{ studentId: S3, subject: 'বাংলা', marks: 50 }] }, 'teacher');
  check('reject wrong-class student', wrongClass.status === 400, JSON.stringify(wrongClass.json));
  const badSubj = await call('POST', `/api/teacher/exams/${W}/marks`, { marks: [{ studentId: S1, subject: 'ইংরেজি', marks: 50 }] }, 'teacher');
  check('reject subject not in exam', badSubj.status === 400, JSON.stringify(badSubj.json));
  const neg = await call('POST', `/api/teacher/exams/${W}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: -1 }] }, 'teacher');
  check('reject negative marks', neg.status === 400, JSON.stringify(neg.json));

  // re-entry CORRECTS (update, never duplicate)
  const correct = await call('POST', `/api/teacher/exams/${W}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 85 }] }, 'teacher');
  const view1 = await call('GET', `/api/exams/${W}/marks`, undefined, 'admin');
  const s1row = (view1.json?.data?.students || []).find((x) => x.studentId === S1);
  check('re-entry corrects mark (85, no duplicate)', correct.status === 200 && s1row?.marks?.['বাংলা'] === 85 && s1row?.marks?.['গণিত'] === 90, JSON.stringify(s1row));

  // student still sees nothing (draft)
  const res1 = await call('GET', '/api/student/results', undefined, 's1');
  check('marks entered but DRAFT still hidden from student', res1.status === 200 && (res1.json?.data?.results || []).length === 0, JSON.stringify(res1.json?.data));
  const resDetailDraft = await call('GET', `/api/student/results/${W}`, undefined, 's1');
  check('draft exam detail 404 for student', resDetailDraft.status === 404, JSON.stringify(resDetailDraft.json));

  // ---- incomplete publish blocked (monthly: only S1 marked) ----
  await call('POST', `/api/teacher/exams/${M}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 75 }, { studentId: S1, subject: 'গণিত', marks: 65 }] }, 'teacher');
  const pubIncomplete = await call('POST', `/api/exams/${M}/publish-now`, {}, 'admin');
  check('incomplete marks block publish (400, Bengali, counts)', pubIncomplete.status === 400 && /বাকি আছে/.test(pubIncomplete.json?.error || '') && /1 জন/.test(pubIncomplete.json?.error || ''), JSON.stringify(pubIncomplete.json));

  // complete monthly, then schedule it in the FUTURE (Dhaka local string)
  await call('POST', `/api/teacher/exams/${M}/marks`, { marks: [{ studentId: S2, subject: 'বাংলা', marks: 60 }, { studentId: S2, subject: 'গণিত', marks: 55 }] }, 'teacher');
  const future = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const dhakaFuture = new Date(future.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const sched = await call('POST', `/api/exams/${M}/publish`, { publishAt: dhakaFuture }, 'admin');
  check('schedule publish in future (Dhaka local string)', sched.status === 200 && sched.json?.data?.publishStatus === 'scheduled' && !!sched.json?.data?.publishAt, JSON.stringify(sched.json?.data));
  const res2 = await call('GET', '/api/student/results', undefined, 's1');
  check('future-scheduled exam still hidden from student', res2.status === 200 && (res2.json?.data?.results || []).length === 0, JSON.stringify(res2.json?.data));

  // reschedule to a later future time
  const later = new Date(Date.now() + 2 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const resched = await call('PATCH', `/api/exams/${M}/schedule`, { publishAt: later }, 'admin');
  check('admin can reschedule a scheduled exam', resched.status === 200 && resched.json?.data?.publishStatus === 'scheduled', JSON.stringify(resched.json?.data));

  // publish the scheduled exam immediately, before its time
  const pubEarly = await call('POST', `/api/exams/${M}/publish-now`, {}, 'admin');
  check('admin can publish a scheduled exam immediately', pubEarly.status === 200 && pubEarly.json?.data?.publishStatus === 'published', JSON.stringify(pubEarly.json?.data));
  const reschedAfter = await call('PATCH', `/api/exams/${M}/schedule`, { publishAt: later }, 'admin');
  check('schedule change rejected once published', reschedAfter.status === 400, JSON.stringify(reschedAfter.json));

  // monthly now visible to the student with subjects + totals
  const res3 = await call('GET', '/api/student/results', undefined, 's1');
  const mRes = (res3.json?.data?.results || []).find((r) => r.id === M);
  check('published monthly exam visible to student', res3.status === 200 && !!mRes, JSON.stringify(res3.json?.data?.results?.map((r) => r.id)));
  check('student monthly subjects + marks + totals', mRes?.subjects?.length === 2 && mRes.subjects.find((x) => x.subject === 'বাংলা')?.marks === 75 && mRes.totalObtained === 140 && mRes.totalFull === 200, JSON.stringify(mRes));
  const mDetail = await call('GET', `/api/student/results/${M}`, undefined, 's1');
  check('student single-exam detail works (print view)', mDetail.status === 200 && mDetail.json?.data?.id === M && mDetail.json?.data?.totalObtained === 140, JSON.stringify(mDetail.json?.data));

  // ---- teacher blocked after publish; admin correction still works ----
  const tAfterPub = await call('POST', `/api/teacher/exams/${M}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 76 }] }, 'teacher');
  check('teacher marks blocked after publish', tAfterPub.status === 400 && /প্রকাশ/.test(tAfterPub.json?.error || ''), JSON.stringify(tAfterPub.json));
  const adminCorrect = await call('POST', `/api/exams/${M}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 76 }] }, 'admin');
  const res4 = await call('GET', '/api/student/results', undefined, 's1');
  const mRes2 = (res4.json?.data?.results || []).find((r) => r.id === M);
  check('admin correction after publish works + reflects live', adminCorrect.status === 200 && mRes2?.subjects?.find((x) => x.subject === 'বাংলা')?.marks === 76 && mRes2?.totalObtained === 141, JSON.stringify(mRes2));

  // ---- publish weekly via past publishAt (treated as immediate) ----
  const pubWeekly = await call('POST', `/api/exams/${W}/publish`, { publishAt: '2026-12-01T10:00:00+06:00' }, 'admin');
  check('publish with past publishAt = immediate', pubWeekly.status === 200 && pubWeekly.json?.data?.publishStatus === 'published', JSON.stringify(pubWeekly.json?.data));
  const res5 = await call('GET', '/api/student/results', undefined, 's1');
  const wRes = (res5.json?.data?.results || []).find((r) => r.id === W);
  check('weekly now visible; corrected mark 85 shown', !!wRes && wRes.subjects.find((x) => x.subject === 'বাংলা')?.marks === 85 && wRes.totalObtained === 175, JSON.stringify(wRes));

  // ---- AUTO-DYNAMIC check: SECOND exam created AFTER the first is live ----
  const model = await call('POST', '/api/exams', {
    type: 'model', className: 'Nine', label: 'মডেল টেস্ট ১', examDate: '2026-12-15',
    subjects: [{ name: 'আরবি', fullMarks: 50 }, { name: 'বিজ্ঞান', fullMarks: 100 }],
  }, 'admin');
  const MO = model.json?.data?.id;
  check('create SECOND exam (model test, NEW subjects incl. আরবি) after first is live', model.status === 200 && MO, JSON.stringify(model.json));
  await call('POST', `/api/teacher/exams/${MO}/marks`, { marks: [
    { studentId: S1, subject: 'আরবি', marks: 44 }, { studentId: S1, subject: 'বিজ্ঞান', marks: 88 },
    { studentId: S2, subject: 'আরবি', marks: 40 }, { studentId: S2, subject: 'বিজ্ঞান', marks: 80 },
  ] }, 'teacher');
  await call('POST', `/api/exams/${MO}/publish-now`, {}, 'admin');
  const res6 = await call('GET', '/api/student/results', undefined, 's1');
  const moRes = (res6.json?.data?.results || []).find((r) => r.id === MO);
  check('AUTO-DYNAMIC: second exam appears in student results with NO code change', res6.status === 200 && !!moRes, JSON.stringify(res6.json?.data?.results?.map((r) => ({ id: r.id, type: r.type }))));
  check('AUTO-DYNAMIC: new subject আরবি + marks + totals present', moRes?.subjects?.length === 2 && moRes.subjects.find((x) => x.subject === 'আরবি')?.marks === 44 && moRes.totalObtained === 132 && moRes.totalFull === 150, JSON.stringify(moRes));
  check('student now sees 3 published exams', (res6.json?.data?.results || []).length === 3, JSON.stringify(res6.json?.data?.results?.length));

  // ---- scheduled visibility by time passing (move publishAt to the
  // past via direct DB update — simulates the clock reaching the
  // scheduled time; no publish endpoint call, no code change) ----
  const weekly3 = await call('POST', '/api/exams', {
    type: 'weekly', className: 'Nine', label: '2026-12 সপ্তাহ ৩',
    subjects: [{ name: 'বাংলা', fullMarks: 100 }],
  }, 'admin');
  const W3 = weekly3.json?.data?.id;
  await call('POST', `/api/teacher/exams/${W3}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 72 }, { studentId: S2, subject: 'বাংলা', marks: 68 }] }, 'teacher');
  const sched3 = await call('POST', `/api/exams/${W3}/publish`, { publishAt: later }, 'admin');
  check('schedule third weekly exam in future', sched3.status === 200 && sched3.json?.data?.publishStatus === 'scheduled', JSON.stringify(sched3.json?.data));
  const resHidden3 = await call('GET', '/api/student/results', undefined, 's1');
  check('third exam hidden before its publish time', !(resHidden3.json?.data?.results || []).some((r) => r.id === W3), JSON.stringify(resHidden3.json?.data?.results?.map((r) => r.id)));
  const { execSync } = await import('node:child_process');
  execSync(`DATABASE_URL=${process.env.DATABASE_URL || ''} EXAM_ID=${W3} npx tsx scripts/scratch-set-publish-past.ts`, { cwd: process.cwd(), stdio: 'pipe' });
  const resAfter3 = await call('GET', '/api/student/results', undefined, 's1');
  const w3Res = (resAfter3.json?.data?.results || []).find((r) => r.id === W3);
  check('TIME-BASED VISIBILITY: scheduled exam appears once publishAt passes (no manual action)', !!w3Res && w3Res.subjects?.[0]?.marks === 72, JSON.stringify(w3Res));

  // ---- disabled exam: hidden + rejects marks ----
  const weekly2 = await call('POST', '/api/exams', {
    type: 'weekly', className: 'Nine', label: '2026-12 সপ্তাহ ২',
    subjects: [{ name: 'বাংলা', fullMarks: 100 }],
  }, 'admin');
  const W2 = weekly2.json?.data?.id;
  await call('POST', `/api/teacher/exams/${W2}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 70 }, { studentId: S2, subject: 'বাংলা', marks: 65 }] }, 'teacher');
  await call('POST', `/api/exams/${W2}/publish-now`, {}, 'admin');
  const toggleOff = await call('POST', `/api/exams/${W2}/toggle`, {}, 'admin');
  check('disable weekly exam', toggleOff.status === 200 && toggleOff.json?.data?.status === 'disabled', JSON.stringify(toggleOff.json?.data));
  const res7 = await call('GET', '/api/student/results', undefined, 's1');
  check('disabled exam disappears from student list', !(res7.json?.data?.results || []).some((r) => r.id === W2) && (res7.json?.data?.results || []).length === 4, JSON.stringify(res7.json?.data?.results?.map((r) => r.id)));
  const detDisabled = await call('GET', `/api/student/results/${W2}`, undefined, 's1');
  check('disabled exam detail 404 for student', detDisabled.status === 404, JSON.stringify(detDisabled.json));
  const tDisabled = await call('POST', `/api/teacher/exams/${W2}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 71 }] }, 'teacher');
  check('disabled exam rejects new teacher marks', tDisabled.status === 400 && /বন্ধ/.test(tDisabled.json?.error || ''), JSON.stringify(tDisabled.json));
  const aDisabled = await call('POST', `/api/exams/${W2}/marks`, { marks: [{ studentId: S1, subject: 'বাংলা', marks: 71 }] }, 'admin');
  check('disabled exam rejects new admin marks too', aDisabled.status === 400 && /বন্ধ/.test(aDisabled.json?.error || ''), JSON.stringify(aDisabled.json));
  const toggleOn = await call('POST', `/api/exams/${W2}/toggle`, {}, 'admin');
  const res8 = await call('GET', '/api/student/results', undefined, 's1');
  check('re-enabled exam reappears for student', toggleOn.status === 200 && toggleOn.json?.data?.status === 'active' && (res8.json?.data?.results || []).some((r) => r.id === W2), JSON.stringify(res8.json?.data?.results?.map((r) => r.id)));

  // ---- PATCH exam: edit + subject-removal guard ----
  const patchOk = await call('PATCH', `/api/exams/${W2}`, { label: '2026-12 সপ্তাহ ২ (সংশোধিত)' }, 'admin');
  check('PATCH exam label', patchOk.status === 200 && patchOk.json?.data?.label === '2026-12 সপ্তাহ ২ (সংশোধিত)', JSON.stringify(patchOk.json?.data));
  const patchRemove = await call('PATCH', `/api/exams/${W2}`, { subjects: [{ name: 'গণিত', fullMarks: 100 }] }, 'admin');
  check('PATCH removing a subject WITH marks is rejected', patchRemove.status === 400 && /সরানো যাবে না/.test(patchRemove.json?.error || ''), JSON.stringify(patchRemove.json));

  // ---- role / scope enforcement ----
  const anonExams = await call('GET', '/api/exams');
  check('anonymous GET /api/exams rejected (401)', anonExams.status === 401, JSON.stringify(anonExams.json));
  const studentAdmin = await call('POST', '/api/exams', { type: 'weekly', className: 'Nine', label: 'x', subjects: [{ name: 'বাংলা', fullMarks: 10 }] }, 's1');
  check('student cannot create exam (401)', studentAdmin.status === 401, JSON.stringify(studentAdmin.json));
  const tenExam = await call('POST', '/api/exams', { type: 'weekly', className: 'Ten', label: '2026-12 সপ্তাহ ১', subjects: [{ name: 'বাংলা', fullMarks: 100 }] }, 'admin');
  const TEN = tenExam.json?.data?.id;
  check('create Ten exam (admin)', tenExam.status === 200 && TEN, JSON.stringify(tenExam.json));
  const tOtherClass = await call('GET', `/api/teacher/exams/${TEN}/marks`, undefined, 'teacher');
  check('teacher 403 on another class exam marks', tOtherClass.status === 403, JSON.stringify(tOtherClass.json));
  const tOtherPost = await call('POST', `/api/teacher/exams/${TEN}/marks`, { marks: [{ studentId: S3, subject: 'বাংলা', marks: 50 }] }, 'teacher');
  check('teacher 403 posting marks to another class exam', tOtherPost.status === 403, JSON.stringify(tOtherPost.json));
  const tListFilter = await call('GET', '/api/teacher/exams?className=Ten', undefined, 'teacher');
  check('teacher 403 listing another class via ?className=', tListFilter.status === 403, JSON.stringify(tListFilter.json));

  // ---- student isolation ----
  const resTen = await call('GET', '/api/student/results', undefined, 's3');
  check('Ten student sees no Nine exams (own class only)', resTen.status === 200 && (resTen.json?.data?.results || []).length === 0, JSON.stringify(resTen.json?.data));
  const crossDetail = await call('GET', `/api/student/results/${W}`, undefined, 's3');
  check('Ten student 404 on Nine exam detail', crossDetail.status === 404, JSON.stringify(crossDetail.json));
  const anonResults = await call('GET', '/api/student/results');
  check('anonymous student results rejected (401)', anonResults.status === 401, JSON.stringify(anonResults.json));

  console.log(`\n==== SUMMARY: ${pass} passed, ${fail} failed ====`);
  if (failures.length) console.log('FAILED: ' + failures.join(' | '));
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
