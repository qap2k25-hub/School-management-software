'use client';

import { useEffect, useState } from 'react';
import { api, type StudySheetAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn, toBn, todayStr } from '@/lib/utils';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';

// Study sheets (admin, 2026-12-08): upload a class's study sheet (PDF) so
// that class's students see it in their dashboard's শীট section — in the
// in-app reader, or downloaded. PDFs are stored in the database (BYTEA),
// max 30MB. Files over 3MB upload in ~1MB chunks (same pattern as long
// voice notes) and are reassembled into ONE complete PDF on the server.
// One sheet per class + subject + chapter; the list shows all classes,
// grouped in class order (Five–Ten).
const MAX_PDF_BYTES = 30 * 1024 * 1024; // assembled-file cap
const DIRECT_MAX_PDF_BYTES = 3 * 1024 * 1024; // single-request cap
const SHEET_CHUNK_BYTES = 1024 * 1024; // 1MB binary per upload chunk

interface SheetForm {
  className: string;
  subject: string;
  title: string;
  date: string;
  sortOrder: string;
  fileName: string;
  file: string;
}

// Base64-encode one upload chunk (a ~1MB Blob slice) — the raw base64
// without the "data:..." prefix, so the server can decode and append it.
// Same helper as the long-voice upload in the student chat.
async function blobToBase64(blob: Blob): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : '';
}

const emptyForm = (): SheetForm => ({
  className: 'Nine',
  subject: '',
  title: '',
  date: todayStr(),
  sortOrder: '0',
  fileName: '',
  file: '',
});

