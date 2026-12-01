'use client';

import { useEffect, useState } from 'react';
import { api, type ReceiptData } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import Receipt from '@/components/Receipt';

export default function ReceiptPage({ params }: { params: { no: string } }) {
  const receiptNo = params.no;
  const { t } = useLang();
  const [r, setR] = useState<ReceiptData | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!receiptNo) return;
    api.get<ReceiptData>('/api/receipt/' + encodeURIComponent(receiptNo)).then((x) => {
      if (x.ok) setR(x.data);
      else setErr(x.error);
    });
  }, [receiptNo]);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ফি রশিদ {no}', { no: receiptNo ? '— ' + receiptNo : '' })}</h1>
      {err && <div className="err">{err}</div>}
      <div className="no-print" style={{ marginBottom: 10 }}>
        <button className="btn" onClick={() => window.print()}>
          {t('প্রিন্ট / PDF ডাউনলোড')}
        </button>
      </div>
      {r ? <Receipt receipt={r} /> : <p>{t('লোড হচ্ছে…')}</p>}
      <p className="muted no-print">{t('প্রিন্ট করলে শুধু রশিদটিই ছাপা হবে (A4 ল্যান্ডস্কেপ, দুটি কপি পাশাপাশি)।')}</p>
    </div>
  );
}
