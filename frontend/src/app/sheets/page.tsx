'use client';

import { useEffect, useState } from 'react';
import { api, type StudySheetAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { CLASS_ORDER, classBn, fmtDateBn, toBn, todayStr } from '@/lib/utils';

// Study sheets (admin, 2026-12-08): upload a class's study sheet (PDF) so
// that class's students see it in their dashboard's শীট section — in the
// in-app reader, or downloaded. PDFs are stored in the database (BYTEA),
// max 3MB. One sheet per class + subject + chapter; the list shows all
// classes, grouped in class order (Five–Ten).
const MAX_PDF_BYTES = 3 * 1024 * 1024;

interface SheetForm {
  className: string;
  subject: string;
  title: string;
  date: string;
  sortOrder: string;
  fileName: string;
  file: string;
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
  const [list, setList] = useState<StudySheetAdmin[]>([]);
  const [form, setForm] = useState<SheetForm | null>(null);
  const [fileErr, setFileErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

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
      setFileErr(t('PDF সর্বোচ্চ ৩ MB হতে পারবে।'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) =>
        prev ? { ...prev, file: String(reader.result || ''), fileName: file.name } : prev,
      );
      setFileErr('');
    };
    reader.readAsDataURL(file);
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
    if (!form.file) {
      setErr(t('PDF ফাইল বেছে নিন।'));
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
        onClick={() => { setForm(emptyForm()); setErr(''); setMsg(''); setFileErr(''); }}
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
                {CLASS_ORDER.map((c) => (
                  <option key={c} value={c}>{classBn(c)} {t('শ্রেণি')}</option>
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
              {form.fileName ? `${t('বেছে নেওয়া হয়েছে:')} ${form.fileName}` : t('PDF — সর্বোচ্চ ৩ MB।')}
            </div>
            {fileErr && <div className="err" style={{ marginTop: 8 }}>{fileErr}</div>}
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <button type="button" className="btn" disabled={busy} onClick={save}>
              {busy ? t('আপলোড হচ্ছে…') : t('শীট যোগ করুন')}
            </button>
            <button type="button" className="btn secondary" onClick={() => { setForm(null); setFileErr(''); }}>{t('বাতিল')}</button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো শীট দেওয়া হয়নি।')}</EmptyState>
      ) : (
        CLASS_ORDER.map((c) => {
          const rows = list.filter((sh) => sh.className === c);
          if (rows.length === 0) return null;
          return (
            <div key={c} style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 17 }}>
                {classBn(c)} {t('শ্রেণি')} <span className="muted">({toBn(rows.length)})</span>
              </h2>
              <div className="notice-list">
                {rows.map((sh, i) => (
                  <article className="notice-card" key={sh.id}>
                    <div className="notice-head">
                      <b>{toBn(i + 1)}. {sh.title}</b>
                      <span className="muted">{sh.date ? fmtDateBn(sh.date) || sh.date : ''}</span>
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
