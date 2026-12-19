'use client';

import { useEffect, useState } from 'react';
import { api, type AdmissionStepAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { ADMIN_DIVISIONS, divisionLabel, type DivisionKey } from '@/lib/divisions';
import { useDivisionSwitches, fallbackDivision } from '@/lib/divisionSwitches';

// Admission steps ("ভর্তি প্রক্রিয়া") for every public division page.
// Each step is one flowing line ("title — description") shown in the
// Ten Minute School checklist card (white card, green circled checkmark).
// Pick a division above, then edit a step's text in place (it saves when
// you leave the field), reorder with the arrows, or add a new step below.
// With no steps for a division the section is hidden on the public
// page (the DB is the only source).
export default function AdmissionStepsPage() {
  const { t } = useLang();
  const { switches, loaded: switchesLoaded } = useDivisionSwitches();
  const onDivisions = ADMIN_DIVISIONS.filter((d) => switches[d.key]);
  const [division, setDivision] = useState<DivisionKey>('coaching');
  useEffect(() => {
    if (!switchesLoaded || switches[division]) return;
    const fb = fallbackDivision(switches, ADMIN_DIVISIONS.map((d) => d.key));
    if (fb) setDivision(fb);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [switchesLoaded, switches]);
  const [all, setAll] = useState<AdmissionStepAdmin[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [newText, setNewText] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.listAdmissionSteps();
    if (r.ok) {
      setAll(r.data);
      const d: Record<number, string> = {};
      r.data.forEach((s) => {
        d[s.row] = s.text;
      });
      setDrafts(d);
    } else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const list = all
    .filter((s) => s.division === division)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.row - b.row);

  const saveText = async (row: number) => {
    const cur = all.find((s) => s.row === row);
    const text = (drafts[row] || '').trim();
    if (!cur || text === cur.text) return;
    if (!text) {
      setErr(t('ধাপের লেখা দিন।'));
      setDrafts((d) => ({ ...d, [row]: cur.text }));
      return;
    }
    const r = await api.updateAdmissionStep(row, { text });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ধাপ আপডেট হয়েছে।'));
    load();
  };

  const toggleActive = async (s: AdmissionStepAdmin) => {
    const r = await api.updateAdmissionStep(s.row, { active: !s.active });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই ধাপটি মুছবেন?'))) return;
    const r = await api.deleteAdmissionStep(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ধাপ মুছা হয়েছে।'));
    load();
  };

  // Reorder: swap sortOrder with the neighbour above/below, then reload.
  const move = async (index: number, dir: -1 | 1) => {
    const a = list[index];
    const b = list[index + dir];
    if (!a || !b) return;
    const r1 = await api.updateAdmissionStep(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await api.updateAdmissionStep(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load();
  };

  const add = async () => {
    const text = newText.trim();
    if (!text) {
      setErr(t('ধাপের লেখা দিন।'));
      return;
    }
    const r = await api.createAdmissionStep({ division, text, active: true });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ধাপ যোগ হয়েছে।'));
    setNewText('');
    load();
  };

  const divLabel = divisionLabel(division, switches.coreDivision);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ভর্তি প্রক্রিয়া')}</h1>
      <p className="muted">
        {t('প্রতিটা বিভাগের পেজে ভর্তি প্রক্রিয়ার ধাপগুলো এখান থেকে বদলানো যায়। প্রতিটা ধাপ এক লাইনে লেখা থাকে ("শিরোনাম — বিবরণ") আর সাইটে নীল কার্ডে সাদা টিক চিহ্ন দিয়ে দেখায়। কোনো বিভাগে ধাপ না থাকলে সাইটে এই অংশটি দেখাবে না।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {onDivisions.map((dv) => (
          <button
            key={dv.key}
            type="button"
            className={dv.key === division ? 'btn small' : 'btn small secondary'}
            onClick={() => { setDivision(dv.key); setErr(''); setMsg(''); }}
          >
            {t(divisionLabel(dv.key, switches.coreDivision))}
          </button>
        ))}
      </div>

      <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>{divLabel}</h2>

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এই বিভাগে এখনো কোনো ধাপ যোগ করা হয়নি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((s, i) => (
            <article className="notice-card" key={s.row}>
              <textarea
                value={drafts[s.row] ?? s.text}
                onChange={(e) => setDrafts((d) => ({ ...d, [s.row]: e.target.value }))}
                onBlur={() => saveText(s.row)}
                rows={2}
                style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10, resize: 'vertical' }}
              />
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={s.active}
                    onChange={() => toggleActive(s)}
                  />
                  {t('সক্রিয়')}
                </label>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑ {t('উপরে তুলুন')}
                </button>
                <button type="button" className="btn small secondary" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                  ↓ {t('নিচে নামান')}
                </button>
                <button type="button" className="btn small danger" onClick={() => del(s.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="card" style={{ marginTop: 16 }}>
        <label>{t('নতুন ধাপ')}</label>
        <textarea
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder={t('যেমন: যোগাযোগ — অফিসে এসে অথবা ফোনে যোগাযোগ করুন।')}
          rows={2}
          style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10, resize: 'vertical' }}
        />
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={add}>{t('ধাপ যোগ করুন')}</button>
        </div>
      </div>
    </div>
  );
}
