'use client';

import { useEffect, useState } from 'react';
import { api, type TestimonialAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';

const GRADIENTS = [
  { key: 'maroon', label: 'মেরুন' },
  { key: 'olive', label: 'জলপাই' },
  { key: 'navy', label: 'নেভি' },
  { key: 'teal', label: 'সবুজাভ' },
  { key: 'magenta', label: 'ম্যাজেন্টা' },
];

interface TestimonialForm {
  name: string;
  classLabel: string;
  comment: string;
  avatarKind: string;
  gradient: string;
  active: boolean;
}

const empty: TestimonialForm = {
  name: '',
  classLabel: '',
  comment: '',
  avatarKind: 'male',
  gradient: 'maroon',
  active: true,
};

export default function TestimonialsPage() {
  const { t } = useLang();
  const [list, setList] = useState<TestimonialAdmin[]>([]);
  const [form, setForm] = useState<TestimonialForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.listTestimonials();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!form) return;
    if (!form.name.trim()) {
      setErr(t('শিক্ষার্থীর নাম দিন।'));
      return;
    }
    if (!form.comment.trim()) {
      setErr(t('মন্তব্য লিখুন।'));
      return;
    }
    const r = editRow
      ? await api.updateTestimonial(editRow, form)
      : await api.createTestimonial(form);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('মন্তব্য আপডেট হয়েছে।') : t('মন্তব্য যোগ হয়েছে।'));
    setForm(null);
    setEditRow(null);
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই মন্তব্যটি মুছবেন?'))) return;
    const r = await api.deleteTestimonial(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('মন্তব্য মুছা হয়েছে।'));
    load();
  };

  // Reorder: swap sortOrder with the neighbour above/below, then reload.
  const move = async (index: number, dir: -1 | 1) => {
    const a = list[index];
    const b = list[index + dir];
    if (!a || !b) return;
    const r1 = await api.updateTestimonial(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await api.updateTestimonial(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load();
  };

  const startEdit = (tm: TestimonialAdmin) => {
    setForm({
      name: tm.name,
      classLabel: tm.classLabel || '',
      comment: tm.comment,
      avatarKind: tm.avatarKind || 'male',
      gradient: tm.gradient || 'maroon',
      active: tm.active,
    });
    setEditRow(tm.row);
    setErr('');
    setMsg('');
  };

  const gradientLabel = (key: string) => t(GRADIENTS.find((g) => g.key === key)?.label || key);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('শিক্ষার্থীদের মন্তব্য')}</h1>
      <p className="muted">
        {t('এখান থেকে মন্তব্য দিলে তা প্রথম পাতার নিচের মন্তব্য সেকশনে দেখাবে। ডেমো মন্তব্য পরে এডিট করে আসল মন্তব্য বসানো যায়।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <button
        type="button"
        className="btn"
        onClick={() => { setForm({ ...empty }); setEditRow(null); setErr(''); setMsg(''); }}
        style={{ marginBottom: 14 }}
      >
        {t('নতুন মন্তব্য')}
      </button>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div>
              <label>{t('নাম')} *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>{t('শ্রেণি / স্কুল')}</label>
              <input
                value={form.classLabel}
                onChange={(e) => setForm({ ...form, classLabel: e.target.value })}
                placeholder={t('যেমন: নবম শ্রেণি')}
              />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('মন্তব্য')} *</label>
            <textarea
              rows={4}
              value={form.comment}
              onChange={(e) => setForm({ ...form, comment: e.target.value })}
              style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10 }}
            />
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <div>
              <label>{t('অবতার')}</label>
              <select value={form.avatarKind} onChange={(e) => setForm({ ...form, avatarKind: e.target.value })}>
                <option value="male">{t('ছেলে')}</option>
                <option value="female">{t('মেয়ে')}</option>
              </select>
            </div>
            <div>
              <label>{t('কার্ডের রঙ')}</label>
              <select value={form.gradient} onChange={(e) => setForm({ ...form, gradient: e.target.value })}>
                {GRADIENTS.map((g) => (
                  <option key={g.key} value={g.key}>{t(g.label)}</option>
                ))}
              </select>
            </div>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              {t('সক্রিয়')}
            </label>
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={save}>{t('সংরক্ষণ')}</button>
            <button type="button" className="btn secondary" onClick={() => { setForm(null); setEditRow(null); }}>{t('বাতিল')}</button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো মন্তব্য প্রকাশিত হয়নি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((tm, i) => (
            <article className="notice-card" key={tm.row}>
              <div className="notice-head">
                <b>{tm.name}</b>
                <span className="muted">{tm.classLabel}</span>
              </div>
              <p>{tm.comment}</p>
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="badge">{t(gradientLabel(tm.gradient))}</span>
                <span className="badge">{tm.avatarKind === 'female' ? t('মেয়ে') : t('ছেলে')}</span>
                <span className="badge">{tm.active ? t('সক্রিয়') : t('নিষ্ক্রিয়')}</span>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑ {t('উপরে তুলুন')}
                </button>
                <button type="button" className="btn small secondary" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                  ↓ {t('নিচে নামান')}
                </button>
                <button type="button" className="btn small" onClick={() => startEdit(tm)}>{t('সম্পাদনা')}</button>
                <button type="button" className="btn small danger" onClick={() => del(tm.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
