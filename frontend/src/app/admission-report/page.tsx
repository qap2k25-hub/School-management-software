'use client';

// Admission Report (Rakibul, 2026-12-13): admission statistics for the
// selected division, under the Admission Management menu group. Data
// comes from the bootstrap student list (already division-filterable
// by program) and the division's DB class list — no new backend.
// Blank program = legacy coaching student (same rule as the backend).
import { useBootstrap } from '@/components/BootstrapProvider';
import { useLang, useFmt } from '@/lib/i18n';
import { adminDivisionByKey } from '@/lib/divisions';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';

export default function AdmissionReportPage() {
  const { bootstrap } = useBootstrap();
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const division = adminDivisionByKey(divisionKey);
  const { classes, labelBn } = useDivisionClasses(divisionKey);

  if (!bootstrap || !division) return <p>{t('লোড হচ্ছে…')}</p>;

  const students = bootstrap.students.filter(
    (s) => s.program === division.program || (!s.program && division.key === 'coaching'),
  );
  const active = students.filter((s) => s.status === 'সক্রিয়');
  const inactive = students.filter((s) => s.status !== 'সক্রিয়');

  // Current session year from Settings (শিক্ষাবর্ষ); fall back to the
  // calendar year when it is not a plain year value.
  const sessionYear =
    parseInt(String(bootstrap.settings.session || ''), 10) || new Date().getFullYear();
  const admittedInSession = students.filter(
    (s) => s.admissionDate && s.admissionDate.startsWith(`${sessionYear}-`),
  );

  // Class-wise counts in DB class order; any class present on students
  // but missing from the DB list (legacy data) is appended so no
  // student silently disappears from the report.
  const classNames = classes.map((c) => c.name);
  for (const s of students) {
    if (s.className && !classNames.includes(s.className)) classNames.push(s.className);
  }
  const byClass = classNames.map((name) => {
    const inClass = students.filter((s) => s.className === name);
    return {
      name,
      total: inClass.length,
      active: inClass.filter((s) => s.status === 'সক্রিয়').length,
      inactive: inClass.filter((s) => s.status !== 'সক্রিয়').length,
    };
  });

  // Month-wise admissions within the session year (January–December).
  const byMonth = Array.from({ length: 12 }, (_, m) => ({
    month: m,
    count: admittedInSession.filter(
      (s) => parseInt(s.admissionDate.slice(5, 7), 10) === m + 1,
    ).length,
  }));

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('ভর্তি প্রতিবেদন')} — {t(division.label)}
      </h1>
      <div className="cards">
        <div className="card">
          <h3>{t('মোট ভর্তি')}</h3>
          <div className="big">{fmt.num(students.length)}</div>
        </div>
        <div className="card">
          <h3>{t('সক্রিয়')}</h3>
          <div className="big">{fmt.num(active.length)}</div>
        </div>
        <div className="card">
          <h3>{t('নিষ্ক্রিয়')}</h3>
          <div className="big">{fmt.num(inactive.length)}</div>
        </div>
        <div className="card">
          <h3>
            {t('এই বছরে ভর্তি')} ({fmt.num(sessionYear)})
          </h3>
          <div className="big">{fmt.num(admittedInSession.length)}</div>
        </div>
      </div>
      {students.length === 0 ? (
        <div className="panel">
          <p>{t('কোনো ছাত্র পাওয়া যায়নি।')}</p>
        </div>
      ) : (
        <>
          <div className="panel">
            <h2>{t('শ্রেণিভিত্তিক ভর্তি')}</h2>
            <table>
              <thead>
                <tr>
                  <th>{t('শ্রেণি')}</th>
                  <th>{t('মোট ভর্তি')}</th>
                  <th>{t('সক্রিয়')}</th>
                  <th>{t('নিষ্ক্রিয়')}</th>
                </tr>
              </thead>
              <tbody>
                {byClass.map((c) => (
                  <tr key={c.name}>
                    <td>{fmt.classLabel(c.name, labelBn(c.name))}</td>
                    <td>{fmt.num(c.total)}</td>
                    <td>{fmt.num(c.active)}</td>
                    <td>{fmt.num(c.inactive)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel">
            <h2>
              {t('মাসভিত্তিক ভর্তি')} ({fmt.num(sessionYear)})
            </h2>
            <table>
              <thead>
                <tr>
                  <th>{t('মাস')}</th>
                  <th>{t('ভর্তির সংখ্যা')}</th>
                </tr>
              </thead>
              <tbody>
                {byMonth.map((m) => (
                  <tr key={m.month}>
                    <td>{fmt.monthName(m.month)}</td>
                    <td>{fmt.num(m.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
