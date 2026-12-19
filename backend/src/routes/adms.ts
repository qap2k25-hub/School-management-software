// ZKTeco ADMS (PUSH / iClock) attendance receiver — 2026-12-16.
// A ZKTeco terminal (e.g. SenseFace T1) with Cloud Server Settings
// pointed at this backend's domain speaks ADMS at the ROOT paths
// /iclock/cdata, /iclock/getrequest, /iclock/devicecmd — no path can
// be configured on the device, only server address + port, so these
// routes deliberately live outside /api and outside the session guard.
//
// Security: only device serial numbers (SN) listed in the Setting
// 'admsDeviceSerials' (comma/newline separated, edited in Admin →
// Attendance Settings) may record attendance. Unknown SNs get a
// plain OK (so the device does not retry forever) but nothing is
// written. An empty allowlist accepts NOTHING (fail closed).
//
// Punch → student matching, in order:
//   1. RfidCard.cardUid (case-insensitive) — link the card/PIN number
//      the device sends to the student in Admin → RFID Cards.
//   2. Student.uniqueId (e.g. QAP-0009) — enrol that as the PIN.
//   3. Student.id (numeric PIN).
// One record per student per day (@@unique); the EARLIEST punch of
// the day wins, later punches (exit, double tap) never overwrite it.
import express, { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok } from './common';
import { s } from '../lib/helpers';
import { requireRole } from '../lib/auth';
import { isValidDateString, isValidTimeString, isLateTime } from '../lib/attendance';

export const admsRouter = Router();

export const ADMS_SERIALS_SETTING = 'admsDeviceSerials';

const adminGuard = requireRole('SUPER_ADMIN', 'ADMIN');

// ADMS bodies are plain text (tab-separated ATTLOG lines), not JSON.
const textBody = express.text({ type: '*/*', limit: '2mb' });

export function parseSerials(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

async function allowedSerials(): Promise<string[]> {
  const row = await prisma.setting.findUnique({ where: { key: ADMS_SERIALS_SETTING } });
  return row ? parseSerials(s(row.value)) : [];
}

async function isAllowedDevice(sn: string): Promise<boolean> {
  if (!sn) return false;
  const list = await allowedSerials();
  return list.some((x) => x.toUpperCase() === sn.toUpperCase());
}

// ---- Admin: device serial allowlist ----

admsRouter.get('/api/attendance/adms-devices', adminGuard, asyncHandler(async (_req, res) => {
  res.json(ok({ serials: await allowedSerials() }));
}));

admsRouter.put('/api/attendance/adms-devices', adminGuard, asyncHandler(async (req, res) => {
  const d = req.body || {};
  const raw = Array.isArray(d.serials) ? d.serials.join('\n') : s(d.serials);
  const serials = Array.from(new Set(parseSerials(raw)));
  for (const sn of serials) {
    if (!/^[A-Za-z0-9._-]{3,64}$/.test(sn)) {
      throw new Error('মেশিনের সিরিয়াল নম্বর সঠিক নয়: ' + sn);
    }
  }
  await prisma.setting.upsert({
    where: { key: ADMS_SERIALS_SETTING },
    update: { value: serials.join('\n') },
    create: { key: ADMS_SERIALS_SETTING, value: serials.join('\n') },
  });
  res.json(ok({ serials }));
}));

// ---- ADMS protocol (device-facing, plain text) ----

// Handshake: device asks for its options. Realtime=1 makes punches
// upload immediately; TimeZone=6 is Asia/Dhaka.
admsRouter.get('/iclock/cdata', asyncHandler(async (req, res) => {
  const sn = s(req.query.SN);
  res.type('text/plain').send(
    [
      'GET OPTION FROM: ' + sn,
      'ATTLOGStamp=None',
      'OPERLOGStamp=9999',
      'ATTPHOTOStamp=None',
      'ErrorDelay=30',
      'Delay=30',
      'TransTimes=00:00;14:05',
      'TransInterval=1',
      'TransFlag=1111000000',
      'TimeZone=6',
      'Realtime=1',
      'Encrypt=None',
      '',
    ].join('\n'),
  );
}));

type Punch = { pin: string; date: string; time: string };

// ATTLOG line: PIN \t YYYY-MM-DD HH:mm:ss \t status \t verify \t ...
// Device clock is set to Dhaka time, so date/time are taken as-is.
export function parseAttlog(body: string): Punch[] {
  const punches: Punch[] = [];
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split('\t').map((x) => x.trim());
    if (parts.length < 2) continue;
    const pin = parts[0];
    const m = parts[1].match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::\d{2})?/);
    if (!pin || !m) continue;
    if (!isValidDateString(m[1]) || !isValidTimeString(m[2])) continue;
    punches.push({ pin, date: m[1], time: m[2] });
  }
  return punches;
}

