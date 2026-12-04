'use client';

import { useEffect, useState } from 'react';
import { api, type DirectorAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';

// Director photos are stored as base64 data URLs (Vercel has no persistent
// filesystem), the same as uploaded banners; JPG/PNG/WebP, max ~500KB.
// An empty photo shows the name's first letter on the public panel.
const MAX_IMAGE_BYTES = 500 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface DirectorForm {
  name: string;
  role: string;
  mobile: string;
  qualifications: string;
  photo: string;
  active: boolean;
}

const empty: DirectorForm = {
  name: '',
  role: '',
  mobile: '',
  qualifications: '',
  photo: '',
  active: true,
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

export default function DirectorsPage() {
  const { t } = useLang();
  const [list, setList] = useState<DirectorAdmin[]>([]);
  const [form, setForm] = useState<DirectorForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.listDirectors();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const pickFile = async (file: File | undefined) => {
    if (!file || !form) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErr(t('ছবিটি JPG, PNG বা WebP হতে হবে।'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErr(t('ছবিটি ৫০০ KB-এর বেশি বড় — ছোট ছবি আপলোড করুন।'));
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setForm({ ...form, photo: dataUrl });
      setFileName(file.name);
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  const save = async () => {
    if (!form) return;
    if (!form.name.trim()) {
      setErr(t('পরিচালকের নাম দিন।'));
      return;
    }
    const r = editRow
      ? await api.updateDirector(editRow, form)
      : await api.createDirector(form);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('পরিচালকের তথ্য আপডেট হয়েছে।') : t('পরিচালক যোগ হয়েছে।'));
    setForm(null);
    setEditRow(null);
    setFileName('');
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই পরিচালককে মুছবেন?'))) return;
    const r = await api.deleteDirector(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('পরিচালক মুছা হয়েছে।'));
    load();
  };

  // Reorder: swap sortOrder with the neighbour above/below, then reload.
  const move = async (index: number, dir: -1 | 1) => {
    const a = list[index];
    const b = list[index + dir];
    if (!a || !b) return;
    const r1 = await api.updateDirector(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await api.updateDirector(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load();
  };

  const startEdit = (d: DirectorAdmin) => {
    setForm({
      name: d.name,
      role: d.role || '',
      mobile: d.mobile || '',
      qualifications: d.qualifications || '',
      photo: d.photo || '',
      active: d.active,
    });
    setEditRow(d.row);
    setFileName('');
    setErr('');
    setMsg('');
  };

  const qualCount = (d: DirectorAdmin) =>
    d.qualifications.split('\n').map((q) => q.trim()).filter(Boolean).length;

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('পরিচালকবৃন্দ')}</h1>
      <p className="muted">
        {t('এখান থেকে পরিচালকদের নাম, পদবি, মোবাইল, শিক্ষাগত যোগ্যতা ও ছবি বদলানো যায়। প্রথম পাতার পরিচালক প্যানেলে কার্ডে ট্যাপ করলে শিক্ষাগত যোগ্যতা ও মোবাইল (WhatsApp লিংকসহ) দেখাবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <button
        type="button"
        className="btn"
        onClick={() => { setForm({ ...empty }); setEditRow(null); setFileName(''); setErr(''); setMsg(''); }}
        style={{ marginBottom: 14 }}
      >
        {t('নতুন পরিচালক')}
      </button>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div>
              <label>{t('নাম')} *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>{t('পদবি')}</label>
              <input
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder={t('যেমন: নির্বাহী পরিচালক')}
              />
            </div>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <div>
              <label>{t('মোবাইল')}</label>
              <input
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder={t('যেমন: 01300949251')}
                inputMode="tel"
              />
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
          <div style={{ marginTop: 12 }}>
            <label>{t('শিক্ষাগত যোগ্যতা')} <span className="muted">({t('প্রতি লাইনে একটি')})</span></label>
            <textarea
              rows={4}
              value={form.qualifications}
              onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
              placeholder={t('অনার্স (অধ্যয়নরত), রাষ্ট্রবিজ্ঞান বিভাগ, সরকারি এডওয়ার্ড কলেজ, পাবনা')}
              style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10 }}
            />
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('ছবি')}</label>
            {form.photo ? (
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={form.photo}
                  alt=""
                  style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 12, border: '1px solid #c9d4e2' }}
                />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label className="btn small" style={{ cursor: 'pointer' }}>
                    {t('ছবি বদলান')}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => pickFile(e.target.files?.[0])}
                    />
                  </label>
                  <button type="button" className="btn small secondary" onClick={() => { setForm({ ...form, photo: '' }); setFileName(''); }}>
                    {t('ছবি মুছুন')}
                  </button>
                </div>
              </div>
            ) : (
              <label className="btn small secondary" style={{ cursor: 'pointer' }}>
                {t('ছবি বেছে নিন')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  onChange={(e) => pickFile(e.target.files?.[0])}
                />
              </label>
            )}
            {fileName && <div className="muted" style={{ marginTop: 6 }}>{fileName}</div>}
            <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>
              {t('JPG, PNG বা WebP — সর্বোচ্চ ৫০০ KB। ছবি না দিলে নামের প্রথম অক্ষর দেখাবে।')}
            </div>
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={save}>{t('সংরক্ষণ')}</button>
            <button type="button" className="btn secondary" onClick={() => { setForm(null); setEditRow(null); setFileName(''); }}>{t('বাতিল')}</button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো পরিচালক যোগ করা হয়নি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((d, i) => (
            <article className="notice-card" key={d.row}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                {d.photo ? (
                  <img
                    src={d.photo}
                    alt={d.name}
                    style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 12, border: '1px solid #c9d4e2', flexShrink: 0 }}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{ width: 56, height: 56, borderRadius: 12, background: '#26325e', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 700, flexShrink: 0 }}
                  >
                    {d.name.trim().charAt(0)}
                  </span>
                )}
                <div style={{ minWidth: 0 }}>
                  <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</b>
                  <span className="muted">{d.role || t('পদবি নেই')}</span>
                </div>
              </div>
              <div className="muted" style={{ marginTop: 8, fontSize: 13 }}>
                {d.mobile ? `${t('মোবাইল')}: ${d.mobile} · ` : ''}
                {t('{n}টি যোগ্যতা', { n: qualCount(d) })}
                {!d.active ? ` · ${t('নিষ্ক্রিয়')}` : ''}
              </div>
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑ {t('উপরে তুলুন')}
                </button>
                <button type="button" className="btn small secondary" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                  ↓ {t('নিচে নামান')}
                </button>
                <button type="button" className="btn small" onClick={() => startEdit(d)}>{t('সম্পাদনা')}</button>
                <button type="button" className="btn small danger" onClick={() => del(d.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
