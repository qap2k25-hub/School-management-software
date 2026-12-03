'use client';

import { useEffect, useState } from 'react';
import { api, type BannerSettings } from '@/lib/api';
import { useLang } from '@/lib/i18n';

// HTML admission banner text settings: the admin edits the red strip's
// text here (lines, badge, button labels, phone) and it shows on the public
// homepage — no code change needed. If an uploaded banner image is active
// (/banners), that image is shown instead of this HTML banner. Turning the
// banner off hides the HTML banner entirely.
const DEFAULTS: BannerSettings = {
  id: 1,
  isActive: true,
  line1: 'আদর্শ কোচিং বিভাগে',
  badge: 'ভর্তি চলছে!',
  line3: 'পঞ্চম শ্রেণী থেকে দশম শ্রেণী পর্যন্ত',
  greenLabel: 'ভর্তি হতে',
  greenText: 'ভর্তি হতে যোগাযোগ করুন',
  redLabel: 'কল করুন',
  phone: '০১৭৭৬-৯৯৭৬৮৮',
  showPhoto: true,
};

export default function BannerSettingsPage() {
  const { t } = useLang();
  const [form, setForm] = useState<BannerSettings>(DEFAULTS);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getBannerSettings().then((r) => {
      if (r.ok && r.data) setForm(r.data);
      else if (!r.ok) setErr(r.error);
    });
  }, []);

  const save = async () => {
    setErr('');
    setMsg('');
    setSaving(true);
    const r = await api.updateBannerSettings({
      isActive: form.isActive,
      line1: form.line1,
      badge: form.badge,
      line3: form.line3,
      greenLabel: form.greenLabel,
      greenText: form.greenText,
      redLabel: form.redLabel,
      phone: form.phone,
      showPhoto: form.showPhoto,
    });
    setSaving(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    if (r.data) setForm(r.data);
    setMsg(t('ব্যানারের লেখা সংরক্ষণ হয়েছে।'));
  };

  const set = <K extends keyof BannerSettings>(key: K, value: BannerSettings[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ব্যানার সেটিংস')}</h1>
      <p className="muted">
        {t('এখান থেকে লাল ভর্তি ব্যানারের লেখা বদলাতে পারবেন — প্রথম পাতায় হেডারের নিচে যে ব্যানারটি দেখায়। ছবি দিয়ে ব্যানার বদলাতে চাইলে ব্যানার পেজে যান; সেখানে কোনো ছবি চালু থাকলে এই লেখার ব্যানারটির বদলে সেই ছবিটি দেখাবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={form.isActive}
            onChange={(e) => set('isActive', e.target.checked)}
          />
          {t('ব্যানারটি দেখাবে (বন্ধ করলে ওয়েবসাইটে ব্যানার থাকবে না)')}
        </label>

        <div className="row" style={{ marginTop: 12 }}>
          <div>
            <label>{t('প্রথম লাইন')}</label>
            <input value={form.line1} onChange={(e) => set('line1', e.target.value)} placeholder={t('আদর্শ কোচিং বিভাগে')} />
          </div>
          <div>
            <label>{t('ব্যাজ (মাঝের লাল লেখা)')}</label>
            <input value={form.badge} onChange={(e) => set('badge', e.target.value)} placeholder={t('ভর্তি চলছে!')} />
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <label>{t('তৃতীয় লাইন')}</label>
          <input value={form.line3} onChange={(e) => set('line3', e.target.value)} placeholder={t('পঞ্চম শ্রেণী থেকে দশম শ্রেণী পর্যন্ত')} />
        </div>

        <div className="row" style={{ marginTop: 12 }}>
          <div>
            <label>{t('সবুজ বোতামের উপরের লেখা')}</label>
            <input value={form.greenLabel} onChange={(e) => set('greenLabel', e.target.value)} placeholder={t('ভর্তি হতে')} />
          </div>
          <div>
            <label>{t('সবুজ বোতামের লেখা')}</label>
            <input value={form.greenText} onChange={(e) => set('greenText', e.target.value)} placeholder={t('ভর্তি হতে যোগাযোগ করুন')} />
          </div>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <div>
            <label>{t('লাল বোতামের উপরের লেখা')}</label>
            <input value={form.redLabel} onChange={(e) => set('redLabel', e.target.value)} placeholder={t('কল করুন')} />
          </div>
          <div>
            <label>{t('ফোন নম্বর (যেমন দেখাবে)')}</label>
            <input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder={t('০১৭৭৬-৯৯৭৬৮৮')} />
          </div>
        </div>

        <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12 }}>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={form.showPhoto}
            onChange={(e) => set('showPhoto', e.target.checked)}
          />
          {t('ব্যানারে ছবি দেখাবে (কম্পিউটারে; মোবাইলে ছবি এমনিতেই দেখায় না)')}
        </label>

        <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
          <button type="button" className="btn" onClick={save} disabled={saving}>
            {saving ? t('সংরক্ষণ হচ্ছে…') : t('সংরক্ষণ')}
          </button>
        </div>
      </div>
    </div>
  );
}
