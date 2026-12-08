'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, type PaymentRow, type Student } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { adminDivisionByKey } from '@/lib/divisions';
import { money } from '@/lib/utils';

function PaymentsPageInner() {
  const { bootstrap } = useBootstrap();
  const { t, lang } = useLang();
  // Division scope (Phase 1, 2026-12-04): ?division=<key> shows only that
  // division's payments. PaymentRow carries no program, so the student's
  // program is joined from the students list — exact (name, class, roll)
  // first, falling back to (name, roll) for students promoted since the
  // payment (class changed). Without the param, behaves exactly as before.
  const division = adminDivisionByKey(useSearchParams().get('division'));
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
            {(bootstrap?.classes || []).map((c) => (
              <option key={c} value={c}>
                {c}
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
                {shown.map((p) => (
              <tr key={p.row}>
                <td>{p.receiptNo}</td>
                <td>{p.date}</td>
                <td>{p.studentName}</td>
                <td>{p.className}</td>
                <td>{p.month}</td>
                <td>{p.head}</td>
                <td>{money(p.amount)}</td>
                <td>{p.method}</td>
                <td>{lang === 'en' ? (p.status === 'বাতিল' ? 'Void' : 'Active') : p.status || 'সক্রিয়'}</td>
                <td>
                  <Link className="btn small secondary" href={`/receipt/${p.receiptNo}`}>
                    {t('রশিদ')}
                  </Link>{' '}
                  {p.status !== 'বাতিল' && (
                    <button className="btn small danger" onClick={() => voidPay(p.receiptNo)}>
                      {t('বাতিল করুন')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <EmptyState kind="payments">{t('কোনো আদায় পাওয়া যায়নি।')}</EmptyState>}
        </>
      )}
      </div>
    </div>
  );
}

export default function PaymentsPage() {
  const { t } = useLang();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <PaymentsPageInner />
    </Suspense>
  );
}
