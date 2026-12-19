'use client';

import { Suspense, useEffect, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api, type DashboardData } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { EmptyState, HeroDecor } from '@/components/graphics';
import { ADMIN_DIVISIONS, adminDivisionByKey, type DivisionKey } from '@/lib/divisions';
import { useDivisionSwitches, fallbackDivision } from '@/lib/divisionSwitches';
import { useLang, useFmt } from '@/lib/i18n';
import { monthInput, money, toBn } from '@/lib/utils';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';

const icStudents = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
    <circle cx="17" cy="9" r="2.8" />
    <path d="M15.8 14.3c2.2.4 3.8 1.9 4.2 4.7" />
  </svg>
);

const icTeacher = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5.5 19c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" />
  </svg>
);

const icCollected = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2.5" y="7" width="19" height="10" rx="2" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M6 9.6h.01M18 14.4h.01" />
  </svg>
);

const icDue = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4 2.8 19.5h18.4L12 4z" />
    <path d="M12 10v4" />
    <path d="M12 17.2h.01" />
  </svg>
);

export default function DashboardPage() {
  const { t } = useLang();
  const fmt = useFmt();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <DashboardInner />
    </Suspense>
  );
}

function DashboardInner() {
  const { t } = useLang();
  const identity = useInstitutionIdentity();
  const fmt = useFmt();
  const { bootstrap } = useBootstrap();
  const [month, setMonth] = useState(monthInput());
  const [d, setD] = useState<DashboardData | null>(null);
  const [err, setErr] = useState('');
  // Per-division dashboard (2026-12-13): the selected division comes
  // from ?division= exactly like the sidebar (Shell.tsx); if that
  // division is switched OFF in the owner panel, fall back the same
  // way Shell does (madrasa/core first). Numbers refetch whenever the
  // effective division changes.
  const paramDivision = adminDivisionByKey(useSearchParams().get('division'));
  const { switches: divisionSwitches } = useDivisionSwitches();
  const currentDivision: DivisionKey = paramDivision?.key ?? 'coaching';
  const effectiveDivision: DivisionKey = divisionSwitches[currentDivision]
    ? currentDivision
    : fallbackDivision(divisionSwitches, ADMIN_DIVISIONS.map((x) => x.key)) ?? currentDivision;
  const divisionLabel = ADMIN_DIVISIONS.find((x) => x.key === effectiveDivision)?.label ?? '';

  useEffect(() => {
    let cancelled = false;
    api.dashboard(month, effectiveDivision).then((r) => {
      if (cancelled) return;
      if (r.ok) setD(r.data);
      else setErr(r.error);
    });
    return () => { cancelled = true; };
  }, [month, effectiveDivision]);

  if (!d) return <p>{t('লোড হচ্ছে…')}</p>;
  const max = Math.max(1, ...(d.feeByMonth || []).map((x) => x.collected + x.pending));

  return (
    <div className="dashboard">
      {err && <div className="err">{err}</div>}
      <div className="dash-hero">
        <div className="dash-hero-brand">
          <InstitutionLogo />
          <div>
            <div className="dash-hero-name">
              {bootstrap?.settings?.instituteName || '—'}
            </div>
            <div className="dash-hero-sub">
              {bootstrap?.settings?.address || '—'}
              {divisionLabel ? ` · ${t(divisionLabel)}` : ''}
            </div>
            <div className="dash-hero-en">{bootstrap?.settings?.instituteNameEn ? bootstrap.settings.instituteNameEn + (identity.isCustomer ? '' : ' (QAP)') : ''}</div>
          </div>
        </div>
        <div className="dash-hero-decor" aria-hidden="true">
          <HeroDecor />
        </div>
        <div className="dash-month dash-hero-month">
          <label>{t('মাস')}</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      <div className="cards">
        <div className="card stat">
          <div className="stat-head">
            <span className="stat-ic ic-navy" aria-hidden="true">
              {icStudents}
            </span>
            <h3>{t('মোট ছাত্র')}</h3>
          </div>
          <div className="big">{fmt.num(d.activeStudents)}</div>
          <div className="muted">{t('সক্রিয় / মোট {n}', { n: fmt.num(d.totalStudents) })}</div>
        </div>
        <div className="card stat">
          <div className="stat-head">
            <span className="stat-ic ic-teal" aria-hidden="true">
              {icTeacher}
            </span>
            <h3>{t('মোট শিক্ষক')}</h3>
          </div>
          <div className="big">{fmt.num(d.totalTeachers)}</div>
          <div className="muted">&nbsp;</div>
        </div>
        <div className="card stat">
          <div className="stat-head">
            <span className="stat-ic ic-green" aria-hidden="true">
              {icCollected}
            </span>
            <h3>{t('এই মাসের আদায়')}</h3>
          </div>
          <div className="big">{fmt.money(d.collected)}</div>
          <div className="muted">{t('প্রত্যাশিত {n}', { n: fmt.money(d.expected) })}</div>
        </div>
        <div className="card stat">
          <div className="stat-head">
            <span className="stat-ic ic-amber" aria-hidden="true">
              {icDue}
            </span>
            <h3>{t('মোট বকেয়া')}</h3>
          </div>
          <div className="big">{fmt.money(d.totalDueAmount)}</div>
          <div className="muted">{t('বকেয়া ছাত্র {n} জন', { n: fmt.num(d.dueCount) })}</div>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head">
          <h2>{t('মাসিক ফি আদায় (১২ মাস)')}</h2>
          <div className="chart-legend">
            <span className="legend-item">
              <i className="legend-dot dot-collected" />
              {t('আদায়')}
            </span>
            <span className="legend-item">
              <i className="legend-dot dot-pending" />
              {t('বকেয়া')}
            </span>
          </div>
        </div>
        <div className="bar-chart">
          {(d.feeByMonth || []).map((x) => {
            const total = x.collected + x.pending;
            const h = total > 0 ? Math.max(4, (total / max) * 110) : 3;
            const cp = total > 0 ? (x.collected / total) * 100 : 0;
            const pp = total > 0 ? (x.pending / total) * 100 : 0;
            return (
              <div
                className="bar"
                key={x.month}
                title={t('আদায় {c} / বকেয়া {p}', { c: fmt.num(x.collected), p: fmt.num(x.pending) })}
              >
                <div className="fill-stack" style={{ height: h + 'px' }}>
                  {total === 0 ? (
                    <div className="seg seg-empty" />
                  ) : (
                    <>
                      {pp > 0 && <div className="seg seg-pending" style={{ height: pp + '%' }} />}
                      {cp > 0 && <div className="seg seg-collected" style={{ height: cp + '%' }} />}
                    </>
                  )}
                </div>
                <div className="lbl bar-lbl">{fmt.month(x.month)}</div>
                <div className="lbl bar-val">{fmt.num(x.collected)}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid2">
        <div className="panel">
          <h2>{t('শ্রেণিভিত্তিক আদায়')}</h2>
          <table>
            <thead>
              <tr>
                <th>{t('শ্রেণি')}</th>
                <th>{t('ছাত্র')}</th>
                <th>{t('আদায়')}</th>
              </tr>
            </thead>
            <tbody>
              {(d.classPerformance || []).map((c) => (
                <tr key={c.className}>
                  <td>{fmt.className(c.className)}</td>
                  <td>{fmt.num(c.students)}</td>
                  <td>{fmt.money(c.collected)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel">
          <h2>{t('বকেয়া ফি')}</h2>
          <table>
            <thead>
              <tr>
                <th>{t('নাম')}</th>
                <th>{t('শ্রেণি')}</th>
                <th>{t('বকেয়া')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(d.pendingFees || []).map((p) => (
                <tr key={p.row}>
                  <td>{p.name}</td>
                  <td>{fmt.className(p.className)}</td>
                  <td>{fmt.money(p.due)}</td>
                  <td>
                    <Link className="btn small" href={`/collect?studentRow=${p.row}`}>
                      {t('আদায়')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!(d.pendingFees || []).length && (
            <EmptyState kind="dues">{t('কোনো বকেয়া নেই।')}</EmptyState>
          )}
        </div>
      </div>
      <div className="panel">
        <h2>{t('সাম্প্রতিক আদায়')}</h2>
        <table>
          <thead>
            <tr>
              <th>{t('রশিদ')}</th>
              <th>{t('তারিখ')}</th>
              <th>{t('ছাত্র')}</th>
              <th>{t('মাস')}</th>
              <th>{t('টাকা')}</th>
              <th>{t('মাধ্যম')}</th>
            </tr>
          </thead>
          <tbody>
            {(d.recentPayments || []).map((p) => (
              <tr key={p.receiptNo}>
                <td>
                  <Link className="btn small secondary" href={`/receipt/${p.receiptNo}`}>
                    {p.receiptNo}
                  </Link>
                </td>
                <td>{fmt.date(p.date)}</td>
                <td>
                  {p.studentName} ({fmt.className(p.className)})
                </td>
                <td>{fmt.month(p.month)}</td>
                <td>{fmt.money(p.amount)}</td>
                <td>{fmt.method(p.method)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
