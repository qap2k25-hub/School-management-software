'use client';

import { useEffect, useState } from 'react';
import { api, type BannerAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';

// Uploaded homepage banners: the admin uploads a banner image here and
// activates it; the active banner is shown on the public homepage below the
// header INSTEAD of the built-in HTML admission banner. Only one banner is
// active at a time — activating one deactivates the others. Images are
// stored as base64 data URLs (Vercel has no persistent filesystem);
// JPG/PNG/WebP, max ~500KB. With no active banner, the HTML admission
// banner is the fallback.
const MAX_IMAGE_BYTES = 500 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface BannerForm {
  imageUrl: string;
  linkUrl: string;
  title: string;
  active: boolean;
}

const empty: BannerForm = { imageUrl: '', linkUrl: '', title: '', active: false };

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

export default function BannersPage() {
  const { t } = useLang();
  const [list, setList] = useState<BannerAdmin[]>([]);
  const [form, setForm] = useState<BannerForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.listBanners();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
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
      setForm((f) => (f ? { ...f, imageUrl: dataUrl } : f));
      setFileName(file.name);
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  const save = async () => {
    if (!form) return;
    if (!form.imageUrl && !editRow) {
      setErr(t('ব্যানারের ছবি আপলোড করুন।'));
      return;
    }
    // When editing without a new file, omit imageUrl so the existing image
    // is kept; when creating, the image is required (checked above).
    const r = editRow
      ? await api.updateBanner(editRow, {
          ...(form.imageUrl ? { imageUrl: form.imageUrl } : {}),
          linkUrl: form.linkUrl.trim(),
          title: form.title.trim(),
          active: form.active,
        })
      : await api.createBanner({
          imageUrl: form.imageUrl,
          linkUrl: form.linkUrl.trim(),
          title: form.title.trim(),
          active: form.active,
        });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('ব্যানার আপডেট হয়েছে।') : t('ব্যানার যোগ হয়েছে।'));
    setForm(null);
    setEditRow(null);
    setFileName('');
    load();
  };

  const activate = async (row: number) => {
    const r = await api.activateBanner(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ব্যানারটি এখন ওয়েবসাইটে দেখাবে।'));
    load();
  };

  const deactivate = async (row: number) => {
    const r = await api.updateBanner(row, { active: false });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ব্যানারটি বন্ধ করা হয়েছে — এখন HTML ভর্তি ব্যানার দেখাবে।'));
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই ব্যানারটি মুছবেন?'))) return;
    const r = await api.deleteBanner(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ব্যানার মুছা হয়েছে।'));
    load();
  };

  const startEdit = (b: BannerAdmin) => {
    setForm({ imageUrl: '', linkUrl: b.linkUrl || '', title: b.title || '', active: b.active });
    setEditRow(b.row);
    setFileName('');
    setErr('');
    setMsg('');
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ব্যানার')}</h1>
      <p className="muted">
        {t('এখান থেকে ব্যানারের ছবি আপলোড করলে তা প্রথম পাতায় হেডারের নিচে দেখাবে। একটি ব্যানার চালু করলে আগেরটি বন্ধ হয়ে যাবে। কোনো ব্যানার চালু না থাকলে আগের HTML ভর্তি ব্যানারটি দেখাবে। ছবি চওড়া মাপের (যেমন ১২০০×২০০) JPG, PNG বা WebP হতে হবে, ৫০০ KB-এর মধ্যে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <button
        type="button"
        className="btn"
        onClick={() => { setForm({ ...empty }); setEditRow(null); setFileName(''); setErr(''); setMsg(''); }}
        style={{ marginBottom: 14 }}
      >
        {t('নতুন ব্যানার')}
      </button>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div>
              <label>{t('শিরোনাম (ঐচ্ছিক)')}</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t('যেমন: ভর্তি ব্যানার')}
              />
            </div>
            <div>
              <label>{t('লিংক (ঐচ্ছিক — ব্যানারে ক্লিক করলে যাবে)')}</label>
              <input
                value={form.linkUrl}
                onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
                placeholder="https://"
              />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('ব্যানারের ছবি')} {editRow ? t('(বদলাতে চাইলে নতুন ছবি দিন)') : '*'}</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => pickFile(e.target.files?.[0])}
              style={{ display: 'block', marginTop: 6 }}
            />
            {fileName && <div className="muted" style={{ marginTop: 6 }}>{fileName}</div>}
            {form.imageUrl && (
              <img
                src={form.imageUrl}
                alt={t('ব্যানারের প্রিভিউ')}
                style={{ display: 'block', maxWidth: '100%', maxHeight: 160, objectFit: 'contain', marginTop: 10, borderRadius: 8, border: '1px solid #c9d4e2' }}
              />
            )}
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12 }}>
            <input
              type="checkbox"
              style={{ width: 'auto' }}
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            {t('চালু করুন (ওয়েবসাইটে দেখাবে)')}
          </label>
          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={save}>{t('সংরক্ষণ')}</button>
            <button type="button" className="btn secondary" onClick={() => { setForm(null); setEditRow(null); setFileName(''); }}>{t('বাতিল')}</button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো ব্যানার আপলোড হয়নি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((b) => (
            <article className="notice-card" key={b.row}>
              <img
                src={b.imageUrl}
                alt={b.title || t('ব্যানার')}
                style={{ display: 'block', width: '100%', maxHeight: 180, objectFit: 'contain', borderRadius: 8, border: '1px solid #c9d4e2', background: '#f8fafc' }}
              />
              <div className="notice-head" style={{ marginTop: 10 }}>
                <b>{b.title || t('শিরোনাম নেই')}</b>
                <span className="muted">{b.linkUrl || ''}</span>
              </div>
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="badge">{b.active ? t('চালু আছে') : t('বন্ধ')}</span>
                <span style={{ flex: 1 }} />
                {!b.active && (
                  <button type="button" className="btn small" onClick={() => activate(b.row)}>{t('চালু করুন')}</button>
                )}
                {b.active && (
                  <button type="button" className="btn small secondary" onClick={() => deactivate(b.row)}>{t('বন্ধ করুন')}</button>
                )}
                <button type="button" className="btn small" onClick={() => startEdit(b)}>{t('সম্পাদনা')}</button>
                <button type="button" className="btn small danger" onClick={() => del(b.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
