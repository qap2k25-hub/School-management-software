// Study sheets (2026-12-08, approved mockup v1): class study sheets (PDFs)
// teachers give. PDF bytes live in the StudySheet table (BYTEA, same
// pattern as ChatVoiceMedia) — no new storage service, no running cost.
// Admin uploads (class, subject, title, PDF, date, order) and deletes from
// /sheets. A student lists ONLY their own class's sheets and streams a
// sheet's PDF only when it belongs to their class — the class is always
// resolved server-side from the student session, never from client input
// (same rule as the class chat). The file endpoint also accepts an admin
// session (the /sheets page previews/downloads), same as the chat-audio
// endpoint. List endpoints never carry the bytes — only the file endpoint
// streams them, so the dashboard stays light.
import { Router } from 'express';
import type { Request, Response, RequestHandler } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, todayDhaka, CLASS_ORDER } from '../lib/helpers';
import { requireRole, getSessionUser, type SessionUser } from '../lib/auth';
import { getStudentSession, requireStudentAuth, sessionStudent, type StudentSessionInfo } from './student';

export const sheetsRouter = Router();

// 3MB PDF cap: base64 is ~4MB, under Vercel's ~4.5MB request limit and
// the 10MB express.json limit. Chapter handouts are well under this.
const MAX_PDF_BYTES = 3 * 1024 * 1024;
const PDF_DATA_URL = /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/;

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

type SheetMeta = {
  id: number; className: string; subject: string; title: string; fileName: string;
  mimeType: string; sizeBytes: number; sortOrder: number; date: string; createdAt: Date;
};

const sheetMetaOut = (sh: SheetMeta) => ({
  id: sh.id,
  className: s(sh.className),
  subject: s(sh.subject),
  title: s(sh.title),
  fileName: s(sh.fileName),
  mimeType: s(sh.mimeType),
  sizeBytes: sh.sizeBytes,
  sortOrder: sh.sortOrder,
  date: s(sh.date),
  createdAt: sh.createdAt.toISOString(),
});

// ---- Admin: list all sheets (metadata only, no bytes) ----
sheetsRouter.get('/api/sheets', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.studySheet.findMany();
  // Class order (Five–Ten), then the admin's display order, then oldest first.
  const classRank = (c: string) => {
    const i = CLASS_ORDER.indexOf(c);
    return i === -1 ? 99 : i;
  };
  list.sort(
    (a, b) =>
      classRank(s(a.className)) - classRank(s(b.className)) ||
      a.sortOrder - b.sortOrder ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );
  res.json(ok(list.map(sheetMetaOut)));
}));

// ---- Admin: upload a sheet (PDF as a base64 data URL) ----
sheetsRouter.post('/api/sheets', guard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const className = s(d.className);
  const subject = s(d.subject);
  const title = s(d.title);
  const fileName = s(d.fileName) || 'sheet.pdf';
  if (!CLASS_ORDER.includes(className as (typeof CLASS_ORDER)[number])) {
    throw new Error('শ্রেণি নির্বাচন করুন।');
  }
  if (!subject) throw new Error('বিষয় দিন।');
  if (!title) throw new Error('শীটের শিরোনাম দিন।');
  const m = PDF_DATA_URL.exec(s(d.file));
  if (!m) throw new Error('PDF ফাইল দিন।');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length === 0 || buf.length > MAX_PDF_BYTES) {
    throw new Error('PDF সর্বোচ্চ ৩ MB হতে পারবে।');
  }
  // A real PDF starts with %PDF — reject anything else outright.
  if (buf.subarray(0, 4).toString('latin1') !== '%PDF') {
    throw new Error('ফাইলটি PDF নয়।');
  }
  const created = await prisma.studySheet.create({
    data: {
      className,
      subject,
      title,
      fileName,
      mimeType: 'application/pdf',
      data: buf,
      sizeBytes: buf.length,
      sortOrder: num(d.sortOrder),
      date: s(d.date) || todayDhaka(),
    },
  });
  res.json(ok({ row: created.id, id: created.id }));
}));

// ---- Admin: delete a sheet ----
sheetsRouter.delete('/api/sheets/:row', guard, asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.studySheet.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));

// ---- Student: list ONLY their own class's sheets (metadata, no bytes) ----
sheetsRouter.get('/api/student/sheets', requireStudentAuth, asyncHandler(async (req, res) => {
  const st = sessionStudent(req);
  const list = await prisma.studySheet.findMany({
    where: { className: st.className },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  res.json(ok(list.map(sheetMetaOut)));
}));

// File access: student session (sheet must be in the student's own class)
// OR admin session (the /sheets page previews/downloads). Same pattern as
// the chat-audio endpoint.
const requireStudentOrAdmin: RequestHandler = (req, res, next) => {
  getStudentSession(req)
    .then(async (st) => {
      if (st) {
        (req as unknown as { student?: StudentSessionInfo }).student = st;
        next();
        return;
      }
      const user = await getSessionUser(req).catch(() => null);
      if (user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) {
        (req as unknown as { user?: SessionUser }).user = user;
        next();
        return;
      }
      res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    })
    .catch(() => {
      res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    });
};

// ---- Stream a sheet's PDF: inline for the in-app reader, attachment with
// ?download=1. Full Range support (same pattern as chat audio) — PDF
// viewers seek, and iOS Safari needs byte ranges. 404 for a missing sheet
// or a wrong-class sheet (students), so one class can never guess another
// class's sheet id.
sheetsRouter.get('/api/student/sheets/:id/file', requireStudentOrAdmin, asyncHandler(async (req, res) => {
  const id = num(req.params.id);
  if (id <= 0) throw new Error('শীট পাওয়া যায়নি।');
  const sheet = await prisma.studySheet.findUnique({
    where: { id },
    select: { id: true, className: true, fileName: true, mimeType: true, data: true },
  });
  const st = (req as unknown as { student?: StudentSessionInfo }).student;
  if (!sheet || (st && sheet.className !== st.className)) {
    res.status(404).json({ ok: false, error: 'শীট পাওয়া যায়নি।' });
    return;
  }
  const data = Buffer.from(sheet.data);
  const total = data.length;
  res.setHeader('Content-Type', s(sheet.mimeType) || 'application/pdf');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'private, max-age=86400');
  const safeName = (s(sheet.fileName) || 'sheet.pdf').replace(/["\r\n]/g, '');
  const download = s(req.query.download) === '1';
  res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${safeName}"`);
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m) {
      let start = m[1] ? parseInt(m[1], 10) : 0;
      let end = m[2] ? parseInt(m[2], 10) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start >= total || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      end = Math.min(end, total - 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(end - start + 1));
      res.end(data.subarray(start, end + 1));
      return;
    }
  }
  res.setHeader('Content-Length', String(total));
  res.end(data);
}));