async function findStudentByPin(pin: string) {
  const cards = await prisma.rfidCard.findMany({ where: { active: true }, include: { student: true } });
  const card = cards.find((c) => s(c.cardUid).toUpperCase() === pin.toUpperCase());
  if (card?.student) return card.student;
  const byUnique = await prisma.student.findFirst({ where: { uniqueId: pin } });
  if (byUnique) return byUnique;
  if (/^\d+$/.test(pin)) {
    const byId = await prisma.student.findUnique({ where: { id: parseInt(pin, 10) } });
    if (byId) return byId;
  }
  return null;
}

// Record one punch. Returns true when a row was created/kept-earliest.
async function recordPunch(punch: Punch): Promise<boolean> {
  const student = await findStudentByPin(punch.pin);
  if (!student || student.status === 'নিষ্ক্রিয়') {
    console.log('[adms] unknown PIN ignored:', punch.pin, punch.date, punch.time);
    return false;
  }
  const existing = await prisma.attendanceRecord.findUnique({
    where: { studentId_date: { studentId: student.id, date: punch.date } },
  });
  // Earliest punch wins: a later punch (exit / double tap) and a
  // manual/teacher mark already on the day are never overwritten by
  // an equal-or-later device punch.
  if (existing && s(existing.time) && s(existing.time) <= punch.time) return false;
  const setting = await prisma.attendanceSetting.findUnique({ where: { id: 1 } });
  const startTime = setting ? s(setting.startTime) : '';
  const lateAfter = setting ? setting.lateAfterMinutes : 0;
  const status = startTime && isLateTime(punch.time, startTime, lateAfter) ? 'late' : 'present';
  await prisma.attendanceRecord.upsert({
    where: { studentId_date: { studentId: student.id, date: punch.date } },
    update: { className: student.className, status, time: punch.time, markedBy: 0, markedByType: 'rfid', markedVia: 'adms' },
    create: {
      studentId: student.id, className: student.className, date: punch.date,
      status, time: punch.time, markedBy: 0, markedByType: 'rfid', markedVia: 'adms',
    },
  });
  return true;
}

// Punch upload: POST /iclock/cdata?SN=...&table=ATTLOG
// Other tables (OPERLOG, USERINFO, ...) are acknowledged and ignored.
admsRouter.post('/iclock/cdata', textBody, asyncHandler(async (req, res) => {
  const sn = s(req.query.SN);
  const table = s(req.query.table).toUpperCase();
  const body = typeof req.body === 'string' ? req.body : '';
  if (table !== 'ATTLOG') {
    res.type('text/plain').send('OK');
    return;
  }
  if (!(await isAllowedDevice(sn))) {
    console.log('[adms] punch from unlisted device ignored, SN:', sn || '(none)');
    res.type('text/plain').send('OK: 0');
    return;
  }
  const punches = parseAttlog(body);
  let recorded = 0;
  for (const punch of punches) {
    if (await recordPunch(punch)) recorded += 1;
  }
  res.type('text/plain').send('OK: ' + recorded);
}));

// Command poll: we never send commands; answer OK so the device
// keeps its normal rhythm.
admsRouter.get('/iclock/getrequest', (_req, res) => {
  res.type('text/plain').send('OK');
});

admsRouter.post('/iclock/devicecmd', textBody, (_req, res) => {
  res.type('text/plain').send('OK');
});

admsRouter.get('/iclock/ping', (_req, res) => {
  res.type('text/plain').send('OK');
});