export default function SheetsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [list, setList] = useState<StudySheetAdmin[]>([]);
  const [form, setForm] = useState<SheetForm | null>(null);
  const [fileErr, setFileErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  // The picked file (kept for chunked upload) and chunked-upload progress
  // ({done, total} chunks) — same pattern as long voice notes.
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);

  const load = async () => {
    const r = await api.listSheets();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const pickFile = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setFileErr(t('PDF ফাইল দিন।'));
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setFileErr(t('PDF সর্বোচ্চ ৩০ MB হতে পারবে।'));
      return;
    }
    setPickedFile(file);
    if (file.size <= DIRECT_MAX_PDF_BYTES) {
      // Small file: read the whole data URL now, direct upload on save.
      const reader = new FileReader();
      reader.onload = () => {
        setForm((prev) =>
          prev ? { ...prev, file: String(reader.result || ''), fileName: file.name } : prev,
        );
        setFileErr('');
      };
      reader.readAsDataURL(file);
    } else {
      // Large file: chunked upload on save — keep the File and don't read
      // a ~40MB data URL into memory.
      setForm((prev) => (prev ? { ...prev, file: '', fileName: file.name } : prev));
      setFileErr('');
    }
  };

  // Large PDF (>3MB, up to 30MB): upload in ~1MB pieces, then finalize
  // into ONE complete PDF on the server. Shows progress; one automatic
  // retry per chunk; failure shows a short error — never a crash.
  const saveChunked = async () => {
    if (!form || !pickedFile) return;
    setBusy(true);
    setErr('');
    const uploadId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const totalChunks = Math.max(1, Math.ceil(pickedFile.size / SHEET_CHUNK_BYTES));
    setUploading({ done: 0, total: totalChunks });
    const fail = (msg: string) => {
      setUploading(null);
      setBusy(false);
      setErr(msg);
    };
    try {
      for (let i = 0; i < totalChunks; i += 1) {
        const piece = pickedFile.slice(i * SHEET_CHUNK_BYTES, (i + 1) * SHEET_CHUNK_BYTES);
        const b64 = await blobToBase64(piece);
        let r = await api.sheetChunk(uploadId, i, b64);
        if (!r.ok) r = await api.sheetChunk(uploadId, i, b64); // one retry
        if (!r.ok) {
          fail(r.error);
          return;
        }
        setUploading({ done: i + 1, total: totalChunks });
      }
      const fin = await api.sheetFinish(uploadId, {
        className: form.className,
        subject: form.subject.trim(),
        title: form.title.trim(),
        fileName: form.fileName || 'sheet.pdf',
        sortOrder: parseInt(form.sortOrder, 10) || 0,
        date: form.date || todayStr(),
      });
      setUploading(null);
      setBusy(false);
      if (!fin.ok) {
        setErr(fin.error);
        return;
      }
      setMsg(t('শীট যোগ হয়েছে — ওই ক্লাসের ছাত্ররা এখন ড্যাশবোর্ডে দেখতে পারবে।'));
      setForm(null);
      setPickedFile(null);
      setFileErr('');
      load();
    } catch {
      fail(t('শীট আপলোড করা যায়নি — আবার চেষ্টা করুন।'));
    }
  };

  const save = async () => {
    if (!form) return;
    if (!form.subject.trim()) {
      setErr(t('বিষয় দিন।'));
      return;
    }
    if (!form.title.trim()) {
      setErr(t('শীটের শিরোনাম দিন।'));
      return;
    }
    if (!form.file && !pickedFile) {
      setErr(t('PDF ফাইল বেছে নিন।'));
      return;
    }
    // Large file (>3MB): chunked upload; the server reassembles it into
    // one complete PDF.
    if (pickedFile && pickedFile.size > DIRECT_MAX_PDF_BYTES) {
      await saveChunked();
      return;
    }
    setBusy(true);
    setErr('');
    const r = await api.createSheet({
      className: form.className,
      subject: form.subject.trim(),
      title: form.title.trim(),
      fileName: form.fileName || 'sheet.pdf',
      file: form.file,
      sortOrder: parseInt(form.sortOrder, 10) || 0,
      date: form.date || todayStr(),
    });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('শীট যোগ হয়েছে — ওই ক্লাসের ছাত্ররা এখন ড্যাশবোর্ডে দেখতে পারবে।'));
    setForm(null);
    setPickedFile(null);
    setFileErr('');
    load();
  };

  const del = async (id: number) => {
    if (!confirm(t('এই শীটটি মুছবেন? ছাত্ররা আর এটি দেখতে পারবে না।'))) return;
    const r = await api.deleteSheet(id);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('শীট মুছা হয়েছে।'));
    load();
  };

  const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('শীট')}</h1>
      <p className="muted">
        {t('ক্লাসের পড়ার শীট (PDF) এখান থেকে দিন — ওই ক্লাসের ছাত্ররা তাদের ড্যাশবোর্ডের শীট সেকশনে সিরিয়ালে দেখতে পারবে, অ্যাপের ভেতরে পড়তে পারবে, আর ডাউনলোডও করতে পারবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <button
        type="button"
        className="btn"
        onClick={() => { setForm(emptyForm()); setErr(''); setMsg(''); setFileErr(''); setPickedFile(null); setUploading(null); }}
        style={{ marginBottom: 14 }}
      >
        {t('নতুন শীট')}
      </button>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div>
              <label>{t('শ্রেণি')} *</label>
              <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>
                {classNames.map((c) => (
                  <option key={c} value={c}>{fmt.classLabel(c, labelBn(c))} {t('শ্রেণি')}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('বিষয়')} *</label>
              <input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder={t('যেমন: রসায়ন')}
              />
            </div>
            <div>
              <label>{t('তারিখ')}</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label>{t('ক্রম')}</label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                placeholder="0"
              />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('শিরোনাম')} *</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={t('যেমন: অধ্যায় ১: রসায়নের ধারণা')}
            />
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('PDF ফাইল')} *</label>
            <div>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => {
                  pickFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
            <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              {form.fileName ? `${t('বেছে নেওয়া হয়েছে:')} ${form.fileName}` : t('PDF — সর্বোচ্চ ৩০ MB।')}
            </div>
            {fileErr && <div className="err" style={{ marginTop: 8 }}>{fileErr}</div>}
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <button type="button" className="btn" disabled={busy} onClick={save}>
              {busy ? t('আপলোড হচ্ছে…') : t('শীট যোগ করুন')}
            </button>
            <button type="button" className="btn secondary" onClick={() => { setForm(null); setFileErr(''); setPickedFile(null); }}>{t('বাতিল')}</button>
          </div>
          {uploading && (
            <div className="muted" style={{ marginTop: 10 }}>
              {t('আপলোড হচ্ছে…')} {fmt.num(Math.round((uploading.done / uploading.total) * 100))}%
            </div>
          )}
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো শীট দেওয়া হয়নি।')}</EmptyState>
      ) : (
        // Selected division's classes first (DB order), then any
        // other class that still has sheets, so nothing is hidden.
        [...classNames, ...Array.from(new Set(list.map((sh) => sh.className))).filter((c) => !classNames.includes(c))].map((c) => {
          const rows = list.filter((sh) => sh.className === c);
          if (rows.length === 0) return null;
          return (
            <div key={c} style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 17 }}>
                {fmt.classLabel(c, labelBn(c))} {t('শ্রেণি')} <span className="muted">({fmt.num(rows.length)})</span>
              </h2>
              <div className="notice-list">
                {rows.map((sh, i) => (
                  <article className="notice-card" key={sh.id}>
                    <div className="notice-head">
                      <b>{fmt.num(i + 1)}. {sh.title}</b>
                      <span className="muted">{sh.date ? fmt.date(sh.date) || sh.date : ''}</span>
                    </div>
                    <p className="muted" style={{ margin: '4px 0 0' }}>
                      {sh.subject} • {sh.fileName} • {kb(sh.sizeBytes)}
                    </p>
                    <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <a
                        className="btn small"
                        href={`/api/student/sheets/${sh.id}/file`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('দেখুন / ডাউনলোড')}
                      </a>
                      <span style={{ flex: 1 }} />
                      <button type="button" className="btn small danger" onClick={() => del(sh.id)}>{t('মুছুন')}</button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
