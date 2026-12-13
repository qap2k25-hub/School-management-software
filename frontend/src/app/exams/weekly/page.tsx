'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type Exam } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn, toBn } from '@/lib/utils';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';
import { examStatusBn, examTitle, fmtPublishAtBn, publishStatusBn } from '@/lib/exams';

// Weekly exams on/off (Result system Phase 2, 2026-12-09).
// The admin's switch to cancel a week's weekly exam: disabling hides it
// from students and rejects new marks; re-enabling restores it.
export default function WeeklyExamsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [fClass, setFClass] = useState<string>('');
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const load = async () => {
    setErr('');
    setLoading(true);
    const r = await api.listExams({ type: 'weekly', className: fClass || undefined });
    setLoading(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setExams(r.data);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fClass]);

  const toggle = async (e: Exam) => {
    setErr('');
    setMsg('');
    setTogglingId(e.id);
    const r = await api.toggleExam(e.id);
    setTogglingId(null);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(
      r.data.status === 'active'
        ? t('পরীক্ষাটি চালু করা হয়েছে।')
        : t('পরীক্ষাটি বন্ধ করা হয়েছে — শিক্ষার্থীরা আর দেখতে পাবে না, নতুন নম্বরও দেওয়া যাবে না।'),
    );
    load();
  };

  const chip = (active: boolean, onClick: () => void, label: string) => (
    <button
      key={label}
      type="button"
      className={active ? 'btn small' : 'btn small secondary'}
      onClick={onClick}
      style={{ margin: '0 6px 6px 0' }}
    >
      {label}
    </button>
  );

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('সাপ্তাহিক পরীক্ষা চালু/বন্ধ')}</h1>
      <p className="muted">
        {t('কোনো সপ্তাহের সাপ্তাহিক পরীক্ষা বাতিল করতে এখান থেকে বন্ধ করুন। বন্ধ পরীক্ষা শিক্ষার্থীদের কাছে দেখায় না এবং তাতে নতুন নম্বর দেওয়া যায় না। আবার চালু করলে আগের মতো দেখাবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}

      <div className="panel">
        <label>{t('শ্রেণি')}</label>
        <div>
          {chip(fClass === '', () => setFClass(''), t('সব শ্রেণি'))}
          {classNames.map((c) => chip(fClass === c, () => setFClass(c), fmt.classLabel(c, labelBn(c))))}
        </div>
      </div>

      <div className="panel">
        {loading ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : exams.length === 0 ? (
          <p className="muted">
            {t('কোনো সাপ্তাহিক পরীক্ষা পাওয়া যায়নি।')}{' '}
            <Link href="/exams">{t('পরীক্ষার তালিকা থেকে নতুন সাপ্তাহিক পরীক্ষা তৈরি করুন।')}</Link>
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('পরীক্ষা')}</th>
                <th>{t('তারিখ')}</th>
                <th>{t('বিষয়')}</th>
                <th>{t('প্রকাশ')}</th>
                <th>{t('অবস্থা')}</th>
                <th>{t('কাজ')}</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((e) => (
                <tr key={e.id}>
                  <td>
                    <b>{examTitle(e, fmt.lang)}</b>
                    <br />
                    <span className="muted">{e.name}</span>
                  </td>
                  <td>{e.examDate ? fmt.date(e.examDate) : '—'}</td>
                  <td>{e.subjects.map((s) => `${s.subject} (${fmt.num(s.fullMarks)})`).join(', ')}</td>
                  <td>
                    <span className="badge">{publishStatusBn(e.publishStatus, fmt.lang)}</span>
                    {e.publishStatus === 'scheduled' && e.publishAt && (
                      <>
                        <br />
                        <span className="muted">{fmtPublishAtBn(e.publishAt, fmt.lang)}</span>
                      </>
                    )}
                  </td>
                  <td>
                    <span className="badge">{examStatusBn(e.status, fmt.lang)}</span>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className={e.status === 'active' ? 'btn small secondary' : 'btn small'}
                      disabled={togglingId === e.id}
                      onClick={() => toggle(e)}
                    >
                      {e.status === 'active' ? t('বন্ধ করুন') : t('চালু করুন')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
