// Expenses (+ receipt-photo upload) and expense categories.
import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s, num, todayDhaka } from '../lib/helpers';
import { expenseOut } from '../lib/serializers';

export const expensesRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'image/png' || file.mimetype === 'image/jpeg') cb(null, true);
    else cb(new Error('শুধু PNG বা JPEG ছবি দেওয়া যাবে।'));
  },
});

expensesRouter.get('/api/expenses', asyncHandler(async (req, res) => {
  const f = req.query || {};
  let rows = await prisma.expense.findMany();
  rows = rows.filter((e) => {
    if (f.month && s(e.date).substring(0, 7) !== s(f.month)) return false;
    if (f.head && e.head !== s(f.head)) return false;
    if (f.search && (e.description + ' ' + e.vendor + ' ' + e.note).indexOf(s(f.search)) < 0) return false;
    return true;
  });
  rows.sort((a, b) => s(b.date).localeCompare(s(a.date)));
  res.json(ok(rows.map(expenseOut)));
}));

expensesRouter.post('/api/expenses', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.description)) throw new Error('বিবরণ দিন।');
  if (num(d.amount) <= 0) throw new Error('টাকার পরিমাণ সঠিক নয়।');
  const voucher = s(d.voucherNo);
  if (voucher) {
    const dup = (await prisma.expense.findMany()).some((e) => s(e.date) === s(d.date) && e.amount === num(d.amount) && s(e.voucherNo) === voucher);
    if (dup) throw new Error('এই ভাউচার নম্বরের একই তারিখ ও টাকার ব্যয় ইতিমধ্যে আছে — ডুপ্লিকেট হিসেবে সংরক্ষণ করা হয়নি।');
  }
  const created = await prisma.expense.create({
    data: {
      date: s(d.date) || todayDhaka(), description: s(d.description), head: s(d.head),
      amount: num(d.amount), note: s(d.note), vendor: s(d.vendor), method: s(d.method),
      voucherNo: voucher, refNo: s(d.refNo),
      photoUrl: s(d.photoUrl), dataUrl: s(d.dataUrl),
    },
  });
  res.json(ok({ row: created.id }));
}));

expensesRouter.put('/api/expenses/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.expense.findUnique({ where: { id: row } });
  if (!cur) throw new Error('ব্যয় পাওয়া যায়নি।');
  const voucher = d.voucherNo !== undefined ? s(d.voucherNo) : cur.voucherNo;
  if (voucher) {
    const dup = (await prisma.expense.findMany()).some((e) =>
      e.id !== row
      && s(e.date) === (d.date !== undefined ? s(d.date) : cur.date)
      && e.amount === (d.amount !== undefined ? num(d.amount) : cur.amount)
      && s(e.voucherNo) === voucher);
    if (dup) throw new Error('এই ভাউচার নম্বরের একই তারিখ ও টাকার ব্যয় ইতিমধ্যে আছে।');
  }
  const patch: Record<string, string | number> = {};
  ['date', 'description', 'head', 'note', 'vendor', 'method', 'refNo', 'photoUrl', 'dataUrl'].forEach((f) => { if (d[f] !== undefined) patch[f] = s(d[f]); });
  if (d.amount !== undefined) patch.amount = num(d.amount);
  patch.voucherNo = voucher;
  await prisma.expense.update({ where: { id: row }, data: patch });
  res.json(ok({ row }));
}));

expensesRouter.delete('/api/expenses/:row', asyncHandler(async (req, res) => {
  const row = rowParam(req);
  await prisma.expense.delete({ where: { id: row } });
  res.json(ok({ deleted: true }));
}));

// Expense photo: accepts EITHER a multipart file upload (field `photo`,
// PNG/JPEG only) OR a JSON body { base64, fileName, mimeType } exactly like
// the reference server. Returns a data URL for the client to review and
// attach to the expense (photoUrl/dataUrl on POST /api/expenses).
// The image is NOT stored server-side in this build.
expensesRouter.post('/api/expenses/photo', upload.single('photo'), asyncHandler(async (req, res) => {
  if (req.file) {
    const dataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    return res.json(ok({ url: dataUrl, fileName: req.file.originalname || ('receipt-' + Date.now() + '.jpg') }));
  }
  const { base64, fileName, mimeType } = req.body || {};
  if (!base64) throw new Error('ছবি পাওয়া যায়নি।');
  const mime = String(mimeType || '');
  if (mime && mime !== 'image/png' && mime !== 'image/jpeg') throw new Error('শুধু PNG বা JPEG ছবি দেওয়া যাবে।');
  const raw = String(base64);
  if (raw.startsWith('data:')) {
    const headMime = raw.slice(5, raw.indexOf(';'));
    if (headMime && headMime !== 'image/png' && headMime !== 'image/jpeg') throw new Error('শুধু PNG বা JPEG ছবি দেওয়া যাবে।');
    return res.json(ok({ url: raw, fileName: fileName || ('receipt-' + Date.now() + '.jpg') }));
  }
  const dataUrl = `data:${mime || 'image/jpeg'};base64,${raw.split(',').pop()}`;
  res.json(ok({ url: dataUrl, fileName: fileName || ('receipt-' + Date.now() + '.jpg') }));
}));

expensesRouter.get('/api/expense-categories', asyncHandler(async (_req, res) => {
  const rows = await prisma.expenseCategory.findMany({ orderBy: { id: 'asc' } });
  res.json(ok(rows.map((c) => ({ row: c.id, name: c.name, status: c.status, description: c.description }))));
}));

expensesRouter.post('/api/expense-categories', asyncHandler(async (req, res) => {
  const d = req.body || {};
  if (!s(d.name)) throw new Error('ক্যাটাগরির নাম দিন।');
  const vals = { name: s(d.name), status: s(d.status) || 'সক্রিয়', description: s(d.description) };
  const target = await prisma.expenseCategory.findUnique({ where: { name: vals.name } });
  if (target) await prisma.expenseCategory.update({ where: { id: target.id }, data: vals });
  else await prisma.expenseCategory.create({ data: vals });
  res.json(ok({}));
}));

expensesRouter.delete('/api/expense-categories/:name', asyncHandler(async (req, res) => {
  const nm = s(decodeURIComponent(s(req.params.name)));
  const used = (await prisma.expense.findMany()).some((e) => e.head === nm);
  if (used) throw new Error('এই ক্যাটাগরিতে ব্যয় আছে — মোছা যাবে না।');
  const target = await prisma.expenseCategory.findUnique({ where: { name: nm } });
  if (!target) throw new Error('ক্যাটাগরি পাওয়া যায়নি।');
  await prisma.expenseCategory.delete({ where: { id: target.id } });
  res.json(ok({ deleted: true }));
}));
