'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  api,
  type ApiResult,
  type DivisionInfoInput,
  type DivisionDocAdmin,
  type DivisionCourseAdmin,
  type DivisionFeatureAdmin,
} from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { ADMIN_DIVISIONS, divisionLabel, type DivisionKey } from '@/lib/divisions';
import { useDivisionSwitches, fallbackDivision } from '@/lib/divisionSwitches';

// Per-division customization — every division's public page, item by
// item, from the admin panel (the pattern the user praised on
// /admission-steps: division pills on top, each item an editable card
// with reorder / add / delete / active). Pick a division above, then edit
// its info, documents, courses and features below. The admission steps
// live on their own page (/admission-steps) and teachers/routine on
// theirs — this page links to them instead of duplicating them. The DB
// is the only source (2026-12-13): the form prefills from the
// division's DB row only, and a section with no rows is hidden on the
// public page.
const MAX_IMAGE_B64_CHARS = 1450000;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

// Blank form — prefill comes from the DB row only (load() below).
const emptyInfo = (key: DivisionKey): DivisionInfoInput => ({
  division: key,
  name: '',
  sub: '',
  tagline: '',
  about: '',
  dates: '',
  schedule: '',
  img: '',
  bannerImg: '',
});

export default function DivisionCustomizePage() {
  const { t } = useLang();
  // Only divisions switched ON in the owner panel appear here
  // (2026-12-19); if the selected one is OFF, fall back to an ON one.
  const { switches, loaded: switchesLoaded } = useDivisionSwitches();
  const onDivisions = ADMIN_DIVISIONS.filter((d) => switches[d.key]);
  const [division, setDivision] = useState<DivisionKey>('coaching');
  useEffect(() => {
    if (!switchesLoaded || switches[division]) return;
    const fb = fallbackDivision(switches, ADMIN_DIVISIONS.map((d) => d.key));
    if (fb) setDivision(fb);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [switchesLoaded, switches]);
  const [info, setInfo] = useState<DivisionInfoInput>(() => emptyInfo('coaching'));
  const [infoSaved, setInfoSaved] = useState(false);
  const [docs, setDocs] = useState<DivisionDocAdmin[]>([]);
  const [courses, setCourses] = useState<DivisionCourseAdmin[]>([]);
  const [features, setFeatures] = useState<DivisionFeatureAdmin[]>([]);
  const [docDrafts, setDocDrafts] = useState<Record<number, string>>({});
  const [courseDrafts, setCourseDrafts] = useState<Record<number, { name: string; detail: string; fee: string }>>({});
  const [featureDrafts, setFeatureDrafts] = useState<Record<number, { title: string; text: string }>>({});
  const [newDoc, setNewDoc] = useState('');
  const [newCourse, setNewCourse] = useState({ name: '', detail: '', fee: '' });
  const [newFeature, setNewFeature] = useState({ title: '', text: '' });
  const [fileName, setFileName] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async (key: DivisionKey) => {
    const [rInfo, rDocs, rCourses, rFeatures] = await Promise.all([
      api.getDivisionInfo(key),
      api.listDivisionDocs(key),
      api.listDivisionCourses(key),
      api.listDivisionFeatures(key),
    ]);
    if (rInfo.ok && rInfo.data) {
      const d = rInfo.data;
      setInfo({
        division: key, name: d.name, sub: d.sub, tagline: d.tagline,
        about: d.about, dates: d.dates, schedule: d.schedule, img: d.img,
        bannerImg: d.bannerImg || '',
      });
      setInfoSaved(true);
    } else {
      setInfo(emptyInfo(key));
      setInfoSaved(false);
    }
    if (rDocs.ok) {
      const list = [...rDocs.data].sort((a, b) => a.sortOrder - b.sortOrder || a.row - b.row);
      setDocs(list);
      const dd: Record<number, string> = {};
      list.forEach((x) => { dd[x.row] = x.text; });
      setDocDrafts(dd);
    }
    if (rCourses.ok) {
      const list = [...rCourses.data].sort((a, b) => a.sortOrder - b.sortOrder || a.row - b.row);
      setCourses(list);
      const cd: Record<number, { name: string; detail: string; fee: string }> = {};
      list.forEach((x) => { cd[x.row] = { name: x.name, detail: x.detail, fee: x.fee }; });
      setCourseDrafts(cd);
    }
    if (rFeatures.ok) {
      const list = [...rFeatures.data].sort((a, b) => a.sortOrder - b.sortOrder || a.row - b.row);
      setFeatures(list);
      const fd: Record<number, { title: string; text: string }> = {};
      list.forEach((x) => { fd[x.row] = { title: x.title, text: x.text }; });
      setFeatureDrafts(fd);
    }
    if (!rInfo.ok) setErr(rInfo.error);
    else if (!rDocs.ok) setErr(rDocs.error);
    else if (!rCourses.ok) setErr(rCourses.error);
    else if (!rFeatures.ok) setErr(rFeatures.error);
  };

  useEffect(() => {
    load(division);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [division]);

  const pickDivision = (key: DivisionKey) => {
    setDivision(key);
    setErr('');
    setMsg('');
    setNewDoc('');
    setNewCourse({ name: '', detail: '', fee: '' });
    setNewFeature({ title: '', text: '' });
    setFileName('');
  };

  const saveInfo = async () => {
    if (!info.name.trim()) {
      setErr(t('বিভাগের নাম দিন।'));
      return;
    }
    const r = await api.saveDivisionInfo({ ...info, name: info.name.trim() });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('বিভাগের তথ্য সংরক্ষিত হয়েছে।'));
    setInfoSaved(true);
    load(division);
  };

  const onPhoto = async (file: File | undefined, field: 'img' | 'bannerImg' = 'img') => {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErr(t('ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।'));
      return;
    }
    try {
      const url = await fileToDataUrl(file);
      if (url.length > MAX_IMAGE_B64_CHARS + 100) {
        setErr(t('ছবিটি ১ MB-এর বেশি বড় — ছোট ছবি আপলোড করুন।'));
        return;
      }
      setInfo((v) => ({ ...v, [field]: url }));
      setFileName(file.name);
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  // Generic reorder: swap sortOrder with the neighbour above/below.
  const move = async <T extends { row: number; sortOrder: number }>(
    list: T[],
    index: number,
    dir: -1 | 1,
    update: (id: number, body: { sortOrder: number }) => Promise<ApiResult<unknown>>,
  ) => {
    const a = list[index];
    const b = list[index + dir];
    if (!a || !b) return;
    const r1 = await update(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await update(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load(division);
  };

  const del = async (row: number, what: string, fn: (id: number) => Promise<ApiResult<unknown>>) => {
    if (!confirm(t('এই {what} মুছবেন?', { what: t(what) }))) return;
    const r = await fn(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('মুছা হয়েছে।'));
    load(division);
  };

  const toggle = async <T extends { row: number; active: boolean }>(
    item: T,
    update: (id: number, body: { active: boolean }) => Promise<ApiResult<unknown>>,
  ) => {
    const r = await update(item.row, { active: !item.active });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load(division);
  };

  const saveDoc = async (row: number) => {
    const cur = docs.find((x) => x.row === row);
    const text = (docDrafts[row] || '').trim();
    if (!cur || text === cur.text) return;
    if (!text) {
      setErr(t('কাগজপত্রের লেখা দিন।'));
      setDocDrafts((d) => ({ ...d, [row]: cur.text }));
      return;
    }
    const r = await api.updateDivisionDoc(row, { text });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('আপডেট হয়েছে।'));
    load(division);
  };

  const addDoc = async () => {
    const text = newDoc.trim();
    if (!text) {
      setErr(t('কাগজপত্রের লেখা দিন।'));
      return;
    }
    const r = await api.createDivisionDoc({ division, text, active: true });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('যোগ হয়েছে।'));
    setNewDoc('');
    load(division);
  };

  const saveCourse = async (row: number) => {
    const cur = courses.find((x) => x.row === row);
    const draft = courseDrafts[row];
    if (!cur || !draft) return;
    const name = draft.name.trim();
    if (!name) {
      setErr(t('কোর্সের নাম দিন।'));
      setCourseDrafts((d) => ({ ...d, [row]: { name: cur.name, detail: cur.detail, fee: cur.fee } }));
      return;
    }
    if (name === cur.name && draft.detail === cur.detail && draft.fee === cur.fee) return;
    const r = await api.updateDivisionCourse(row, { name, detail: draft.detail, fee: draft.fee });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('আপডেট হয়েছে।'));
    load(division);
  };

  const addCourse = async () => {
    const name = newCourse.name.trim();
    if (!name) {
      setErr(t('কোর্সের নাম দিন।'));
      return;
    }
    const r = await api.createDivisionCourse({ division, name, detail: newCourse.detail, fee: newCourse.fee, active: true });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('যোগ হয়েছে।'));
    setNewCourse({ name: '', detail: '', fee: '' });
    load(division);
  };

  const saveFeature = async (row: number) => {
    const cur = features.find((x) => x.row === row);
    const draft = featureDrafts[row];
    if (!cur || !draft) return;
    const text = draft.text.trim();
    if (!text) {
      setErr(t('বৈশিষ্ট্যের লেখা দিন।'));
      setFeatureDrafts((d) => ({ ...d, [row]: { title: cur.title, text: cur.text } }));
      return;
    }
    if (draft.title === cur.title && text === cur.text) return;
    const r = await api.updateDivisionFeature(row, { title: draft.title, text });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('আপডেট হয়েছে।'));
    load(division);
  };

  const addFeature = async () => {
    const text = newFeature.text.trim();
    if (!text) {
      setErr(t('বৈশিষ্ট্যের লেখা দিন।'));
      return;
    }
    const r = await api.createDivisionFeature({ division, title: newFeature.title, text, active: true });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('যোগ হয়েছে।'));
    setNewFeature({ title: '', text: '' });
    load(division);
  };

  const divLabel = divisionLabel(division, switches.coreDivision);
  const fieldStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10, resize: 'vertical' };
  const rowBtns = (i: number, len: number, onMove: (dir: -1 | 1) => void) => (
    <>
      <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => onMove(-1)}>
        ↑ {t('উপরে তুলুন')}
      </button>
      <button type="button" className="btn small secondary" disabled={i === len - 1} onClick={() => onMove(1)}>
        ↓ {t('নিচে নামান')}
      </button>
    </>
  );

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('বিভাগ কাস্টমাইজ')}</h1>
      <p className="muted">
        {t('যে বিভাগে ঢুকবেন, সেই বিভাগের পেজের সবকিছু এখান থেকে বদলানো যায় — উপর থেকে নিচ পর্যন্ত, একটার পর একটা। ভর্তি প্রক্রিয়ার ধাপগুলো ')}
        <Link href="/admission-steps">{t('ভর্তি প্রক্রিয়া')}</Link>
        {t(' পেজে, আর শিক্ষক ও রুটিন তাদের নিজের পেজে বদলাতে হয়। কোনো অংশে কিছু না থাকলে সাইটে সেই অংশটি দেখাবে না।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {onDivisions.map((dv) => (
          <button
            key={dv.key}
            type="button"
            className={dv.key === division ? 'btn small' : 'btn small secondary'}
            onClick={() => pickDivision(dv.key)}
          >
            {t(divisionLabel(dv.key, switches.coreDivision))}
          </button>
        ))}
      </div>

      <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>{t(divLabel)}</h2>

      {/* ---- বিভাগের তথ্য ---- */}
      <h2 style={{ fontSize: 16, margin: '18px 0 10px' }}>{t('বিভাগের তথ্য')}</h2>
      <div className="card">
        <label>{t('বিভাগের নাম')}</label>
        <input value={info.name} onChange={(e) => setInfo((v) => ({ ...v, name: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('নামের নিচের অংশ (যেমন: বিভাগ / শিক্ষা / ট্রেনিং)')}</label>
        <input value={info.sub} onChange={(e) => setInfo((v) => ({ ...v, sub: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('ট্যাগলাইন (ছবির নিচের ছোট লাইন)')}</label>
        <input value={info.tagline} onChange={(e) => setInfo((v) => ({ ...v, tagline: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('বিবরণ (পেজের উপরের লেখা)')}</label>
        <textarea value={info.about} onChange={(e) => setInfo((v) => ({ ...v, about: e.target.value }))} rows={3} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('ভর্তির তারিখ')}</label>
        <input value={info.dates} onChange={(e) => setInfo((v) => ({ ...v, dates: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('ক্লাসের সময়')}</label>
        <input value={info.schedule} onChange={(e) => setInfo((v) => ({ ...v, schedule: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('বিভাগের ছবি')}</label>
        {info.img ? (
          <div style={{ margin: '6px 0' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={info.img} alt="" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 10, border: '1px solid #c9d4e2' }} />
          </div>
        ) : null}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <label className="btn small secondary" style={{ cursor: 'pointer' }}>
            {t('ছবি বদলান')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => onPhoto(e.target.files?.[0])}
            />
          </label>
          {fileName ? <span className="muted" style={{ fontSize: 13 }}>{fileName}</span> : null}
        </div>
        <div style={{ height: 10 }} />
        <label>{t('অথবা ছবির পথ (যেমন: /divisions/coaching.webp)')}</label>
        <input value={info.img.startsWith('data:') ? '' : info.img} placeholder="/divisions/coaching.webp" onChange={(e) => setInfo((v) => ({ ...v, img: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('বিভাগ পেজের ব্যানার ছবি (খালি রাখলে বিভাগের ছবিটাই ব্যানারে দেখাবে)')}</label>
        {info.bannerImg ? (
          <div style={{ margin: '6px 0' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={info.bannerImg} alt="" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 10, border: '1px solid #c9d4e2' }} />
          </div>
        ) : null}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <label className="btn small secondary" style={{ cursor: 'pointer' }}>
            {t('ব্যানার ছবি বদলান')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => onPhoto(e.target.files?.[0], 'bannerImg')}
            />
          </label>
          {info.bannerImg ? (
            <button type="button" className="btn small danger" onClick={() => setInfo((v) => ({ ...v, bannerImg: '' }))}>
              {t('ব্যানার ছবি মুছুন')}
            </button>
          ) : null}
        </div>
        <div style={{ height: 10 }} />
        <label>{t('অথবা ব্যানার ছবির পথ (যেমন: /divisions/coaching-banner-desktop.png)')}</label>
        <input value={info.bannerImg.startsWith('data:') ? '' : info.bannerImg} placeholder="/divisions/coaching-banner-desktop.png" onChange={(e) => setInfo((v) => ({ ...v, bannerImg: e.target.value }))} style={fieldStyle} />
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={saveInfo}>{t('তথ্য সংরক্ষণ করুন')}</button>
          {!infoSaved ? <span className="muted" style={{ marginLeft: 10, fontSize: 13 }}>{t('এখনো সংরক্ষিত হয়নি — সংরক্ষণ না করা পর্যন্ত সাইটে এই বিভাগের কার্ড দেখাবে না।')}</span> : null}
        </div>
      </div>

      {/* ---- প্রয়োজনীয় কাগজপত্র ---- */}
      <h2 style={{ fontSize: 16, margin: '22px 0 10px' }}>{t('প্রয়োজনীয় কাগজপত্র')}</h2>
      {docs.length === 0 ? (
        <EmptyState kind="generic">{t('এই বিভাগে এখনো কোনো কাগজপত্র যোগ করা হয়নি — সাইটে এই অংশটি দেখাবে না।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {docs.map((x, i) => (
            <article className="notice-card" key={x.row}>
              <textarea
                value={docDrafts[x.row] ?? x.text}
                onChange={(e) => setDocDrafts((d) => ({ ...d, [x.row]: e.target.value }))}
                onBlur={() => saveDoc(x.row)}
                rows={2}
                style={fieldStyle}
              />
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={x.active} onChange={() => toggle(x, (id, b) => api.updateDivisionDoc(id, b))} />
                  {t('সক্রিয়')}
                </label>
                <span style={{ flex: 1 }} />
                {rowBtns(i, docs.length, (dir) => move(docs, i, dir, (id, b) => api.updateDivisionDoc(id, b)))}
                <button type="button" className="btn small danger" onClick={() => del(x.row, t('কাগজপত্রটি'), (id) => api.deleteDivisionDoc(id))}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="card" style={{ marginTop: 16 }}>
        <label>{t('নতুন কাগজপত্র')}</label>
        <textarea value={newDoc} onChange={(e) => setNewDoc(e.target.value)} rows={2} style={fieldStyle} />
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={addDoc}>{t('কাগজপত্র যোগ করুন')}</button>
        </div>
      </div>

      {/* ---- কোর্স ও শ্রেণি ---- */}
      <h2 style={{ fontSize: 16, margin: '22px 0 10px' }}>{t('কোর্স ও শ্রেণি')}</h2>
      <p className="muted">{t('কোচিং বিভাগের ক্ষেত্রে এখানকার বেতনই ব্যাচ কার্ডে দেখায়।')}</p>
      {courses.length === 0 ? (
        <EmptyState kind="generic">{t('এই বিভাগে এখনো কোনো কোর্স যোগ করা হয়নি — সাইটে এই অংশটি দেখাবে না।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {courses.map((x, i) => {
            const draft = courseDrafts[x.row] || { name: x.name, detail: x.detail, fee: x.fee };
            return (
              <article className="notice-card" key={x.row}>
                <label>{t('নাম')}</label>
                <input
                  value={draft.name}
                  onChange={(e) => setCourseDrafts((d) => ({ ...d, [x.row]: { ...draft, name: e.target.value } }))}
                  onBlur={() => saveCourse(x.row)}
                  style={fieldStyle}
                />
                <div style={{ height: 10 }} />
                <label>{t('বিবরণ')}</label>
                <textarea
                  value={draft.detail}
                  onChange={(e) => setCourseDrafts((d) => ({ ...d, [x.row]: { ...draft, detail: e.target.value } }))}
                  onBlur={() => saveCourse(x.row)}
                  rows={2}
                  style={fieldStyle}
                />
                <div style={{ height: 10 }} />
                <label>{t('মাসিক ফি (খালি রাখলে ফি দেখাবে না)')}</label>
                <input
                  value={draft.fee}
                  onChange={(e) => setCourseDrafts((d) => ({ ...d, [x.row]: { ...draft, fee: e.target.value } }))}
                  onBlur={() => saveCourse(x.row)}
                  style={fieldStyle}
                />
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
                    <input type="checkbox" style={{ width: 'auto' }} checked={x.active} onChange={() => toggle(x, (id, b) => api.updateDivisionCourse(id, b))} />
                    {t('সক্রিয়')}
                  </label>
                  <span style={{ flex: 1 }} />
                  {rowBtns(i, courses.length, (dir) => move(courses, i, dir, (id, b) => api.updateDivisionCourse(id, b)))}
                  <button type="button" className="btn small danger" onClick={() => del(x.row, t('কোর্সটি'), (id) => api.deleteDivisionCourse(id))}>{t('মুছুন')}</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <div className="card" style={{ marginTop: 16 }}>
        <label>{t('নতুন কোর্সের নাম')}</label>
        <input value={newCourse.name} onChange={(e) => setNewCourse((v) => ({ ...v, name: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('বিবরণ')}</label>
        <textarea value={newCourse.detail} onChange={(e) => setNewCourse((v) => ({ ...v, detail: e.target.value }))} rows={2} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('মাসিক ফি')}</label>
        <input value={newCourse.fee} onChange={(e) => setNewCourse((v) => ({ ...v, fee: e.target.value }))} style={fieldStyle} />
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={addCourse}>{t('কোর্স যোগ করুন')}</button>
        </div>
      </div>

      {/* ---- আমাদের বৈশিষ্ট্য ---- */}
      <h2 style={{ fontSize: 16, margin: '22px 0 10px' }}>{t('আমাদের বৈশিষ্ট্য')}</h2>
      {features.length === 0 ? (
        <EmptyState kind="generic">{t('এই বিভাগে এখনো কোনো বৈশিষ্ট্য যোগ করা হয়নি — সাইটে এই অংশটি দেখাবে না।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {features.map((x, i) => {
            const draft = featureDrafts[x.row] || { title: x.title, text: x.text };
            return (
              <article className="notice-card" key={x.row}>
                <label>{t('শিরোনাম (ঐচ্ছিক)')}</label>
                <input
                  value={draft.title}
                  onChange={(e) => setFeatureDrafts((d) => ({ ...d, [x.row]: { ...draft, title: e.target.value } }))}
                  onBlur={() => saveFeature(x.row)}
                  style={fieldStyle}
                />
                <div style={{ height: 10 }} />
                <label>{t('বিবরণ')}</label>
                <textarea
                  value={draft.text}
                  onChange={(e) => setFeatureDrafts((d) => ({ ...d, [x.row]: { ...draft, text: e.target.value } }))}
                  onBlur={() => saveFeature(x.row)}
                  rows={2}
                  style={fieldStyle}
                />
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 14 }}>
                    <input type="checkbox" style={{ width: 'auto' }} checked={x.active} onChange={() => toggle(x, (id, b) => api.updateDivisionFeature(id, b))} />
                    {t('সক্রিয়')}
                  </label>
                  <span style={{ flex: 1 }} />
                  {rowBtns(i, features.length, (dir) => move(features, i, dir, (id, b) => api.updateDivisionFeature(id, b)))}
                  <button type="button" className="btn small danger" onClick={() => del(x.row, t('বৈশিষ্ট্যটি'), (id) => api.deleteDivisionFeature(id))}>{t('মুছুন')}</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <div className="card" style={{ marginTop: 16 }}>
        <label>{t('নতুন বৈশিষ্ট্যের শিরোনাম (ঐচ্ছিক)')}</label>
        <input value={newFeature.title} onChange={(e) => setNewFeature((v) => ({ ...v, title: e.target.value }))} style={fieldStyle} />
        <div style={{ height: 10 }} />
        <label>{t('বিবরণ')}</label>
        <textarea value={newFeature.text} onChange={(e) => setNewFeature((v) => ({ ...v, text: e.target.value }))} rows={2} style={fieldStyle} />
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={addFeature}>{t('বৈশিষ্ট্য যোগ করুন')}</button>
        </div>
      </div>
    </div>
  );
}
