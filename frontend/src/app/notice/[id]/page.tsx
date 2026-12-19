'use client';

import { useEffect, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import { api, type PublicInfo, type PublicNotice } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { fmtDateBn, toBn } from '@/lib/utils';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';

// Public notice letter — opened from the "PDF ডাউনলোড" button on the board.
// This is a print-optimized official letterhead; the user saves it as a PDF
// with the browser's print-to-PDF (Print → Save as PDF). That keeps Bengali
// conjuncts correct — no JS PDF library is used. The backend only serves
// this page's notice when it is active AND downloadable.
export default function NoticePrintPage({ params }: { params: { id: string } }) {
  const noticeId = parseInt(params.id, 10);
  const { t } = useLang();
  const identity = useInstitutionIdentity();
  const [n, setN] = useState<PublicNotice | null>(null);
  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (Number.isNaN(noticeId)) {
      setErr(t('নোটিশ পাওয়া যায়নি।'));
      return;
    }
    api.publicNotice(noticeId).then((r) => {
      if (r.ok) setN(r.data);
      else setErr(r.error || t('নোটিশ পাওয়া যায়নি।'));
    });
    api.publicInfo().then((r) => {
      if (r.ok) setInfo(r.data);
    });
  }, [noticeId]);

  const instituteName = info?.instituteName || '—';
  const address = info?.address || '—';
  const phone = info?.phone || '—';
  const email = info?.email || '—';

  return (
    <div style={{ padding: 20, background: 'var(--page)' }}>
      <div className="no-print" style={{ maxWidth: 760, margin: '0 auto 14px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn" onClick={() => window.print()}>
          {t('প্রিন্ট / PDF ডাউনলোড')}
        </button>
        <button className="btn secondary" onClick={() => window.close()}>
          {t('বন্ধ করুন')}
        </button>
      </div>
      {err && (
        <div className="err no-print" style={{ maxWidth: 760, margin: '0 auto' }}>{err}</div>
      )}
      {n && (
        <div className="print-area">
          <div className="notice-letter">
            <div className="notice-letter-head">
              <InstitutionLogo />
              <div>
                <b>{instituteName}</b>
                {identity.known && !identity.isCustomer && <small>{t('আদর্শ কোচিং বিভাগ')}</small>}
                <small>{address} | {t('ফোন')}: {phone} | {email}</small>
              </div>
            </div>
            <hr className="notice-letter-rule" />
            <div className="notice-letter-meta">
              <span>{t('নোটিশ নং {no}', { no: toBn(String(n.id).padStart(2, '0')) })}</span>
              <span>{t('তারিখ')}: {n.date ? fmtDateBn(n.date) || n.date : ''}</span>
            </div>
            <h1>{n.title}</h1>
            <div className="notice-letter-body">{n.body}</div>
            <div className="notice-letter-sign">
              <div>{t('আদেশক্রমে')}</div>
              <div style={{ marginTop: 36 }}>
                <span className="sig-line">{identity.isCustomer || !identity.known ? '\u00a0' : t('মোঃ রাকিবুল ইসলাম')}</span>
              </div>
              <div>{t('পরিচালক')}</div>
              <div>{instituteName}{identity.isCustomer ? '' : ' (QAP)'}</div>
            </div>
          </div>
        </div>
      )}
      {!n && !err && <p style={{ textAlign: 'center' }}>{t('লোড হচ্ছে…')}</p>}
    </div>
  );
}
