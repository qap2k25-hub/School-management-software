'use client';

import { useEffect, useState } from 'react';
import { api, type MonthlyDiscount } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { useLang, useFmt } from '@/lib/i18n';
import { monthInput, monthLabelBn, toBn } from '@/lib/utils';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';

// Monthly special discount (2026-12-08, approved mockup v4 part 5): e.g.
// "এ মাসে টিউশন ফি ২০% মওকুফ সবার জন্য". One row = one month + one
// class ('ALL' = সব শ্রেণি) + one fee type + a percent; applies to that
// month ONLY. Super Admin only (the backend also returns 403).
const FEE_TYPES = [
  { key: 'tuition', label: 'টিউশন' },
  { key: 'exam', label: 'পরীক্ষা' },
  { key: 'sheet', label: 'শীট' },
  { key: 'all', label: 'সব' },
] as const;

const feeTypeBn = (k: string) =>
  k === 'tuition' ? 'টিউশন ফি' : k === 'exam' ? 'পরীক্ষার ফি' : k === 'sheet' ? 'শীট ফি' : 'সব ফি';

export default function FeeDiscountsPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [list, setList] = useState<MonthlyDiscount[]>([]);
  const [month, setMonth] = useState(monthInput());
  const [className, setClassName] = useState('ALL');
  const [feeType, setFeeType] = useState('tuition');
  const [percent, setPercent] = useState(20);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await api.listFeeDiscounts(divisionKey);
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    if (!authLoading && user?.role === 'SUPER_ADMIN') load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, divisionKey]);

  const save = async () => {
    setErr('');
    setMsg('');
    setBusy(true);
    const r = await api.saveFeeDiscount({ division: divisionKey, month, className, feeType, percent: Number(percent) });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ছাড় সংরক্ষিত হয়েছে — {month} মাসের জন্য।', { month: fmt.month(month) }));
    load();
  };

  const close = async (d: MonthlyDiscount) => {
    if (!confirm(t('এই ছাড়টি বন্ধ করবেন?'))) return;
    const r = await api.deleteFeeDiscount(d.id);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ছাড় বন্ধ হয়েছে।'));
    load();
  };

  if (authLoading) return <p>{t('লোড হচ্ছে…')}</p>;

  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <div>
        <h1 style={{ fontSize: 19 }}>{t('মাসিক ছাড়')}</h1>
        <div className="err">{t('এই পাতা দেখার অনুমতি নেই।')}</div>
      </div>
    );
  }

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
      <h1 style={{ fontSize: 19 }}>{t('মাসিক বিশেষ ছাড়')}</h1>
      <p className="muted">
        {t('কোনো মাসে, কোনো শ্রেণির জন্য, কোনো ফি-তে ছাড় — শুধু ওই মাসের জন্যই প্রযোজ্য হবে। ছাত্রের ফি-দিন পাতায় ছাড়ের ট্যাগ দেখাবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}
      <div className="panel">
        <div>
          <label>{t('মাস')}</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        <div style={{ marginTop: 10 }}>
          <label>{t('শ্রেণি')}</label>
          <div>
            {chip(className === 'ALL', () => setClassName('ALL'), t('সব শ্রেণি'))}
            {classNames.map((c) => chip(className === c, () => setClassName(c), fmt.classLabel(c, labelBn(c))))}
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          <label>{t('কোন ফি-তে ছাড়')}</label>
          <div>
            {FEE_TYPES.map((f) => chip(feeType === f.key, () => setFeeType(f.key), t(f.label)))}
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          <label>{t('ছাড়ের শতাংশ (%)')}</label>
          <input
            type="number"
            min={1}
            max={100}
            value={percent}
            onChange={(e) => setPercent(Number(e.target.value))}
            style={{ maxWidth: 140 }}
          />
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy} onClick={save}>
            {busy ? t('সংরক্ষণ হচ্ছে…') : t('সংরক্ষণ করুন')}
          </button>
        </div>
      </div>
      <div className="panel">
        <h2>{t('চালু ছাড়গুলো')}</h2>
        {list.length === 0 ? (
          <p className="muted">{t('কোনো ছাড় চালু নেই।')}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('মাস')}</th>
                <th>{t('শ্রেণি')}</th>
                <th>{t('ফি')}</th>
                <th>{t('ছাড়')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id}>
                  <td>{fmt.month(d.month)}</td>
                  <td>{d.className === 'ALL' ? t('সব শ্রেণি') : fmt.classLabel(d.className, labelBn(d.className))}</td>
                  <td>{t(feeTypeBn(d.feeType))}</td>
                  <td>
                    <b>{fmt.num(d.percent)}%</b>
                  </td>
                  <td>
                    <button type="button" className="btn small secondary" onClick={() => close(d)}>
                      {t('বন্ধ করুন')}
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
