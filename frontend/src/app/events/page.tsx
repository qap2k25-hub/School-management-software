'use client';

import { useEffect, useState } from 'react';
import { api, type EventAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';

// Event photos for the homepage Events marquee (below the notice board).
// The photos are stored as base64 data URLs (Vercel has no persistent
// filesystem), the same as director photos; JPG/PNG/WebP, max ~1MB. The
// marquee shows the photos only, like Ten Minute School's gallery wall —
// tapping a photo opens a popup with the title, date and the description
// written here. With no active events the homepage shows its placeholder
// images instead.
const MAX_IMAGE_BYTES = 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface EventForm {
  title: string;
  eventDate: string;
  description: string;
  image: string;
  active: boolean;
}

const empty: EventForm = {
  title: '',
  eventDate: '',
  description: '',
  image: '',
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

export default function EventsPage() {
  const { t } = useLang();
  const [list, setList] = useState<EventAdmin[]>([]);
  const [form, setForm] = useState<EventForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.listEvents();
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
      setErr(t('ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।'));
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setForm({ ...form, image: dataUrl });
      setFileName(file.name);
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  const save = async () => {
    if (!form) return;
    if (!form.image) {
      setErr(t('ইভেন্টের ছবি আপলোড করুন।'));
      return;
    }
    const r = editRow
      ? await api.updateEvent(editRow, form)
      : await api.createEvent(form);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('ইভেন্ট আপডেট হয়েছে।') : t('ইভেন্ট যোগ হয়েছে।'));
    setForm(null);
    setEditRow(null);
    setFileName('');
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই ইভেন্টটি মুছবেন?'))) return;
    const r = await api.deleteEvent(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ইভেন্ট মুছা হয়েছে।'));
    load();
  };

  // Reorder: swap sortOrder with the neighbour above/below, then reload.
  const move = async (index: number, dir: -1 | 1) => {
    const a = list[index];
    const b = list[index + dir];
    if (!a || !b) return;
    const r1 = await api.updateEvent(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await api.updateEvent(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load();
  };

  const startEdit = (e: EventAdmin) => {
    setForm({
      title: e.title || '',
      eventDate: e.eventDate || '',
      description: e.description || '',
      image: e.image || '',
      active: e.active,
    });
    setEditRow(e.row);
    setFileName('');
    setErr('');
    setMsg('');
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ইভেন্টসমূহ')}</h1>
      <p className="muted">
        {t('এখান থেকে প্রথম পাতার ইভেন্ট মার্কির ছবিগুলো বদলানো যায়। ছবিগুলো দুই লাইনে উল্টো দিকে চলতে থাকে — টেন মিনিট স্কুলের গ্যালারির মতো। কোনো ছবিতে ট্যাপ করলে পপআপে নাম, তারিখ আর বিবরণ দেখাবে। কোনো সক্রিয় ইভেন্ট না থাকলে সাইটের নিজের ছবিগুলো দেখাবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <button
        type="button"
        className="btn"
        onClick={() => { setForm({ ...empty }); setEditRow(null); setFileName(''); setErr(''); setMsg(''); }}
        style={{ marginBottom: 14 }}
      >
        {t('নতুন ইভেন্ট')}
      </button>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div>
              <label>{t('ইভেন্টের নাম')}</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t('যেমন: বার্ষিক ক্রীড়া প্রতিযোগিতা')}
              />
            </div>
            <div>
              <label>{t('তারিখ')}</label>
              <input
                value={form.eventDate}
                onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                placeholder={t('যেমন: ১২ ডিসেম্বর ২০২৬')}
              />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('বিবরণ')}</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={t('যেমন: বার্ষিক ক্রীড়া প্রতিযোগিতায় পঞ্চম থেকে দশম শ্রেণির শিক্ষার্থীরা অংশ নেয়।')}
              rows={3}
              style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10, resize: 'vertical' }}
            />
            <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>
              {t('প্রথম পাতায় ছবিতে ট্যাপ করলে এই বিবরণ পপআপে দেখাবে।')}
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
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
            <label>{t('ছবি')} *</label>
            {form.image ? (
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={form.image}
                  alt=""
                  style={{ width: 168, height: 108, objectFit: 'cover', borderRadius: 12, border: '1px solid #c9d4e2' }}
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
                  <button type="button" className="btn small secondary" onClick={() => { setForm({ ...form, image: '' }); setFileName(''); }}>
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
              {t('JPG, PNG বা WebP — সর্বোচ্চ ১ MB। আড়াআড়ি (landscape) ছবি ভালো দেখায়।')}
            </div>
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={save}>{t('সংরক্ষণ')}</button>
            <button type="button" className="btn secondary" onClick={() => { setForm(null); setEditRow(null); setFileName(''); }}>{t('বাতিল')}</button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো ইভেন্ট যোগ করা হয়নি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((e, i) => (
            <article className="notice-card" key={e.row}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                {e.image ? (
                  <img
                    src={e.image}
                    alt={e.title}
                    style={{ width: 112, height: 72, objectFit: 'cover', borderRadius: 12, border: '1px solid #c9d4e2', flexShrink: 0 }}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{ width: 112, height: 72, borderRadius: 12, background: '#26325e', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, flexShrink: 0 }}
                  >
                    ?
                  </span>
                )}
                <div style={{ minWidth: 0 }}>
                  <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.title || t('নাম নেই')}</b>
                  <span className="muted">{e.eventDate || t('তারিখ নেই')}{!e.active ? ` · ${t('নিষ্ক্রিয়')}` : ''}</span>
                  {e.description && (
                    <span className="muted" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}>{e.description}</span>
                  )}
                </div>
              </div>
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑ {t('উপরে তুলুন')}
                </button>
                <button type="button" className="btn small secondary" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                  ↓ {t('নিচে নামান')}
                </button>
                <button type="button" className="btn small" onClick={() => startEdit(e)}>{t('সম্পাদনা')}</button>
                <button type="button" className="btn small danger" onClick={() => del(e.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
