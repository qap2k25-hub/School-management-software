'use client';

import { useEffect, useState } from 'react';
import { api, type VideoAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';

// Video gallery for the homepage section below the events
// (approved mockup video-gallery-v1.html, 2026-12-21). The admin
// pastes a YouTube or Facebook link — the platform is recognised
// from the link itself — with an optional custom thumbnail (base64
// data URL, ≤1MB, same as event photos; without one YouTube's own
// cover shows) and an optional duration label. The newest video
// shows big (featured) on the homepage; ↑/↓ changes the order.
// No active videos = the homepage section stays hidden.
const MAX_IMAGE_BYTES = 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface VideoForm {
  title: string;
  url: string;
  thumbnail: string;
  autoThumbnail: string;
  duration: string;
  active: boolean;
}

const empty: VideoForm = { title: '', url: '', thumbnail: '', autoThumbnail: '', duration: '', active: true };

// Recognise the platform from the pasted link (display only — the
// backend validates and derives it again on save).
function platformOf(url: string): 'youtube' | 'facebook' | '' {
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) return 'youtube';
    if (host.endsWith('facebook.com') || host.endsWith('fb.watch')) return 'facebook';
  } catch {
    return '';
  }
  return '';
}

function ytThumb(url: string): string {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.toLowerCase();
    const parts = u.pathname.split('/').filter(Boolean);
    const id =
      host === 'youtu.be'
        ? parts[0] || ''
        : u.searchParams.get('v') ||
          (['shorts', 'live', 'embed', 'v'].includes(parts[0]) ? parts[1] || '' : '');
    return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
  } catch {
    return '';
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

export default function VideoGalleryPage() {
  const { t } = useLang();
  const [list, setList] = useState<VideoAdmin[]>([]);
  const [form, setForm] = useState<VideoForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.listVideoGallery();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const pickFile = async (files: FileList | null) => {
    const file = files?.[0];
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
      setForm({ ...form, thumbnail: dataUrl });
      setFileName(file.name);
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  const save = async () => {
    if (!form) return;
    if (!form.title.trim()) {
      setErr(t('ভিডিওর শিরোনাম লিখুন।'));
      return;
    }
    if (!platformOf(form.url)) {
      setErr(t('সঠিক YouTube বা Facebook ভিডিওর লিংক দিন।'));
      return;
    }
    const { autoThumbnail: _auto, ...rest } = form;
    const body = { ...rest, title: form.title.trim(), url: form.url.trim(), duration: form.duration.trim() };
    const r = editRow ? await api.updateVideo(editRow, body) : await api.createVideo(body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('ভিডিও আপডেট হয়েছে।') : t('ভিডিও যোগ হয়েছে।'));
    setForm(null);
    setEditRow(null);
    setFileName('');
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই ভিডিওটি মুছবেন?'))) return;
    const r = await api.deleteVideo(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ভিডিও মুছা হয়েছে।'));
    load();
  };

  // Reorder: swap sortOrder with the neighbour above/below, then reload.
  const move = async (index: number, dir: -1 | 1) => {
    const a = list[index];
    const b = list[index + dir];
    if (!a || !b) return;
    const r1 = await api.updateVideo(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await api.updateVideo(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load();
  };

  const toggleActive = async (v: VideoAdmin) => {
    const res = await api.updateVideo(v.row, { active: !v.active });
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    load();
  };

  const startEdit = (v: VideoAdmin) => {
    setForm({
      title: v.title || '',
      url: v.url || '',
      thumbnail: v.thumbnail || '',
      autoThumbnail: v.autoThumbnail || '',
      duration: v.duration || '',
      active: v.active,
    });
    setEditRow(v.row);
    setFileName('');
    setErr('');
    setMsg('');
  };

  const formPlatform = form ? platformOf(form.url) : '';
  const formPreview = form ? form.thumbnail || form.autoThumbnail || ytThumb(form.url) : '';

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ভিডিও গ্যালারি')}</h1>
      <p className="muted">
        {t('এখান থেকে প্রথম পাতার ইভেন্টের নিচের ভিডিও গ্যালারি বদলানো যায়। YouTube বা Facebook ভিডিওর লিংক বসান — সবচেয়ে নতুন ভিডিওটা বড় করে দেখাবে, পরের ৪টা পাশে ছোট করে। কোনো ভিডিও না থাকলে সেকশনটা দেখাবে না।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <button
        type="button"
        className="btn"
        onClick={() => { setForm({ ...empty }); setEditRow(null); setFileName(''); setErr(''); setMsg(''); }}
        style={{ marginBottom: 14 }}
      >
        {t('নতুন ভিডিও')}
      </button>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div>
              <label>{t('ভিডিওর শিরোনাম')}</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t('যেমন: বার্ষিক মাহফিল ও পুরস্কার বিতরণী')}
              />
            </div>
            <div>
              <label>{t('সময়কাল (ঐচ্ছিক)')}</label>
              <input
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder={t('যেমন: ১২:৪৫')}
              />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('YouTube / Facebook ভিডিওর লিংক')}</label>
            <input
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=…"
              dir="ltr"
              style={{ textAlign: 'left' }}
            />
            {form.url.trim() && (
              <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>
                {formPlatform === 'youtube'
                  ? '▶ YouTube'
                  : formPlatform === 'facebook'
                    ? '▶ Facebook'
                    : t('সঠিক YouTube বা Facebook ভিডিওর লিংক দিন।')}
              </div>
            )}
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('কাস্টম থাম্বনেইল (ঐচ্ছিক)')}</label>
            {formPreview ? (
              <div style={{ marginBottom: 10 }}>
                <img
                  src={formPreview}
                  alt=""
                  style={{ width: 220, maxWidth: '100%', aspectRatio: '16/9', objectFit: 'cover', borderRadius: 12, border: '1px solid #c9d4e2', display: 'block', boxSizing: 'border-box' }}
                />
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <label className="btn small secondary" style={{ cursor: 'pointer' }}>
                {t('ছবি বেছে নিন')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  onChange={(e) => { pickFile(e.target.files); e.target.value = ''; }}
                />
              </label>
              {form.thumbnail && (
                <button type="button" className="btn small danger" onClick={() => { setForm({ ...form, thumbnail: '' }); setFileName(''); }}>
                  {t('ছবি মুছুন')}
                </button>
              )}
            </div>
            {fileName && <div className="muted" style={{ marginTop: 6 }}>{fileName}</div>}
            <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>
              {t('JPG, PNG বা WebP — সর্বোচ্চ ১ MB। আড়াআড়ি (landscape) ছবি ভালো দেখায়।')}
              {' '}
              {t('ছবি না দিলে YouTube/Facebook-এর নিজের থাম্বনেইল দেখাবে।')}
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
              {t('দেখানো হবে')}
            </label>
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={save}>{t('সংরক্ষণ')}</button>
            <button type="button" className="btn secondary" onClick={() => { setForm(null); setEditRow(null); setFileName(''); }}>{t('বাতিল')}</button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো ভিডিও যোগ করা হয়নি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((v, i) => {
            const thumb = v.thumbnail || v.autoThumbnail || ytThumb(v.url);
            return (
              <article className="notice-card" key={v.row}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={v.title}
                      style={{ width: 112, height: 72, objectFit: 'cover', borderRadius: 12, border: '1px solid #c9d4e2', flexShrink: 0 }}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      style={{ width: 112, height: 72, borderRadius: 12, background: '#0b3d26', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}
                    >
                      ▶
                    </span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {v.title || t('নাম নেই')}
                    </b>
                    <span className="muted">
                      {v.platform === 'facebook' ? 'Facebook' : 'YouTube'}
                      {v.duration ? ` · ${v.duration}` : ''}
                      {i === 0 && v.active ? ` · ${t('বড় করে দেখানো হচ্ছে')}` : ''}
                      {!v.active ? ` · ${t('লুকানো')}` : ''}
                    </span>
                    <span className="muted" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }} dir="ltr">
                      {v.url}
                    </span>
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
                  <button type="button" className="btn small secondary" onClick={() => toggleActive(v)}>
                    {v.active ? t('লুকান') : t('দেখান')}
                  </button>
                  <button type="button" className="btn small" onClick={() => startEdit(v)}>{t('সম্পাদনা')}</button>
                  <button type="button" className="btn small danger" onClick={() => del(v.row)}>{t('মুছুন')}</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
