'use client';

import { useEffect, useRef, useState } from 'react';
import { api, type ReceiptData } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import Receipt from '@/components/Receipt';

export default function ReceiptPage({ params }: { params: { no: string } }) {
  const receiptNo = params.no;
  const { t } = useLang();
  const [r, setR] = useState<ReceiptData | null>(null);
  const [err, setErr] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfErr, setPdfErr] = useState('');
  const receiptRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!receiptNo) return;
    api.get<ReceiptData>('/api/receipt/' + encodeURIComponent(receiptNo)).then((x) => {
      if (x.ok) setR(x.data);
      else setErr(x.error);
    });
  }, [receiptNo]);

  // Real PDF download (2026-12-08): capture exactly what this viewer sees
  // on screen — Student Copy only for a student session, both copies for an
  // admin — and save it as one A4 landscape PDF. Client-side only
  // (html2canvas + jsPDF, loaded on demand): the browser's own text
  // rendering keeps Bengali conjuncts correct, and no server PDF engine is
  // needed. The Print button stays as it was.
  const downloadPdf = async () => {
    const el = receiptRef.current?.querySelector('.receipt-area') as HTMLElement | null;
    if (!el || !r) return;
    setPdfBusy(true);
    setPdfErr('');
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false });
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pageW = 297;
      const pageH = 210;
      const imgW = pageW;
      const imgH = (canvas.height * imgW) / canvas.width;
      if (imgH <= pageH) {
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, (pageH - imgH) / 2, imgW, imgH);
      } else {
        const h = pageH;
        const w = (canvas.width * h) / canvas.height;
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageW - w) / 2, 0, w, h);
      }
      pdf.save(`Receipt-${receiptNo}.pdf`);
    } catch {
      setPdfErr(t('PDF ডাউনলোড করা যায়নি। আবার চেষ্টা করুন।'));
    }
    setPdfBusy(false);
  };

  return (
    <div>
      <h1 className="no-print" style={{ fontSize: 19 }}>{t('ফি রশিদ {no}', { no: receiptNo ? '— ' + receiptNo : '' })}</h1>
      {err && <div className="err no-print">{err}</div>}
      <div className="no-print" style={{ marginBottom: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn" onClick={() => window.print()}>
          {t('প্রিন্ট')}
        </button>
        <button className="btn secondary" onClick={downloadPdf} disabled={!r || pdfBusy}>
          {pdfBusy ? t('ডাউনলোড হচ্ছে…') : t('PDF ডাউনলোড')}
        </button>
      </div>
      {pdfErr && <div className="err no-print">{pdfErr}</div>}
      <div ref={receiptRef}>{r ? <Receipt receipt={r} /> : <p>{t('লোড হচ্ছে…')}</p>}</div>
      <p className="muted no-print">
        {r && r.viewer === 'student'
          ? t('PDF ডাউনলোড বোতামে চাপলে শুধু Student Copy-এর PDF নামবে (A4 ল্যান্ডস্কেপ)।')
          : t('PDF ডাউনলোড বোতামে চাপলে দুটি কপির PDF নামবে (A4 ল্যান্ডস্কেপ)।')}
      </p>
    </div>
  );
}
