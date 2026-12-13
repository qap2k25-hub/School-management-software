'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, type PendingFee, type Student } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { adminDivisionByKey } from '@/lib/divisions';
import { monthInput, money, toBn } from '@/lib/utils';

function DuesPageInner() {
  const { t } = useLang();
  const fmt = useFmt();
  // Division scope (Phase 1, 2026-12-04): ?division=<key> shows only that
  // division's dues. PendingFee carries the student row, so the program is
  // joined from the students list. Without the param, behaves as before.
  const division = adminDivisionByKey(useSearchParams().get('division'));
  const [month, setMonth] = useState(monthInput());
  const [list, setList] = useState<PendingFee[]>([]);
  const [err, setErr] = useState('');
  const [progByRow, setProgByRow] = useState<Map<number, string>>(new Map());
  const [studentsLoaded, setStudentsLoaded] = useState(false);

  useEffect(() => {
    api.dues(month).then((r) => {
      if (r.ok) setList(r.data);
      else setErr(r.error);
    });
  }, [month]);

  useEffect(() => {
    if (!division) return;
    api.get<Student[]>('/api/students').then((r) => {
      if (r.ok) setProgByRow(new Map(r.data.map((s) => [s.row, s.program])));
      setStudentsLoaded(true);
    });
  }, [division]);

  // Until the student map arrives, a scoped view shows nothing rather than
  // briefly leaking other divisions' dues.
  const ready = !division || studentsLoaded;
  const shown = division ? list.filter((p) => progByRow.get(p.row) === division.program) : list;

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('বকেয়া তালিকা')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err">{err}</div>}
      <div className="row">
        <div>
          <label>{t('মাস')}</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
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
                  <th>{t('নাম')}</th>
                  <th>{t('শ্রেণি')}</th>
                  <th>{t('রোল')}</th>
                  <th>{t('মোবাইল')}</th>
                  <th>{t('মাসিক ফি')}</th>
                  <th>{t('বকেয়া')}</th>
                  <th>{t('পরিশোধিত পর্যন্ত')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.row}>
                    <td>{p.name}</td>
                    <td>{fmt.className(p.className)}</td>
                    <td>{fmt.num(p.roll)}</td>
                    <td>{p.mobile}</td>
                    <td>{fmt.money(p.monthlyFee)}</td>
                    <td>{fmt.money(p.due)}</td>
                    <td>{p.paidThrough || '-'}</td>
                    <td>
                      <Link
                        className="btn small"
                        href={division ? `/collect?studentRow=${p.row}&division=${division.key}` : `/collect?studentRow=${p.row}`}
                      >
                        {t('আদায়')}
                      </Link>{' '}
                      <Link className="btn small secondary" href={`/students/${p.row}`}>
                        {t('লেজার')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <EmptyState kind="dues">{t('এই মাসে কোনো বকেয়া নেই।')}</EmptyState>}
          </>
        )}
      </div>
    </div>
  );
}

export default function DuesPage() {
  const { t } = useLang();
  const fmt = useFmt();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <DuesPageInner />
    </Suspense>
  );
}
