'use client';

import { useEffect, useRef, useState } from 'react';
import { api, type DirectorAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';

// Director photos are stored as base64 data URLs (Vercel has no persistent
// filesystem), the same as uploaded banners; JPG/PNG/WebP, max ~1MB.
// An empty photo shows the name's first letter on the public panel.
const MAX_IMAGE_BYTES = 1024 * 1024;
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

// Photo cropper for director photos (approved 2026-12-04): the admin drags
// the photo to pan, zooms with the slider / +/- buttons / pinch, and positions
// exactly the part that should show. The frame is 4/3 — the homepage mobile
// director photo. A dashed gold guide marks the centre 4/5 region that the
// desktop view shows, so the face stays visible on both. On Apply, the visible
// 4/3 region is rendered to an 800x600 JPEG (quality 0.85) and returned.
const CROP_AR = 4 / 3;
const CROP_OUT_W = 800;
const CROP_OUT_H = 600;
const CROP_MAX_ZOOM = 4;

function PhotoCropper({ src, onApply, onCancel }: {
  src: string;
  onApply: (url: string) => void;
  onCancel: () => void;
}) {
  const { t } = useLang();
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [imgNat, setImgNat] = useState({ w: 0, h: 0 });
  const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragLast = useRef<{ x: number; y: number } | null>(null);
  const pinchStart = useRef<{ dist: number; zoom: number; midX: number; midY: number } | null>(null);

  // Measure the frame (it is responsive); re-measure on resize.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setFrameSize({ w: r.width, h: r.height });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [src]);

  // Displayed image size that exactly covers the frame at zoom 1.
  const baseSize = () => {
    const { w: Fw, h: Fh } = frameSize;
    const { w: Iw, h: Ih } = imgNat;
    if (!Fw || !Fh || !Iw || !Ih) return { w: 0, h: 0 };
    const imgAr = Iw / Ih;
    if (imgAr > CROP_AR) return { w: Fh * imgAr, h: Fh };
    return { w: Fw, h: Fw / imgAr };
  };

  // Keep the image covering the frame (no empty gaps).
  const clampPos = (x: number, y: number, z: number) => {
    const { w: Fw, h: Fh } = frameSize;
    const b = baseSize();
    const mx = Math.max(0, (b.w * z - Fw) / 2);
    const my = Math.max(0, (b.h * z - Fh) / 2);
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };

  const setZoomClamped = (z: number) => {
    const nz = Math.max(1, Math.min(CROP_MAX_ZOOM, z));
    setZoom(nz);
    setPos((p) => clampPos(p.x, p.y, nz));
  };

  const onImgLoad = () => {
    const im = imgRef.current;
    if (im) setImgNat({ w: im.naturalWidth, h: im.naturalHeight });
    setZoom(1);
    setPos({ x: 0, y: 0 });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      dragLast.current = { x: e.clientX, y: e.clientY };
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchStart.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        zoom,
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
      dragLast.current = null;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1 && dragLast.current) {
      const dx = e.clientX - dragLast.current.x;
      const dy = e.clientY - dragLast.current.y;
      dragLast.current = { x: e.clientX, y: e.clientY };
      setPos((p) => clampPos(p.x + dx, p.y + dy, zoom));
    } else if (pointers.current.size === 2 && pinchStart.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist <= 0) return;
      const nz = Math.max(1, Math.min(CROP_MAX_ZOOM, pinchStart.current.zoom * (dist / pinchStart.current.dist)));
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const dx = midX - pinchStart.current.midX;
      const dy = midY - pinchStart.current.midY;
      setZoom(nz);
      setPos((p) => clampPos(p.x + dx, p.y + dy, nz));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) {
      dragLast.current = null;
    } else if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()];
      dragLast.current = p;
    }
  };

  const applyCrop = () => {
    const im = imgRef.current;
    const { w: Fw, h: Fh } = frameSize;
    const { w: Iw, h: Ih } = imgNat;
    if (!im || !Fw || !Fh || !Iw || !Ih) return;
    const b = baseSize();
    const dw = b.w * zoom;
    const dh = b.h * zoom;
    const scale = dw / Iw;
    const left = Fw / 2 + pos.x - dw / 2;
    const top = Fh / 2 + pos.y - dh / 2;
    const sx = Math.max(0, (0 - left) / scale);
    const sy = Math.max(0, (0 - top) / scale);
    const sw = Math.min(Iw - sx, Fw / scale);
    const sh = Math.min(Ih - sy, Fh / scale);
    if (sw <= 0 || sh <= 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = CROP_OUT_W;
    canvas.height = CROP_OUT_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, CROP_OUT_W, CROP_OUT_H);
    ctx.drawImage(im, sx, sy, sw, sh, 0, 0, CROP_OUT_W, CROP_OUT_H);
    onApply(canvas.toDataURL('image/jpeg', 0.85));
  };

  const b = baseSize();
  // Desktop shows the centre 4/5 of this 4/3 frame: (4/5)/(4/3) = 60% wide.
  const guideW = 60;

  return (
    <div style={{ marginTop: 12, border: '1px solid #c9d4e2', borderRadius: 12, padding: 12, background: '#f8fafc' }}>
      <b style={{ fontSize: 14 }}>{t('ছবি ঠিক করুন')}</b>
      <p className="muted" style={{ margin: '4px 0 10px', fontSize: 13 }}>
        {t('ছবিটি টেনে সরান, জুম করুন — ঠিক যতটুকু দরকার ততটুকু বসান।')}
      </p>
      <div
        ref={frameRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          position: 'relative', width: '100%', aspectRatio: '4 / 3',
          overflow: 'hidden', borderRadius: 12, background: '#0f172a',
          touchAction: 'none', cursor: 'grab', userSelect: 'none',
        }}
      >
        {b.w > 0 && (
          <img
            ref={imgRef}
            src={src}
            alt=""
            onLoad={onImgLoad}
            draggable={false}
            style={{
              position: 'absolute', left: '50%', top: '50%',
              width: b.w, height: b.h, maxWidth: 'none',
              transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px) scale(${zoom})`,
              transformOrigin: 'center',
            }}
          />
        )}
        {!b.w && (
          <img ref={imgRef} src={src} alt="" onLoad={onImgLoad} draggable={false} style={{ display: 'none' }} />
        )}
        {/* Desktop safe-area guide: centre 4/5 region. */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute', left: `${(100 - guideW) / 2}%`, top: 0,
            width: `${guideW}%`, height: '100%',
            borderLeft: '2px dashed #d4af37', borderRight: '2px dashed #d4af37',
            pointerEvents: 'none',
          }}
        />
      </div>
      <p className="muted" style={{ margin: '6px 0 0', fontSize: 12 }}>
        {t('সোনালি দাগের ভেতরের অংশটুকু কম্পিউটারে দেখাবে।')}
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
        <button type="button" className="btn small secondary" onClick={() => setZoomClamped(zoom - 0.25)} aria-label={t('জুম আউট')}>−</button>
        <input
          type="range"
          min={1}
          max={CROP_MAX_ZOOM}
          step={0.05}
          value={zoom}
          onChange={(e) => setZoomClamped(parseFloat(e.target.value))}
          aria-label={t('জুম')}
          style={{ flex: 1, accentColor: '#1cab55' }}
        />
        <button type="button" className="btn small secondary" onClick={() => setZoomClamped(zoom + 0.25)} aria-label={t('জুম ইন')}>+</button>
        <span className="muted" style={{ fontSize: 13, minWidth: 44, textAlign: 'right' }}>{Math.round(zoom * 100)}%</span>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button type="button" className="btn small" onClick={applyCrop}>{t('প্রয়োগ করুন')}</button>
        <button type="button" className="btn small secondary" onClick={() => { setZoom(1); setPos({ x: 0, y: 0 }); }}>{t('আগের মতো')}</button>
        <button type="button" className="btn small secondary" onClick={onCancel}>{t('বাতিল')}</button>
      </div>
    </div>
  );
}

export default function DirectorsPage() {
  const { t } = useLang();
  const [list, setList] = useState<DirectorAdmin[]>([]);
  const [form, setForm] = useState<DirectorForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [fileName, setFileName] = useState('');
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropFileName, setCropFileName] = useState('');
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

  // Picking a photo opens the cropper (zoom / pan) instead of saving the
  // raw image — the cropped version is stored only when the admin applies it.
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
      setCropSrc(dataUrl);
      setCropFileName(file.name);
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  const applyCrop = (croppedUrl: string) => {
    if (!form) return;
    setForm({ ...form, photo: croppedUrl });
    setFileName(cropFileName || fileName);
    setCropSrc(null);
    setCropFileName('');
    setErr('');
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
                  <button type="button" className="btn small" onClick={() => { setCropSrc(form.photo); setCropFileName(fileName); }}>
                    {t('ছবি ঠিক করুন')}
                  </button>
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
            {cropSrc && (
              <PhotoCropper src={cropSrc} onApply={applyCrop} onCancel={() => { setCropSrc(null); setCropFileName(''); }} />
            )}
            {fileName && <div className="muted" style={{ marginTop: 6 }}>{fileName}</div>}
            <div className="muted" style={{ marginTop: 4, fontSize: 13 }}>
              {t('JPG, PNG বা WebP — সর্বোচ্চ ১ MB। ছবি না দিলে নামের প্রথম অক্ষর দেখাবে।')}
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
