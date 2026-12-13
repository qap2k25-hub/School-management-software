'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { adminDivisionByKey, ADMIN_DIVISIONS, type DivisionKey } from '@/lib/divisions';
import { useDivisionSwitches, fallbackDivision } from '@/lib/divisionSwitches';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';
import { admTotal, type AdmHeadRow } from '@/components/AdmissionFee';

// Admission one-time fee setup (2026-12-13, approved mockup 01): the
// head list (ভর্তি ফি / সেশন চার্জ / …) for one division+class. Division
// comes from ?division= with the same effective-division rule as the
// other fee pages (Shell links carry the effective division and an
// OFF division in the URL is rewritten by the Shell; the switch check
// below covers a direct load before that rewrite lands). Classes are
// the division's DB class list. On a preview against the production
// backend (endpoint not deployed yet) the page shows the error and an
// empty, still-editable list — saving surfaces the backend error.
export default function AdmissionFeeSetupPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const selectedKey = useSelectedDivisionKey();
  const { switches, loaded: switchesLoaded } = useDivisionSwitches();
  const divisionKey: DivisionKey =
    switchesLoaded && !switches[selectedKey as DivisionKey]
      ? fallbackDivision(switches, ADMIN_DIVISIONS.map((d) => d.key)) ?? (selectedKey as DivisionKey)
      : (selectedKey as DivisionKey);
  const division = adminDivisionByKey(divisionKey);
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);

  const [className, setClassName] = useState('');
  const [heads, setHeads] = useState<AdmHeadRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const loadSeq = useRef(0);

  // Keep the class picker on a real class of this division (the DB
  // list replaces the fallback list once it loads).
  useEffect(() => {
    if (classNames.length && !classNames.includes(className)) {
      setClassName(classNames[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classNames]);

  useEffect(() => {
    if (!className) return;
    const seq = ++loadSeq.current;
    setLoading(true);
    setErr('');
    setMsg('');
    api.getAdmissionFeeHeads(divisionKey, className).then((r) => {
      if (seq !== loadSeq.current) return;
      setLoading(false);
      if (r.ok) {
        setHeads(
          (r.data.heads || []).map((h) => ({
            nameBn: h.nameBn || '',
            nameEn: h.nameEn || '',
            amount: Number(h.amount) || 0,
            active: h.active !== false,
          })),
        );
      } else {
        setHeads([]);
        setErr(r.error);
      }
    });
  }, [divisionKey, className]);

  const patch = (i: number, p: Partial<AdmHeadRow>) =>
    setHeads(heads.map((h, j) => (j === i ? { ...h, ...p } : h)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= heads.length) return;
    const next = [...heads];
    [next[i], next[j]] = [next[j], next[i]];
    setHeads(next);
  };
  const remove = (i: number) => setHeads(heads.filter((_, j) => j !== i));
  const add = () => setHeads([...heads, { nameBn: '', nameEn: '', amount: 0, active: true }]);

  const save = async () => {
    setErr('');
    setMsg('');
    // Completely blank rows are dropped; a named row needs a valid
    // amount, an amount needs a name.
    const rows = heads.filter(
      (h) => h.nameBn.trim() || h.nameEn.trim() || (Number(h.amount) || 0) !== 0,
    );
    for (const h of rows) {
      if (!h.nameBn.trim() && !h.nameEn.trim()) {
        setErr(t('খাতের নাম দিন।'));
        return;
      }
      if (!(Number(h.amount) >= 0)) {
        setErr(t('অঙ্ক ০ বা তার বেশি হতে হবে।'));
        return;
      }
    }
    setBusy(true);
    const r = await api.saveAdmissionFeeHeads({
      division: divisionKey,
      className,
      heads: rows.map((h) => ({
        nameBn: h.nameBn.trim(),
        nameEn: h.nameEn.trim(),
        amount: Number(h.amount) || 0,
        active: h.active !== false,
      })),
    });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setHeads(
      (r.data.heads || []).map((h) => ({
        nameBn: h.nameBn || '',
        nameEn: h.nameEn || '',
        amount: Number(h.amount) || 0,
        active: h.active !== false,
      })),
    );
    setMsg(t('খাতগুলো সংরক্ষিত হয়েছে।'));
  };

  const total = admTotal(heads);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ফি সেটআপ')}</h1>
      <p className="muted" style={{ marginTop: -6 }}>
        {t('ভর্তির এককালীন ফি — খাতসমূহ')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}
      <div className="panel">
        <div className="row">
          <div>
            <label>{t('বিভাগ')}</label>
            <input value={division ? t(division.label) : ''} readOnly />
          </div>
          <div>
            <label>{t('শ্রেণি')}</label>
            <select value={className} onChange={(e) => setClassName(e.target.value)}>
              {classNames.map((c) => (
                <option key={c} value={c}>
                  {fmt.classLabel(c, labelBn(c))}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <div className="panel">
        {loading ? (
          <p className="muted">{t('খাত লোড হচ্ছে…')}</p>
        ) : heads.length === 0 ? (
          <p className="muted">{t('এই শ্রেণির জন্য এখনো কোনো খাত যোগ করা হয়নি।')}</p>
        ) : (
          <div className="adm-heads">
            {heads.map((h, i) => (
              <div className="adm-head-row adm-setup-row" key={i}>
                <div>
                  <label>{t('খাতের নাম (বাংলা)')}</label>
                  <input value={h.nameBn} onChange={(e) => patch(i, { nameBn: e.target.value })} />
                </div>
                <div>
                  <label>{t('খাতের নাম (ইংরেজি)')}</label>
                  <input value={h.nameEn} onChange={(e) => patch(i, { nameEn: e.target.value })} />
                </div>
                <div className="adm-amount-cell">
                  <label>{t('অঙ্ক (টাকা)')}</label>
                  <input
                    type="number"
                    min={0}
                    value={h.amount}
                    onChange={(e) => patch(i, { amount: e.target.value })}
                  />
                </div>
                <div className="adm-setup-actions">
                  <button
                    type="button"
                    className="adm-icon-btn"
                    disabled={i === 0}
                    aria-label={t('উপরে নিন')}
                    title={t('উপরে নিন')}
                    onClick={() => move(i, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="adm-icon-btn"
                    disabled={i === heads.length - 1}
                    aria-label={t('নিচে নিন')}
                    title={t('নিচে নিন')}
                    onClick={() => move(i, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="adm-icon-btn danger"
                    aria-label={t('খাত বাদ দিন')}
                    title={t('খাত বাদ দিন')}
                    onClick={() => remove(i)}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="adm-total-bar navy">
          <span>{t('মোট ভর্তি ফি')}</span>
          <span>{t('{amount} টাকা', { amount: fmt.num(total.toLocaleString('en-US')) })}</span>
        </div>
        <button type="button" className="adm-add-btn" onClick={add}>
          {t('+ নতুন খাত যোগ করুন')}
        </button>
        <p className="muted" style={{ marginTop: 10 }}>
          {t('খাতের নাম ও অঙ্ক অ্যাডমিন থেকে বদলানো যাবে।')}
        </p>
        <div style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy || loading || !className} onClick={save}>
            {busy ? t('সংরক্ষণ হচ্ছে…') : t('সংরক্ষণ করুন')}
          </button>
        </div>
      </div>
    </div>
  );
}
