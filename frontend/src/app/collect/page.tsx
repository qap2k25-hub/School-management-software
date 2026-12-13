'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, type LedgerData, type ReceiptData, type Student } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { useLang, useFmt } from '@/lib/i18n';
import { adminDivisionByKey } from '@/lib/divisions';
import Ledger from '@/components/Ledger';
import CollectForm from '@/components/CollectForm';
import Receipt from '@/components/Receipt';
import { toBn } from '@/lib/utils';

function CollectFeeInner() {
  const searchParams = useSearchParams();
  const presetRow = searchParams.get('studentRow');
  // Division scope (Phase 1, 2026-12-04): ?division=<key> shows only that
  // division's students. Without the param, behaves exactly as before.
  const division = adminDivisionByKey(searchParams.get('division'));
  const { bootstrap } = useBootstrap();
  const { t } = useLang();
  const fmt = useFmt();
  const [q, setQ] = useState('');
  const [list, setList] = useState<Student[]>([]);
  const [sel, setSel] = useState<Student | null>(null);
  const [ledger, setLedger] = useState<LedgerData | null>(null);
  const [preset, setPreset] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [err, setErr] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfErr, setPdfErr] = useState('');
  const receiptRef = useRef<HTMLDivElement | null>(null);

  const search = async (v: string) => {
    const r = await api.get<Student[]>('/api/students?q=' + encodeURIComponent(v || ''));
    if (r.ok) setList(division ? r.data.filter((s) => s.program === division.program) : r.data);
  };

  const pick = async (s: Student) => {
    // A division-scoped page never selects a student from another division
    // (e.g. a stale preset link).
    if (division && s.program !== division.program) return;
    setSel(s);
    setReceipt(null);
    setPreset(null);
    const r = await api.get<LedgerData>('/api/ledger/' + s.row);
    if (r.ok) setLedger(r.data);
    else setErr(r.error);
  };

  // Real PDF download (2026-12-08): the iPhone in-app browser (WKWebView)
  // does not implement window.print(), so the "প্রিন্ট / PDF" button does
  // nothing there. This button gives a working alternative on the same
  // page — same pattern as the receipt page: capture exactly what is shown
  // (both copies, admin-only page) and save one A5 landscape PDF.
  const downloadPdf = async () => {
    const el = receiptRef.current?.querySelector('.receipt-area') as HTMLElement | null;
    if (!el || !receipt) return;
    setPdfBusy(true);
    setPdfErr('');
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false });
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
      const pageW = 210;
      const pageH = 148;
      const imgW = pageW;
      const imgH = (canvas.height * imgW) / canvas.width;
      if (imgH <= pageH) {
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, (pageH - imgH) / 2, imgW, imgH);
      } else {
        const h = pageH;
        const w = (canvas.width * h) / canvas.height;
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (pageW - w) / 2, 0, w, h);
      }
      pdf.save(`Receipt-${receipt.receiptNo}.pdf`);
    } catch {
      setPdfErr(t('PDF ডাউনলোড করা যায়নি। আবার চেষ্টা করুন।'));
    }
    setPdfBusy(false);
  };

  useEffect(() => {
    search('');
    if (presetRow) {
      api.get<{ student: Student }>('/api/students/' + presetRow).then((r) => {
        if (r.ok) pick(r.data.student);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetRow]);

  return (
    <div>
      <h1 className="no-print" style={{ fontSize: 19 }}>
        {t('ফি আদায়')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err no-print">{err}</div>}
      <div className="panel no-print">
        <label>{t('ছাত্র খুঁজুন')}</label>
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            search(e.target.value);
          }}
          placeholder={t('নাম বা রোল লিখুন')}
        />
        <div style={{ marginTop: 8 }}>
          {list.slice(0, 8).map((s) => (
            <button key={s.row} className="btn small secondary" style={{ margin: '2px' }} onClick={() => pick(s)}>
              {s.name} — {fmt.className(s.className)}, {t('রোল')} {fmt.num(s.roll)}
            </button>
          ))}
        </div>
      </div>
      {sel && (
        <div className="panel no-print">
          <h2>
            {sel.name} ({sel.className}, {t('রোল')} {fmt.num(sel.roll)}) — {sel.uniqueId}
          </h2>
          <Ledger ledger={ledger} onCollect={(m) => setPreset(m)} />
        </div>
      )}
      {sel && (
        <div className="no-print">
          <CollectForm
            key={preset || 'all'}
            student={sel}
            ledger={ledger}
            presetMonth={preset}
            feeCategories={(bootstrap?.feeCategories || []).map((c) => c.name)}
            onDone={(data) => {
              setReceipt(data.receipt);
              api.get<LedgerData>('/api/ledger/' + sel.row).then((r) => {
                if (r.ok) setLedger(r.data);
              });
            }}
          />
        </div>
      )}
      {receipt && (
        <div className="panel">
          <h2 className="no-print">
            {t('রশিদ')} — {receipt.receiptNo}
          </h2>
          <div ref={receiptRef}>
            <Receipt receipt={receipt} />
          </div>
          <div className="no-print" style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => window.print()}>
              {t('প্রিন্ট / PDF')}
            </button>
            <button className="btn secondary" onClick={downloadPdf} disabled={pdfBusy}>
              {pdfBusy ? t('ডাউনলোড হচ্ছে…') : t('PDF ডাউনলোড')}
            </button>
          </div>
          {pdfErr && <div className="err no-print">{pdfErr}</div>}
          <p className="muted no-print" style={{ marginTop: 8 }}>
            {t('ফোনে প্রিন্ট বোতামে চাপলে কিছু না হলে PDF ডাউনলোড বোতামে চাপুন — দুটি কপির PDF (A5 ল্যান্ডস্কেপ) নামবে, সেটা খুলে প্রিন্ট করুন। কম্পিউটারে প্রিন্ট ডায়ালগে Orientation → Landscape বাছুন, তারপর Save as PDF করুন — রশিদটি এক পাতায় (A4 ল্যান্ডস্কেপ, দুটি কপি পাশাপাশি) ছাপা হবে।')}
          </p>
        </div>
      )}
    </div>
  );
}

export default function CollectFeePage() {
  const { t } = useLang();
  const fmt = useFmt();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <CollectFeeInner />
    </Suspense>
  );
}
