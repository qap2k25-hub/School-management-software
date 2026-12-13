'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, type PaymentRow, type Student } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { adminDivisionByKey } from '@/lib/divisions';
import { money, monthLabelBn } from '@/lib/utils';
import { useDivisionClasses } from '@/lib/useClasses';

function PaymentsPageInner() {
  const { bootstrap } = useBootstrap();
  const { t, lang } = useLang();
  const fmt = useFmt();
  // Division scope (Phase 1, 2026-12-04): ?division=<key> shows only that
  // division's payments. PaymentRow carries no program, so the student's
  // program is joined from the students list — exact (name, class, roll)
  // first, falling back to (name, roll) for students promoted since the
  // payment (class changed). Without the param, behaves exactly as before.
  const division = adminDivisionByKey(useSearchParams().get('division'));
  const { names: classNames, labelBn } = useDivisionClasses(division?.key);
  const [month, setMonth] = useState('');
  const [cls, setCls] = useState('');
  const [head, setHead] = useState('');
  const [list, setList] = useState<PaymentRow[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [progByClass, setProgByClass] = useState<Map<string, string>>(new Map());
  const [progByNameRoll, setProgByNameRoll] = useState<Map<string, string>>(new Map());
  const [studentsLoaded, setStudentsLoaded] = useState(false);

  const load = async () => {
    const r = await api.get<PaymentRow[]>(
      '/api/payments?month=' + encodeURIComponent(month) + '&className=' + encodeURIComponent(cls) + '&head=' + encodeURIComponent(head),
    );
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, cls, head]);

  useEffect(() => {
    if (!division) return;
    api.get<Student[]>('/api/students').then((r) => {
      if (r.ok) {
        setProgByClass(new Map(r.data.map((s) => [`${s.name}|${s.className}|${s.roll}`, s.program])));
        setProgByNameRoll(new Map(r.data.map((s) => [`${s.name}|${s.roll}`, s.program])));
      }
      setStudentsLoaded(true);
    });
  }, [division]);

  const programFor = (p: PaymentRow) =>
    progByClass.get(`${p.studentName}|${p.className}|${p.roll}`) ?? progByNameRoll.get(`${p.studentName}|${p.roll}`);

  // Until the student map arrives, a scoped view shows nothing rather than
  // briefly leaking other divisions' payments.
  const ready = !division || studentsLoaded;
  const shown = division ? list.filter((p) => programFor(p) === division.program) : list;

  const voidPay = async (no: string) => {
    if (!confirm(t('রশিদ {no} বাতিল করবেন?', { no }))) return;
    const r = await api.post<{ receiptNo: string; voidedRows: number }>('/api/payments/' + encodeURIComponent(no) + '/void', {});
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('রশিদ বাতিল হয়েছে।'));
    load();
  };

  // One row per PAYMENT (2026-12-09, separate receipt per payment): lines
  // sharing a receipt number are one payment — a later payment for the
  // same months is a separate row with its own date and receipt link,
  // never merged into the earlier payment. Filters above still apply at
  // the line level; a payment shows when any of its lines matches.
  type PaymentGroup = {
    receiptNo: string; date: string; studentName: string; className: string;
    months: string[]; heads: string[]; total: number; method: string; voided: boolean;
  };
  const headBn = (h: string) => (h === 'Tuition Fee' || h === 'বেতন' ? 'মাসিক ফি' : h);
  const groupsByReceipt = new Map<string, PaymentGroup>();
  shown.forEach((p) => {
    let g = groupsByReceipt.get(p.receiptNo);
    if (!g) {
      g = { receiptNo: p.receiptNo, date: p.date || '', studentName: p.studentName, className: p.className, months: [], heads: [], total: 0, method: p.method, voided: true };
      groupsByReceipt.set(p.receiptNo, g);
    }
    if (!g.months.includes(p.month)) g.months.push(p.month);
    const hb = headBn(p.head);
    if (!g.heads.includes(hb)) g.heads.push(hb);
    g.total += p.amount;
    if (p.status !== 'বাতিল' && !p.void) g.voided = false;
    if (p.date && (!g.date || p.date < g.date)) g.date = p.date;
  });
  const groups = [...groupsByReceipt.values()]
    .map((g) => ({ ...g, months: [...g.months].sort() }))
    .sort((a, b) => b.date.localeCompare(a.date) || (parseInt(b.receiptNo) || 0) - (parseInt(a.receiptNo) || 0));

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('পেমেন্টের ইতিহাস')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>{t('মাস')}</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        <div>
          <label>{t('শ্রেণি')}</label>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">{t('সব')}</option>
            {classNames.map((c) => (
              <option key={c} value={c}>
                {fmt.classLabel(c, labelBn(c))}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>{t('খাত')}</label>
          <select value={head} onChange={(e) => setHead(e.target.value)}>
            <option value="">{t('সব')}</option>
            {(bootstrap?.feeCategories || []).map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="panel">
        {!ready ? (
          <p>{t('লোড হচ্ছে…')}</p>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>{t('রশিদ')}</th>
                  <th>{t('তারিখ')}</th>
                  <th>{t('ছাত্র')}</th>
                  <th>{t('শ্রেণি')}</th>
                  <th>{t('মাস')}</th>
                  <th>{t('খাত')}</th>
                  <th>{t('টাকা')}</th>
                  <th>{t('মাধ্যম')}</th>
                  <th>{t('অবস্থা')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
              <tr key={g.receiptNo}>
                <td>{g.receiptNo}</td>
                <td>{fmt.date(g.date)}</td>
                <td>{g.studentName}</td>
                <td>{fmt.className(g.className)}</td>
                <td>{g.months.map((m) => fmt.month(m)).join(', ')}</td>
                <td>{g.heads.map((h) => fmt.feeHead(h)).join(' + ')}</td>
                <td>{fmt.money(g.total)}</td>
                <td>{fmt.method(g.method)}</td>
                <td>{lang === 'en' ? (g.voided ? 'Void' : 'Active') : g.voided ? 'বাতিল' : 'সক্রিয়'}</td>
                <td>
                  <Link className="btn small secondary" href={`/receipt/${g.receiptNo}`}>
                    {t('রশিদ')}
                  </Link>{' '}
                  {!g.voided && (
                    <button className="btn small danger" onClick={() => voidPay(g.receiptNo)}>
                      {t('বাতিল করুন')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!groups.length && <EmptyState kind="payments">{t('কোনো আদায় পাওয়া যায়নি।')}</EmptyState>}
        </>
      )}
      </div>
    </div>
  );
}

export default function PaymentsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <PaymentsPageInner />
    </Suspense>
  );
}
