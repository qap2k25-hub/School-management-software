'use client';

import { useEffect, useState } from 'react';
import {
  api,
  type ApiResult,
  type ClassDetailInput,
  type ClassFeatureAdmin,
} from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { CLASS_DETAILS, CLASS_KEYS, CLASS_LABELS, type ClassKey } from '@/lib/classes';

// Per-class customization — every class's public detail page
// (/class/[key]), item by item, from the admin panel (the same pattern
// as /division-customize: class pills on top, the class's own fields,
// then its "এই ক্লাসে যা থাকছে" features with reorder / add / delete /
// active). Pick a class above, then edit below. With no rows for a class
// the public page shows the hardcoded defaults from lib/classes.ts.
const emptyDetail = (key: ClassKey): ClassDetailInput => {
  const d = CLASS_DETAILS[key];
  return {
    key,
    name: d.name,
    subjects: d.subjects,
    description: d.description,
    fee: d.fee,
    active: true,
  };
};

export default function ClassCustomizePage() {
  const { t } = useLang();
  const [classKey, setClassKey] = useState<ClassKey>('five');
  const [detail, setDetail] = useState<ClassDetailInput>(() => emptyDetail('five'));
  const [detailSaved, setDetailSaved] = useState(false);
  const [features, setFeatures] = useState<ClassFeatureAdmin[]>([]);
  const [featureDrafts, setFeatureDrafts] = useState<Record<number, string>>({});
  const [newFeature, setNewFeature] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async (key: ClassKey) => {
    const [rDetail, rFeatures] = await Promise.all([
      api.getClassDetail(key),
      api.listClassFeatures(key),
    ]);
    if (rDetail.ok && rDetail.data) {
      const d = rDetail.data;
      setDetail({
        key, name: d.name, subjects: d.subjects,
        description: d.description, fee: d.fee, active: d.active,
      });
      setDetailSaved(true);
    } else {
      setDetail(emptyDetail(key));
      setDetailSaved(false);
    }
    if (rFeatures.ok) {
      const list = [...rFeatures.data].sort((a, b) => a.sortOrder - b.sortOrder || a.row - b.row);
      setFeatures(list);
      const fd: Record<number, string> = {};
      list.forEach((x) => { fd[x.row] = x.text; });
      setFeatureDrafts(fd);
    }
    if (!rDetail.ok) setErr(rDetail.error);
    else if (!rFeatures.ok) setErr(rFeatures.error);
  };

  useEffect(() => {
    load(classKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classKey]);

  const pickClass = (key: ClassKey) => {
    setClassKey(key);
    setErr('');
    setMsg('');
    setNewFeature('');
  };

  const saveDetail = async () => {
    if (!detail.name.trim()) {
      setErr(t('শ্রেণির নাম দিন।'));
      return;
    }
    const r = await api.saveClassDetail({
      ...detail,
      name: detail.name.trim(),
      subjects: detail.subjects.trim(),
      description: detail.description.trim(),
      fee: Number(detail.fee) || 0,
    });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('শ্রেণির তথ্য সংরক্ষিত হয়েছে।'));
    setDetailSaved(true);
    load(classKey);
  };

  // Generic reorder: swap sortOrder with the neighbour above/below.
  const move = async (index: number, dir: -1 | 1) => {
    const a = features[index];
    const b = features[index + dir];
    if (!a || !b) return;
    const r1 = await api.updateClassFeature(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await api.updateClassFeature(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load(classKey);
  };

  const del = async (row: number) => {
    if (!confirm(t('এই বৈশিষ্ট্যটি মুছবেন?'))) return;
    const r = await api.deleteClassFeature(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('মুছা হয়েছে।'));
    load(classKey);
  };

  const toggle = async (item: ClassFeatureAdmin) => {
    const r = await api.updateClassFeature(item.row, { active: !item.active });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load(classKey);
  };

  const saveFeature = async (row: number) => {
    const cur = features.find((x) => x.row === row);
    const text = (featureDrafts[row] || '').trim();
    if (!cur || text === cur.text) return;
    if (!text) {
      setErr(t('বৈশিষ্ট্যের লেখা দিন।'));
      setFeatureDrafts((d) => ({ ...d, [row]: cur.text }));
      return;
    }
    const r = await api.updateClassFeature(row, { text });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('আপডেট হয়েছে।'));
    load(classKey);
  };

  const addFeature = async () => {
    const text = newFeature.trim();
    if (!text) {
      setErr(t('বৈশিষ্ট্যের লেখা দিন।'));
      return;
    }
    const r = await api.createClassFeature({ classKey, text, active: true });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('যোগ হয়েছে।'));
    setNewFeature('');
    load(classKey);
  };

  const fieldStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10, resize: 'vertical' };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ক্লাস কাস্টমাইজ')}</h1>
      <p className="muted">
        {t('যে শ্রেণিতে ঢুকবেন, সেই শ্রেণির পেজের সবকিছু এখান থেকে বদলানো যায় — নাম, বিষয়, বিবরণ, মাসিক বেতন আর "এই ক্লাসে যা থাকছে" তালিকা। কোনো শ্রেণিতে কিছু না থাকলে সাইটে আগের লেখাগুলোই দেখাবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {CLASS_KEYS.map((k) => (
          <button
            key={k}
            type="button"
            className={k === classKey ? 'btn small' : 'btn small secondary'}
            onClick={() => pickClass(k)}
          >
            {CLASS_LABELS[k]}
          </button>
        ))}
      </div>

      <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>{CLASS_LABELS[classKey]}</h2>

      {/* ---- শ্রেণির তথ্য ---- */}
      <h2 style={{ fontSize: 16, margin: '18px 0 10px' }}>{t('শ্রেণির তথ্য')}</h2>
      <div className="card">
        <label>{t('শ্রেণির নাম')}</label>
        <input value={detail.name} onChange={(e) => setDetail((v) => ({ ...v, name: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('বিষয়সমূহ (যেমন: বাংলা, ইংরেজি, গণিত ও বিজ্ঞান)')}</label>
        <input value={detail.subjects} onChange={(e) => setDetail((v) => ({ ...v, subjects: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('বিবরণ (পেজের উপরের লেখা)')}</label>
        <textarea value={detail.description} onChange={(e) => setDetail((v) => ({ ...v, description: e.target.value }))} rows={3} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('মাসিক বেতন (টাকা)')}</label>
        <input
          type="number"
          min={0}
          value={detail.fee}
          onChange={(e) => setDetail((v) => ({ ...v, fee: Number(e.target.value) || 0 }))}
          style={fieldStyle}
        />
        <div style={{ height: 10 }} />
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={detail.active} onChange={(e) => setDetail((v) => ({ ...v, active: e.target.checked }))} />
          {t('সক্রিয় (পেজে দেখাবে)')}
        </label>
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={saveDetail}>{t('তথ্য সংরক্ষণ করুন')}</button>
          {!detailSaved ? <span className="muted" style={{ marginLeft: 10, fontSize: 13 }}>{t('এখনো সংরক্ষিত হয়নি — সাইটে আগের লেখাগুলো দেখাচ্ছে।')}</span> : null}
        </div>
      </div>

      {/* ---- এই ক্লাসে যা থাকছে ---- */}
      <h2 style={{ fontSize: 16, margin: '22px 0 10px' }}>{t('এই ক্লাসে যা থাকছে')}</h2>
      {features.length === 0 ? (
        <EmptyState kind="generic">{t('এই শ্রেণিতে এখনো কোনো বৈশিষ্ট্য যোগ করা হয়নি — সাইটে আগের তালিকাই দেখাচ্ছে।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {features.map((x, i) => (
            <article className="notice-card" key={x.row}>
              <textarea
                value={featureDrafts[x.row] ?? x.text}
                onChange={(e) => setFeatureDrafts((d) => ({ ...d, [x.row]: e.target.value }))}
                onBlur={() => saveFeature(x.row)}
                rows={2}
                style={fieldStyle}
              />
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={x.active} onChange={() => toggle(x)} />
                  {t('সক্রিয়')}
                </label>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑ {t('উপরে তুলুন')}
                </button>
                <button type="button" className="btn small secondary" disabled={i === features.length - 1} onClick={() => move(i, 1)}>
                  ↓ {t('নিচে নামান')}
                </button>
                <button type="button" className="btn small danger" onClick={() => del(x.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="card" style={{ marginTop: 16 }}>
        <label>{t('নতুন বৈশিষ্ট্য')}</label>
        <textarea value={newFeature} onChange={(e) => setNewFeature(e.target.value)} rows={2} style={fieldStyle} />
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={addFeature}>{t('বৈশিষ্ট্য যোগ করুন')}</button>
        </div>
      </div>
    </div>
  );
}
