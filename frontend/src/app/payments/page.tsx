'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type PaymentRow } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { money } from '@/lib/utils';

export default function PaymentsPage() {
  const { bootstrap } = useBootstrap();
  const { t, lang } = useLang();
  const [month, setMonth] = useState('');
  const [cls, setCls] = useState('');
  const [head, setHead] = useState('');
  const [list, setList] = useState<PaymentRow[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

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
      <h1 style={{ fontSize: 19 }}>{t('আদায়ের ইতিহাস')}</h1>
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
            {list.map((p) => (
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
        {!list.length && <EmptyState kind="payments">{t('কোনো আদায় পাওয়া যায়নি।')}</EmptyState>}
      </div>
    </div>
  );
}
