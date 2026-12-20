'use client';

import { useEffect, useState } from 'react';
import { api, type ClassInfo, type ClassTemplate, type FeeSetupRow, type Settings } from '@/lib/api';
import { ADMIN_DIVISIONS, divisionLabel, type DivisionKey } from '@/lib/divisions';
import { useDivisionSwitches, fallbackDivision } from '@/lib/divisionSwitches';
import { clearClassCache, useSelectedDivisionKey } from '@/lib/useClasses';
import { useAuth } from '@/components/AuthProvider';
import { useBootstrap } from '@/components/BootstrapProvider';
import { useLang, useFmt, type Lang } from '@/lib/i18n';

export default function SettingsPage() {
  const { bootstrap, reload } = useBootstrap();
  const { user, loading: authLoading } = useAuth();
  const { t, lang, setLang } = useLang();
  const fmt = useFmt();
  const [s, setS] = useState<Settings | null>(null);
  const [fees, setFees] = useState<FeeSetupRow[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  // Class list + fee setup are per division (2026-12-13). Settings is
  // a shared admin page, so it carries its own division selector;
  // ?division= (when present) is the starting selection.
  const paramDivision = useSelectedDivisionKey();
  const [divisionKey, setDivisionKey] = useState('coaching');
  const [divisionTouched, setDivisionTouched] = useState(false);
  useEffect(() => {
    if (!divisionTouched) setDivisionKey(paramDivision);
  }, [paramDivision, divisionTouched]);
  // Only divisions switched ON in the owner panel are offered here
  // (Rakibul, 2026-12-13); fail-open all-ON until switches load.
  // If the selected division is OFF, fall back to an active one.
  const { switches: divisionSwitches, loaded: switchesLoaded } = useDivisionSwitches();
  const activeDivisions = ADMIN_DIVISIONS.filter((d) => divisionSwitches[d.key]);
  useEffect(() => {
    if (!switchesLoaded) return;
    if (!divisionSwitches[divisionKey as DivisionKey]) {
      const fb = fallbackDivision(divisionSwitches, ADMIN_DIVISIONS.map((d) => d.key));
      if (fb) setDivisionKey(fb);
    }
  }, [switchesLoaded, divisionSwitches, divisionKey]);
  const [newClassLabel, setNewClassLabel] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [newClass, setNewClass] = useState('');

  const load = async () => {
    const r = await api.get<Settings>('/api/settings');
    if (r.ok) setS(r.data);
    else setErr(r.error);
    const f = await api.get<FeeSetupRow[]>('/api/fee-setup?division=' + encodeURIComponent(divisionKey));
    if (f.ok) setFees(f.data);
    const c = await api.get<ClassInfo[] | string[]>('/api/classes?division=' + encodeURIComponent(divisionKey));
    if (c.ok) {
      // Legacy backend answers plain names — normalise to rows.
      setClasses((c.data as unknown[]).map((x, i) =>
        typeof x === 'string'
          ? { division: divisionKey, name: x, labelBn: x, sortOrder: i + 1 }
          : (x as ClassInfo),
      ));
    }
  };
  useEffect(() => {
    // Settings are Super Admin only (the backend also returns 403 for
    // Admins) — do not even load the form data for anyone else.
    if (!authLoading && user?.role === 'SUPER_ADMIN') load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, divisionKey]);

  const save = async () => {
    if (!s) return;
    const r = await api.post<{ saved: boolean }>('/api/settings', s);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('সেটিংস সংরক্ষিত হয়েছে।'));
    reload();
  };

  const saveFee = async (row: FeeSetupRow) => {
    const r = await api.post<{ className: string; monthlyFee: number }>('/api/fee-setup', {
      division: divisionKey,
      className: row.className,
      monthlyFee: Number(row.monthlyFee),
      admissionFee: Number(row.admissionFee || 0),
      otherFee: Number(row.otherFee || 0),
      examFee: Number(row.examFee || 0),
      sheetFee: Number(row.sheetFee || 0),
    });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('{cls}-এর ফি সংরক্ষিত হয়েছে।', { cls: row.className }));
    load();
  };

  const setSocial = (field: 'facebook' | 'instagram' | 'youtube' | 'tiktok' | 'twitter', value: string) => {
    if (!s) return;
    setS({
      ...s,
      social: {
        facebook: '', instagram: '', youtube: '', tiktok: '', twitter: '',
        ...(s.social || {}),
        [field]: value,
      },
    });
  };
  // Principal card picture upload: downscale to max 1200px wide JPEG
  // so the data URL stored in the Setting row stays small; the card
  // shows at max-width 560px on the homepage.
  const onPrincipalCardFile = (file: File | null) => {
    if (!file || !s) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1200 / img.naturalWidth);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setS((prev) => (prev ? { ...prev, principalCardImage: canvas.toDataURL('image/jpeg', 0.88) } : prev));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };
  // Institution logo upload: downscale to max 512px so the data URL
  // stored in the Setting row stays small; the logo shows in the
  // header/footer/login and as the favicon on this domain. PNG/WebP
  // keep transparency; other formats become JPEG on white.
  const onLogoFile = (file: File | null) => {
    if (!file || !s) return;
    const keepAlpha = /png|webp|gif/.test(file.type);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        if (!keepAlpha) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = keepAlpha
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.9);
        setS((prev) => (prev ? { ...prev, logoImage: dataUrl } : prev));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };
  // Homepage hero background upload: downscale to max 1600px wide
  // JPEG so the data URL stored in the Setting row stays small; the
  // picture sits behind the slogan on the green-gold homepage hero.
  const onHeroFile = (file: File | null) => {
    if (!file || !s) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1600 / img.naturalWidth);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setS((prev) => (prev ? { ...prev, heroImage: canvas.toDataURL('image/jpeg', 0.85) } : prev));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };
  const setProration = (field: 'reducedFromDay' | 'officeFromDay' | 'percent', value: number) => {
    if (!s) return;
    setS({
      ...s,
      proration: {
        reducedFromDay: 0, officeFromDay: 0, percent: 0,
        ...(s.proration || {}),
        [field]: value,
      },
    });
  };

  // New-class section template (Setting JSON): edited as plain lines —
  // one item per line; pair sections use "শিরোনাম | বিবরণ" per line.
  // The raw text lives here so typing a trailing newline is not eaten
  // by the parse; every change also updates s.classTemplate, which the
  // normal save() posts.
  const [tplText, setTplText] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    if (!s || tplText) return;
    const tpl = s.classTemplate;
    const pairs = (list?: { title: string; description: string }[]) =>
      (list || []).map((x) => `${x.title} | ${x.description}`).join('\n');
    setTplText({
      features: (tpl?.features || []).join('\n'),
      featuresSsc: (tpl?.featuresSsc || []).join('\n'),
      accordion: pairs(tpl?.accordion),
      exclusive: pairs(tpl?.exclusive),
      faq: (tpl?.faq || []).map((x) => `${x.question} | ${x.answer}`).join('\n'),
      syllabusTopics: tpl?.syllabusTopics || '',
      paymentInfo: tpl?.paymentInfo || '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);
  const setTplField = (field: string, value: string) => {
    if (!s) return;
    const nextText = { ...(tplText || {}), [field]: value };
    setTplText(nextText);
    const lines = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean);
    const pairLines = (v: string) =>
      lines(v).map((line) => {
        const i = line.indexOf('|');
        return i < 0
          ? { title: line, description: '' }
          : { title: line.slice(0, i).trim(), description: line.slice(i + 1).trim() };
      });
    const classTemplate: ClassTemplate = {
      features: lines(nextText.features || ''),
      featuresSsc: lines(nextText.featuresSsc || ''),
      accordion: pairLines(nextText.accordion || ''),
      exclusive: pairLines(nextText.exclusive || ''),
      faq: pairLines(nextText.faq || '').map((x) => ({ question: x.title, answer: x.description })),
      syllabusTopics: (nextText.syllabusTopics || '').trim(),
      paymentInfo: (nextText.paymentInfo || '').trim(),
    };
    setS({ ...s, classTemplate });
  };

  const addClass = async () => {
    if (!newClass.trim()) return;
    const r = await api.post<{ className: string }>('/api/classes', {
      name: newClass.trim(),
      labelBn: newClassLabel.trim(),
      division: divisionKey,
    });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setNewClass('');
    setNewClassLabel('');
    clearClassCache();
    load();
    reload();
  };

  const delClass = async (n: string) => {
    if (!confirm(n + ' ' + t('শ্রেণি মুছবেন?'))) return;
    const r = await api.del<{ deleted: boolean }>(
      '/api/classes/' + encodeURIComponent(n) + '?division=' + encodeURIComponent(divisionKey),
    );
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    clearClassCache();
    load();
    reload();
  };

  if (authLoading) return <p>{t('লোড হচ্ছে…')}</p>;

  if (user?.role !== 'SUPER_ADMIN') {
    return (
      <div>
        <h1 style={{ fontSize: 19 }}>{t('সেটিংস')}</h1>
        <div className="err">{t('এই পাতা দেখার অনুমতি নেই।')}</div>
      </div>
    );
  }

  if (!s) return <p>{t('লোড হচ্ছে…')}</p>;

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('সেটিংস')}</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <p>
        {t('ডেটা মোড:')}{' '}
        <span className="badge">{bootstrap?.mode === 'postgres' ? t('PostgreSQL (নিজস্ব ডেটাবেস)') : bootstrap?.mode || '—'}</span>{' '}
        <span className="muted">{t('— এই ওয়েবসাইটের তথ্য নিজস্ব PostgreSQL-এ থাকে; Google Sheet-এর সাথে সিঙ্ক হয় না।')}</span>
      </p>
      <div className="panel">
        <h2>{t('ভাষা')}</h2>
        <p className="muted">{t('ভাষা পরিবর্তন করলে অ্যাডমিন প্যানেলের ভাষা বদলে যাবে। প্রথম পাতা সবসময় বাংলায় থাকবে।')}</p>
        <p>
          {t('বর্তমান ভাষা')}: <b>{lang === 'bn' ? 'বাংলা' : 'English'}</b>
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className={lang === 'bn' ? 'btn' : 'btn secondary'} onClick={() => setLang('bn' as Lang)}>
            বাংলা
          </button>
          <button className={lang === 'en' ? 'btn' : 'btn secondary'} onClick={() => setLang('en' as Lang)}>
            English
          </button>
        </div>
      </div>
      <div className="panel">
        <h2>{t('সাধারণ তথ্য')}</h2>
        <p className="muted">{t('এই তথ্যগুলো ওয়েবসাইট, রশিদ ও ভর্তি ফরমে দেখায় — এখান থেকে বদলালে সব জায়গায় বদলে যাবে।')}</p>
        <div className="row">
          <div>
            <label>{t('প্রতিষ্ঠানের নাম')}</label>
            <input value={s.instituteName} onChange={(e) => setS({ ...s, instituteName: e.target.value })} />
          </div>
          <div>
            <label>{t('প্রতিষ্ঠানের ইংরেজি নাম')}</label>
            <input value={s.instituteNameEn || ''} onChange={(e) => setS({ ...s, instituteNameEn: e.target.value })} />
          </div>
        </div>
        <div className="row">
          <div>
            <label>{t('ঠিকানা')}</label>
            <input value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} />
          </div>
          <div>
            <label>{t('ইংরেজি ঠিকানা (রশিদে)')}</label>
            <input value={s.addressEn || ''} onChange={(e) => setS({ ...s, addressEn: e.target.value })} />
          </div>
          <div>
            <label>{t('শিক্ষাবর্ষ')}</label>
            <input value={s.session} onChange={(e) => setS({ ...s, session: e.target.value })} />
          </div>
        </div>
        <div className="row">
          <div>
            <label>{t('স্লোগান')}</label>
            <input value={s.slogan || ''} onChange={(e) => setS({ ...s, slogan: e.target.value })} />
          </div>
        </div>
        <label>{t('লক্ষ্য উদ্দেশ্য (প্রথম পাতায়)')}</label>
        <textarea rows={3} value={s.goalText || ''} onChange={(e) => setS({ ...s, goalText: e.target.value })} />
        <label>{t('প্রতিষ্ঠানের লোগো')}</label>
        <p className="muted">
          {t('এই লোগোটা ওয়েবসাইটের উপরে, নিচে, লগইন পাতায় আর ব্রাউজার ট্যাবের ছোট আইকনে দেখাবে। লোগো না বসালে প্রতিষ্ঠানের নামের প্রথম অক্ষর দেখাবে।')}
        </p>
        {s.logoImage ? (
          <p>
            <img
              src={s.logoImage}
              alt={t('প্রতিষ্ঠানের লোগো')}
              style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%', display: 'block' }}
            />
          </p>
        ) : null}
        <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="file"
            accept="image/*"
            aria-label={t('প্রতিষ্ঠানের লোগো')}
            onChange={(e) => onLogoFile(e.target.files?.[0] || null)}
          />
          {s.logoImage ? (
            <button type="button" className="btn secondary" onClick={() => setS({ ...s, logoImage: '' })}>
              {t('ছবি মুছুন')}
            </button>
          ) : null}
        </p>
        <label>{t('হোমপেজের উপরের ছবি (hero background)')}</label>
        <p className="muted">
          {t('এই ছবিটা প্রথম পাতার উপরের সবুজ অংশের পেছনে দেখাবে, স্লোগান ও লেখা ছবির উপরেই থাকবে। ছবি না বসালে আগের সবুজ রঙই থাকবে। চওড়া ছবি (যেমন বিল্ডিংয়ের ছবি) ভালো দেখাবে।')}
        </p>
        {s.heroImage ? (
          <p>
            <img
              src={s.heroImage}
              alt={t('হোমপেজের উপরের ছবি (hero background)')}
              style={{ width: '100%', maxWidth: 480, borderRadius: 16, display: 'block' }}
            />
          </p>
        ) : null}
        <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="file"
            accept="image/*"
            aria-label={t('হোমপেজের উপরের ছবি (hero background)')}
            onChange={(e) => onHeroFile(e.target.files?.[0] || null)}
          />
          {s.heroImage ? (
            <button type="button" className="btn secondary" onClick={() => setS({ ...s, heroImage: '' })}>
              {t('ছবি মুছুন')}
            </button>
          ) : null}
        </p>
        <div className="row">
          <div>
            <label>{t('প্রিন্সিপালের নাম (প্রথম পাতায়)')}</label>
            <input value={s.principalName || ''} onChange={(e) => setS({ ...s, principalName: e.target.value })} />
          </div>
          <div>
            <label>{t('প্রিন্সিপালের পদবি (প্রথম পাতায়)')}</label>
            <input value={s.principalTitle || ''} onChange={(e) => setS({ ...s, principalTitle: e.target.value })} />
          </div>
        </div>
        <label>{t('প্রিন্সিপালের ঠিকানা (প্রথম পাতায়)')}</label>
        <input value={s.principalAddress || ''} onChange={(e) => setS({ ...s, principalAddress: e.target.value })} />
        <p className="muted">
          {t('এই নাম, পদবি ও ঠিকানা প্রথম পাতায় প্রিন্সিপালের বাণীর নিচে দেখাবে। নাম বা পদবি খালি রাখলে পরিচালকের তথ্য থেকে দেখাবে; ঠিকানা খালি রাখলে ঠিকানা দেখাবে না।')}
        </p>
        <label>{t('প্রতিষ্ঠান প্রধানের বাণী (নতুন টেমপ্লেটের প্রথম পাতায়)')}</label>
        <textarea rows={5} value={s.principalMessage || ''} onChange={(e) => setS({ ...s, principalMessage: e.target.value })} />
        <label>{t('প্রতিষ্ঠান প্রধানের কার্ড ছবি (নতুন টেমপ্লেটের প্রথম পাতায়)')}</label>
        <p className="muted">
          {t('ডিজাইন করা পুরো কার্ডের ছবি বসালে প্রথম পাতায় হুবহু সেই ছবিটাই দেখাবে। ছবি না থাকলে পরিচালকের ছবি ও নাম দিয়ে কার্ড তৈরি হবে।')}
        </p>
        {s.principalCardImage ? (
          <p>
            <img
              src={s.principalCardImage}
              alt={t('প্রতিষ্ঠান প্রধানের কার্ড ছবি (নতুন টেমপ্লেটের প্রথম পাতায়)')}
              style={{ width: '100%', maxWidth: 320, borderRadius: 16, display: 'block' }}
            />
          </p>
        ) : null}
        <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="file"
            accept="image/*"
            aria-label={t('প্রতিষ্ঠান প্রধানের কার্ড ছবি (নতুন টেমপ্লেটের প্রথম পাতায়)')}
            onChange={(e) => onPrincipalCardFile(e.target.files?.[0] || null)}
          />
          {s.principalCardImage ? (
            <button type="button" className="btn secondary" onClick={() => setS({ ...s, principalCardImage: '' })}>
              {t('ছবি মুছুন')}
            </button>
          ) : null}
        </p>
        <button className="btn" onClick={save}>
          {t('সংরক্ষণ')}
        </button>
      </div>
      <div className="panel">
        <h2>{t('যোগাযোগ')}</h2>
        <div className="row">
          <div>
            <label>{t('ফোন')}</label>
            <input value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} />
          </div>
          <div>
            <label>{t('ইমেইল')}</label>
            <input value={s.email} onChange={(e) => setS({ ...s, email: e.target.value })} />
          </div>
        </div>
        <div className="row">
          <div>
            <label>{t('বিকাশ সেন্ড মানি নম্বর')}</label>
            <input value={s.bkashNumber || ''} onChange={(e) => setS({ ...s, bkashNumber: e.target.value })} />
          </div>
          <div>
            <label>{t('নগদ সেন্ড মানি নম্বর')}</label>
            <input value={s.nagadNumber || ''} onChange={(e) => setS({ ...s, nagadNumber: e.target.value })} />
          </div>
        </div>
        <label>{t('ম্যাপ লোকেশন (Google Maps লিংক)')}</label>
        <input
          value={s.mapLink || ''}
          onChange={(e) => setS({ ...s, mapLink: e.target.value })}
          placeholder="https://maps.app.goo.gl/…"
        />
        <p className="muted">
          {t('Google Maps-এ প্রতিষ্ঠানের জায়গায় পিন বসিয়ে Share → Copy link করে সেই লিংক এখানে পেস্ট করুন। অথবা শুধু অক্ষাংশ,দ্রাঘিমাংশ (যেমন 24.057,89.353) লিখলেও হবে। খালি রাখলে নিচের অক্ষাংশ/দ্রাঘিমাংশ, তা না থাকলে ঠিকানা দিয়ে ম্যাপ খুলবে।')}
        </p>
        <div className="row">
          <div>
            <label>{t('ম্যাপ অক্ষাংশ (latitude)')}</label>
            <input value={s.mapLat || ''} onChange={(e) => setS({ ...s, mapLat: e.target.value })} />
          </div>
          <div>
            <label>{t('ম্যাপ দ্রাঘিমাংশ (longitude)')}</label>
            <input value={s.mapLng || ''} onChange={(e) => setS({ ...s, mapLng: e.target.value })} />
          </div>
        </div>
        <button className="btn" onClick={save}>
          {t('সংরক্ষণ')}
        </button>
      </div>
      <div className="panel">
        <h2>{t('সোশ্যাল লিংক')}</h2>
        <p className="muted">{t('খালি রাখলে ওই আইকনটি ফুটারে দেখাবে না।')}</p>
        <div className="row">
          <div>
            <label>Facebook</label>
            <input value={s.social?.facebook || ''} onChange={(e) => setSocial('facebook', e.target.value)} placeholder="https://www.facebook.com/…" />
          </div>
          <div>
            <label>Instagram</label>
            <input value={s.social?.instagram || ''} onChange={(e) => setSocial('instagram', e.target.value)} placeholder="https://www.instagram.com/…" />
          </div>
        </div>
        <div className="row">
          <div>
            <label>YouTube</label>
            <input value={s.social?.youtube || ''} onChange={(e) => setSocial('youtube', e.target.value)} placeholder="https://www.youtube.com/…" />
          </div>
          <div>
            <label>TikTok</label>
            <input value={s.social?.tiktok || ''} onChange={(e) => setSocial('tiktok', e.target.value)} placeholder="https://www.tiktok.com/…" />
          </div>
          <div>
            <label>Twitter / X</label>
            <input value={s.social?.twitter || ''} onChange={(e) => setSocial('twitter', e.target.value)} placeholder="https://x.com/…" />
          </div>
        </div>
        <button className="btn" onClick={save}>
          {t('সংরক্ষণ')}
        </button>
      </div>
      <div className="panel">
        <h2>{t('ভর্তি ফি সেটিংস')}</h2>
        <div className="row">
          <div>
            <label>{t('ভর্তি ফরম ফি (অনলাইন আবেদনে, ০ = ফ্রি)')}</label>
            <input type="number" min="0" value={s.admissionFormFee ?? 0} onChange={(e) => setS({ ...s, admissionFormFee: Number(e.target.value) })} />
          </div>
          <div>
            <label>{t('ভর্তি ফি (পুরনো সেটিং — অনলাইন ফরমে ব্যবহৃত হয় না)')}</label>
            <input type="number" value={s.admissionFee || 0} onChange={(e) => setS({ ...s, admissionFee: Number(e.target.value) })} />
          </div>
        </div>
        <p className="muted">{t('ভর্তির মাসের বেতন কমানোর নিয়ম: যে তারিখ থেকে কম বেতন, যে তারিখ থেকে অফিস নির্ধারণ করবে, আর কম বেতন কত শতাংশ।')}</p>
        <div className="row">
          <div>
            <label>{t('কম বেতন শুরুর তারিখ')}</label>
            <input type="number" min="0" max="31" value={s.proration?.reducedFromDay ?? 0} onChange={(e) => setProration('reducedFromDay', Number(e.target.value))} />
          </div>
          <div>
            <label>{t('অফিস নির্ধারণ শুরুর তারিখ')}</label>
            <input type="number" min="0" max="31" value={s.proration?.officeFromDay ?? 0} onChange={(e) => setProration('officeFromDay', Number(e.target.value))} />
          </div>
          <div>
            <label>{t('কম বেতনের শতাংশ (%)')}</label>
            <input type="number" min="0" max="100" value={s.proration?.percent ?? 0} onChange={(e) => setProration('percent', Number(e.target.value))} />
          </div>
        </div>
        <button className="btn" onClick={save}>
          {t('সংরক্ষণ')}
        </button>
      </div>
      <div className="panel">
        <h2>{t('বিভাগ')}</h2>
        <p className="muted">{t('শ্রেণি তালিকা ও ফি সেটআপ বিভাগ অনুযায়ী আলাদা — যে বিভাগেরটা বদলাবেন, সেটি বেছে নিন।')}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {activeDivisions.map((d) => (
            <button
              key={d.key}
              type="button"
              className={divisionKey === d.key ? 'btn small' : 'btn small secondary'}
              onClick={() => { setDivisionTouched(true); setDivisionKey(d.key); }}
            >
              {t(divisionLabel(d.key, divisionSwitches.coreDivision))}
            </button>
          ))}
        </div>
      </div>
      <div className="panel">
        <h2>{t('ফি সেটআপ (মাসিক টিউশন ফি)')}</h2>
        <p className="muted">{t('পরীক্ষার ফি ও শীট ফি শুধুমাত্র আদর্শ কোচিং বিভাগের ছাত্রদের জন্য প্রতি মাসে যোগ হয়। ৳০ থাকলে ওই ফি ধরা হয় না।')}</p>
        <div style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>{t('শ্রেণি')}</th>
              <th>{t('মাসিক ফি')}</th>
              <th>{t('পরীক্ষার ফি')}</th>
              <th>{t('শীট ফি')}</th>
              <th>{t('ভর্তি ফি')}</th>
              <th>{t('অন্যান্য')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {fees.map((f) => (
              <tr key={(f.division || divisionKey) + '|' + f.className}>
                <td>{fmt.classLabel(f.className, classes.find((c) => c.name === f.className)?.labelBn)}</td>
                <td>
                  <input
                    type="number"
                    value={f.monthlyFee}
                    onChange={(e) => setFees(fees.map((x) => (x.className === f.className ? { ...x, monthlyFee: Number(e.target.value) } : x)))}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    value={f.examFee || 0}
                    onChange={(e) => setFees(fees.map((x) => (x.className === f.className ? { ...x, examFee: Number(e.target.value) } : x)))}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    value={f.sheetFee || 0}
                    onChange={(e) => setFees(fees.map((x) => (x.className === f.className ? { ...x, sheetFee: Number(e.target.value) } : x)))}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    value={f.admissionFee || 0}
                    onChange={(e) => setFees(fees.map((x) => (x.className === f.className ? { ...x, admissionFee: Number(e.target.value) } : x)))}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    value={f.otherFee || 0}
                    onChange={(e) => setFees(fees.map((x) => (x.className === f.className ? { ...x, otherFee: Number(e.target.value) } : x)))}
                  />
                </td>
                <td>
                  <button className="btn small" onClick={() => saveFee(f)}>
                    {t('সংরক্ষণ')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
      <div className="panel">
        <h2>{t('শ্রেণি তালিকা')}</h2>
        {classes.length === 0 && <p className="muted">{t('এই বিভাগে এখনো কোনো শ্রেণি নেই — নিচে যোগ করুন।')}</p>}
        {classes.map((c) => (
          <span key={c.name} className="tag" style={{ margin: 3 }}>
            {fmt.classLabel(c.name, c.labelBn)}{' '}
            <button onClick={() => delClass(c.name)} style={{ border: 0, background: 'none', cursor: 'pointer' }}>
              ✕
            </button>
          </span>
        ))}
        <div className="row" style={{ marginTop: 10 }}>
          <div>
            <input value={newClass} onChange={(e) => setNewClass(e.target.value)} placeholder={t('নতুন শ্রেণির নাম (ইংরেজিতে, যেমন: Eleven)')} />
          </div>
          <div>
            <input value={newClassLabel} onChange={(e) => setNewClassLabel(e.target.value)} placeholder={t('বাংলা নাম (যেমন: একাদশ)')} />
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn" onClick={addClass}>
              {t('যোগ করুন')}
            </button>
          </div>
        </div>
      </div>
      <div className="panel">
        <h2>{t('রুটিনের সেটিংস')}</h2>
        <div className="row">
          <div>
            <label>{t('দিন সংখ্যা (১–৩১)')}</label>
            <input
              type="number"
              min="1"
              max="31"
              value={s.rangeDays}
              onChange={(e) => setS({ ...s, rangeDays: Number(e.target.value) })}
            />
          </div>
          <div>
            <label>{t('প্রথম দিন')}</label>
            <input type="date" value={s.rangeStart} onChange={(e) => setS({ ...s, rangeStart: e.target.value })} />
          </div>
        </div>
        <button className="btn" onClick={save}>
          {t('সংরক্ষণ')}
        </button>
      </div>
      <div className="panel">
        <h2>{t('SMS সেটিংস')}</h2>
        <p className="err">{t('SMS পাঠানো কনফিগার করা হয়নি — কোনো SMS টোকেন সংরক্ষিত নেই, তাই এই অ্যাপ থেকে SMS পাঠানো হবে না। নিচের ফিল্ডগুলো শুধু টেমপ্লেট/সেটিংস সংরক্ষণের জন্য।')}</p>
        <div className="row">
          <div>
            <label>{t('Sender ID')}</label>
            <input value={s.smsSenderId || ''} onChange={(e) => setS({ ...s, smsSenderId: e.target.value })} />
          </div>
          <div>
            <label>{t('টোকেন সংরক্ষিত?')}</label>
            <input value={s.smsTokenSaved ? t('হ্যাঁ') : t('না')} readOnly />
          </div>
        </div>
        <label>{t('ফি টেমপ্লেট')}</label>
        <textarea rows={2} value={s.smsFeeTemplate || ''} onChange={(e) => setS({ ...s, smsFeeTemplate: e.target.value })} />
        <label>{t('চেক-ইন টেমপ্লেট')}</label>
        <textarea rows={2} value={s.smsCheckInTemplate || ''} onChange={(e) => setS({ ...s, smsCheckInTemplate: e.target.value })} />
        <label>{t('চেক-আউট টেমপ্লেট')}</label>
        <textarea rows={2} value={s.smsCheckOutTemplate || ''} onChange={(e) => setS({ ...s, smsCheckOutTemplate: e.target.value })} />
        <label>{t('জন্মদিন টেমপ্লেট')}</label>
        <textarea rows={2} value={s.smsBirthdayTemplate || ''} onChange={(e) => setS({ ...s, smsBirthdayTemplate: e.target.value })} />
        <label>{t('রেজাল্ট টেমপ্লেট')}</label>
        <textarea rows={2} value={s.smsResultTemplate || ''} onChange={(e) => setS({ ...s, smsResultTemplate: e.target.value })} />
        <div className="row">
          <div>
            <label>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!s.autoFee} onChange={(e) => setS({ ...s, autoFee: e.target.checked })} />{' '}
              {t('অটো ফি SMS')}
            </label>
          </div>
          <div>
            <label>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!s.autoAttendance} onChange={(e) => setS({ ...s, autoAttendance: e.target.checked })} />{' '}
              {t('অটো হাজিরা SMS')}
            </label>
          </div>
          <div>
            <label>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!s.autoBirthday} onChange={(e) => setS({ ...s, autoBirthday: e.target.checked })} />{' '}
              {t('অটো জন্মদিন SMS')}
            </label>
          </div>
        </div>
        <button className="btn" onClick={save}>
          {t('সংরক্ষণ')}
        </button>
      </div>
      <div className="panel">
        <h2>{t('নতুন শ্রেণির ডিফল্ট লেখা')}</h2>
        <p className="muted">
          {t('নতুন শ্রেণি যোগ করলে তার পেজে এই লেখাগুলোই প্রথমে বসে — পরে শ্রেণি কাস্টমাইজ পেজ থেকে বদলানো যায়। প্রতিটা আইটেম এক লাইনে লিখুন; জোড়া অংশে "শিরোনাম | বিবরণ" আকারে লিখুন। লেখার ভিতরে {instituteName}, {address}, {phone} লিখলে নতুন শ্রেণি তৈরির সময় প্রতিষ্ঠানের নাম, ঠিকানা ও মোবাইল নম্বর বসে যাবে।')}
        </p>
        <label>{t('বৈশিষ্ট্য (প্রতি লাইনে একটি)')}</label>
        <textarea rows={5} value={tplText?.features || ''} onChange={(e) => setTplField('features', e.target.value)} />
        <label>{t('বৈশিষ্ট্য — এসএসসি শ্রেণির জন্য (প্রতি লাইনে একটি)')}</label>
        <textarea rows={5} value={tplText?.featuresSsc || ''} onChange={(e) => setTplField('featuresSsc', e.target.value)} />
        <label>{t('কী কী থাকছে (প্রতি লাইনে: শিরোনাম | বিবরণ)')}</label>
        <textarea rows={5} value={tplText?.accordion || ''} onChange={(e) => setTplField('accordion', e.target.value)} />
        <label>{t('কোর্স এক্সক্লুসিভ ফিচার (প্রতি লাইনে: শিরোনাম | বিবরণ)')}</label>
        <textarea rows={3} value={tplText?.exclusive || ''} onChange={(e) => setTplField('exclusive', e.target.value)} />
        <label>{t('সচরাচর জিজ্ঞাসা (প্রতি লাইনে: প্রশ্ন | উত্তর)')}</label>
        <textarea rows={4} value={tplText?.faq || ''} onChange={(e) => setTplField('faq', e.target.value)} />
        <label>{t('সিলেবাসের বিষয়ের ডিফল্ট টপিক')}</label>
        <textarea rows={2} value={tplText?.syllabusTopics || ''} onChange={(e) => setTplField('syllabusTopics', e.target.value)} />
        <label>{t('পেমেন্টের তথ্য (নতুন শ্রেণিতে খালি রাখলে এটাই বসবে)')}</label>
        <textarea rows={2} value={tplText?.paymentInfo || ''} onChange={(e) => setTplField('paymentInfo', e.target.value)} />
        <button className="btn" onClick={save}>
          {t('সংরক্ষণ')}
        </button>
      </div>
    </div>
  );
}
