import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { s } from '../lib/helpers';

export function ok(data: unknown) {
  return { ok: true, data };
}
export function fail(msg?: string) {
  return { ok: false, error: msg || 'একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।' };
}

export function asyncHandler(fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res)).catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : 'একটি সমস্যা হয়েছে।';
      res.status(400).json(fail(String(msg)));
    });
  };
}

// ":row" path params are the record's numeric id (exposed as `row`).
export function rowParam(req: Request): number {
  const n = parseInt(s(req.params.row ?? req.params.id ?? req.params.receiptNo ?? ''), 10);
  if (Number.isNaN(n)) throw new Error('সঠিক নম্বর দিন।');
  return n;
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json(fail('পাওয়া যায়নি।'));
}

export function errorMiddleware(err: Error, _req: Request, res: Response, _next: NextFunction) {
  // Multer / body errors land here.
  res.status(400).json(fail(err.message || 'একটি সমস্যা হয়েছে।'));
}
