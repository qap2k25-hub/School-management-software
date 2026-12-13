'use client';

import { useEffect, useState } from 'react';
import { api, type NoticeAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn, toBn, todayStr } from '@/lib/utils';

const CATEGORIES = ['জরুরি', 'বকেয়া', 'ভর্তি', 'রুটিন', 'অন্যান্য'];

interface NoticeForm {
  title: string;
  body: string;
  date: string;
  category: string;
  downloadable: boolean;
  active: boolean;
}

const empty: NoticeForm = {
  title: '',
  body: '',
  date: todayStr(),
  category: 'জরুরি',
  downloadable: false,
  active: true,
};

export default function NoticesPage() {
  const { t, lang } = useLang();
  const fmt = useFmt();
  const [list, setList] = useState<NoticeAdmin[]>([]);
  const [form, setForm] = useState<NoticeForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.listNotices();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!form) return;
    if (!form.title.trim()) {
      setErr(t('নোটিশের শিরোনাম দিন।'));
      return;
    }
    const r = editRow
      ? await api.updateNotice(editRow, form)
      : await api.createNotice(form);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('নোটিশ আপডেট হয়েছে।') : t('নোটিশ যোগ হয়েছে।'));
    setForm(null);
    setEditRow(null);
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই নোটিশটি মুছবেন?'))) return;
    const r = await api.deleteNotice(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('নোটিশ মুছা হয়েছে।'));
    load();
  };

  const startEdit = (n: NoticeAdmin) => {
    setForm({
      title: n.title,
      body: n.body,
      date: n.date || todayStr(),
      category: n.category || 'জরুরি',
      downloadable: n.downloadable,
      active: n.active,
    });
    setEditRow(n.row);
    setErr('');
    setMsg('');
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('নোটিশ বোর্ড')}</h1>
      <p className="muted">
        {t('এখান থেকে নোটিশ দিলে তা প্রথম পাতার নোটিশ বোর্ডে দেখাবে। প্রতিটা নোটিশের জন্য আলাদা করে ঠিক করা যায় সেটা ডাউনলোড করা যাবে কি না।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <button
        type="button"
        className="btn"
        onClick={() => { setForm({ ...empty }); setEditRow(null); setErr(''); setMsg(''); }}
        style={{ marginBottom: 14 }}
      >
        {t('নতুন নোটিশ')}
      </button>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div>
              <label>{t('শিরোনাম')} *</label>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label>{t('তারিখ')}</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label>{t('বিভাগ')}</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c === 'ভর্তি' ? (lang === 'en' ? 'Admission' : c) : t(c)}</option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('বিবরণ')}</label>
            <textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={form.downloadable}
                onChange={(e) => setForm({ ...form, downloadable: e.target.checked })}
              />
              {t('ডাউনলোড করা যাবে')} (PDF)
            </label>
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
        <EmptyState kind="generic">{t('এখনো কোনো নোটিশ প্রকাশিত হয়নি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((n, i) => (
            <article className="notice-card" key={n.row}>
              <div className="notice-head">
                <b>{n.title}</b>
                <span className="muted">{n.date ? fmt.date(n.date) || n.date : ''}</span>
              </div>
              <p>{n.body}</p>
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="badge">{t('নোটিশ নং {no}', { no: fmt.num(i + 1) })}</span>
                {n.category && <span className="badge">{n.category === 'ভর্তি' ? (lang === 'en' ? 'Admission' : n.category) : t(n.category)}</span>}
                <span className="badge">{n.downloadable ? t('ডাউনলোড করা যাবে') : t('ডাউনলোড বন্ধ')}</span>
                <span className="badge">{n.active ? t('সক্রিয়') : t('নিষ্ক্রিয়')}</span>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn small" onClick={() => startEdit(n)}>{t('সম্পাদনা')}</button>
                <button type="button" className="btn small danger" onClick={() => del(n.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
