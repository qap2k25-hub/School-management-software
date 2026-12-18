// QAP — School Management API (Express + TypeScript + Prisma + PostgreSQL).
// No PIN lock. No SMS sending. No Google Sheet sync — PostgreSQL is the store.
// Port 4000 is fixed so the Next.js frontend can rely on it.
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { metaRouter } from './routes/meta';
import { studentsRouter } from './routes/students';
import { paymentsRouter } from './routes/payments';
import { teachersRouter } from './routes/teachers';
import { staffRouter } from './routes/staff';
import { expensesRouter } from './routes/expenses';
import { routineRouter } from './routes/routine';
import { catalogRouter } from './routes/catalog';
import { noticesRouter } from './routes/notices';
import { testimonialsRouter } from './routes/testimonials';
import { directorsRouter } from './routes/directors';
import { eventsRouter } from './routes/events';
import { admissionStepsRouter } from './routes/admissionSteps';
import { admissionsRouter } from './routes/admissions';
import { classDetailsRouter } from './routes/classDetails';
import { classFeaturesRouter } from './routes/classFeatures';
import { classSectionsRouter } from './routes/classSections';
import { divisionInfoRouter } from './routes/divisionInfo';
import { divisionDocsRouter } from './routes/divisionDocs';
import { divisionCoursesRouter } from './routes/divisionCourses';
import { divisionFeaturesRouter } from './routes/divisionFeatures';
import { bannersRouter } from './routes/banners';
import { generatedBannersRouter } from './routes/generatedBanners';
import { bannerSettingsRouter } from './routes/bannerSettings';
import { messagesRouter } from './routes/messages';
import { authRouter } from './routes/auth';
import { publicRouter } from './routes/public';
import { studentRouter } from './routes/student';
import { teacherRouter } from './routes/teacher';
import { attendanceRouter } from './routes/attendance';
import { admsRouter } from './routes/adms';
import { resultsRouter } from './routes/results';
import { chatRouter } from './routes/chat';
import { sheetsRouter } from './routes/sheets';
import { feeDiscountsRouter } from './routes/feeDiscounts';
import { admissionFeesRouter } from './routes/admissionFees';
import { ownerRouter } from './routes/owner';
import { requireAuth } from './lib/auth';
import { resolveInstitution, isCustomerInstitution } from './lib/institution';
import { clientForDatabase, runWithTenant } from './lib/tenant';
import { notFound, errorMiddleware, ok } from './routes/common';

const PORT = parseInt(process.env.PORT || '4000', 10);
const app = express();

const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '10mb' }));

// Tenant routing: a customer institution's domain runs the whole
// request against ITS OWN database (lib/tenant.ts). Owner panel and
// the ADMS device endpoints always stay on the central database.
// QAP/default domains and unprovisioned institutions are untouched.
// Resolution failure must never break QAP traffic: fall through to
// the central database.
app.use(async (req, _res, next) => {
  try {
    if (req.path.startsWith('/api/owner') || req.path.startsWith('/iclock')) return next();
    const inst = await resolveInstitution(req);
    if (isCustomerInstitution(inst) && inst!.databaseUrl) {
      return runWithTenant(clientForDatabase(inst!.databaseUrl), () => next());
    }
    return next();
  } catch {
    return next();
  }
});

app.get('/', (_req, res) => res.json(ok({ message: 'QAP School Management API.', mode: 'postgres' })));
app.get('/api/health', (_req, res) => res.json(ok({ status: 'ok', mode: 'postgres' })));

// Public routers — no login required.
app.use(authRouter);
app.use(publicRouter);
app.use(studentRouter);
app.use(teacherRouter);
app.use(chatRouter);
app.use(sheetsRouter);
// ZKTeco ADMS device endpoints live at root /iclock/* (the device can
// only be given a server address, no path); SN-allowlist guarded in
// the router. Its admin settings route carries its own admin guard.
app.use(admsRouter);

// Global guard: every other /api/* path requires a logged-in session.
// (req.path here is relative to /api, e.g. "/students", "/auth/status".)
// /student/* is skipped here because the student routes enforce their own
// session (qap_student_session) — the admin qap_session must not be
// demanded of students. /receipt/* is skipped too: the receipt handler
// enforces its own auth — an admin session opens any receipt, a student
// session opens only that student's own receipts (see payments.ts).
// /teacher/* is skipped for the same reason as /student/*: teacher routes
// enforce their own session (qap_teacher_session). /owner/* likewise:
// the owner panel has its own login (qap_owner_session) and a
// SUPER_ADMIN session must NOT grant access there.
app.use('/api', (req, res, next) => {
  if (req.path === '/health' || req.path.startsWith('/auth/') || req.path.startsWith('/public/') || req.path.startsWith('/student/') || req.path.startsWith('/teacher/') || req.path.startsWith('/receipt/') || req.path.startsWith('/owner/')) return next();
  return requireAuth(req, res, next);
});

app.use(metaRouter);
app.use(studentsRouter);
app.use(paymentsRouter);
app.use(feeDiscountsRouter);
app.use(admissionFeesRouter);
app.use(teachersRouter);
app.use(staffRouter);
app.use(attendanceRouter);
app.use(resultsRouter);
app.use(expensesRouter);
app.use(routineRouter);
app.use(catalogRouter);
app.use(noticesRouter);
app.use(testimonialsRouter);
app.use(directorsRouter);
app.use(eventsRouter);
app.use(admissionStepsRouter);
app.use(admissionsRouter);
app.use(classDetailsRouter);
app.use(classFeaturesRouter);
app.use(classSectionsRouter);
app.use(divisionInfoRouter);
app.use(divisionDocsRouter);
app.use(divisionCoursesRouter);
app.use(divisionFeaturesRouter);
app.use(bannersRouter);
app.use(generatedBannersRouter);
app.use(bannerSettingsRouter);
app.use(messagesRouter);
app.use(ownerRouter);

app.use(notFound);
app.use(errorMiddleware);

// Vercel runs Express as a serverless function by importing the app as the
// default export (see api/index.ts). Only bind a port when running locally;
// on Vercel (VERCEL=1) the platform invokes the exported app per request.
export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[server] QAP listening on http://localhost:${PORT} (mode=postgres)`);
  });
}
