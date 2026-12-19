'use client';

import { useEffect, useState } from 'react';
import {
  api,
  type GeneratedBannerAdmin,
  type GeneratedBannerData,
  type GeneratedBannerInput,
} from '@/lib/api';
import GeneratedBanner from '@/components/GeneratedBanner';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { useBootstrap } from '@/components/BootstrapProvider';

// ব্যানার জেনারেটর (Banner Generator): pick one of six ready ribbon designs,
// fill the text fields, watch the live preview, then publish with
// "ওয়েবসাইটে সেট করুন" — the banner shows at the top of the public site
// and clicking it opens the link. Saved banners stay listed below and can
// be re-activated, edited or deleted. An optional end date auto-hides the
// banner after that day. All content is stored in the DB.

const ICONS = ['📚', '🏆', '🥇', '📢', '🎓', '🕌', '💻', '🌙', '🎁', '⭐', '📖', '👨‍👩‍👧'];
const ITEM_ICONS = ['📚', '🕌', '💻', '⏰', '📍', '🏅', '📋', '📖', '👧', '⭐', '🎓', '📢'];

// Sample content per design (the approved mockup texts) — shown in the
// template picker and loaded into the form when a design is picked, so the
// admin edits real-looking text instead of blank fields.
const SAMPLES: Record<string, GeneratedBannerData> = {
  b1: {
    template: 'b1',
    texture: 'none',
    eyebrowColor: '',
    titleColor: '',
    accentColor: '',
    itemsColor: '',
    eyebrow: 'ভর্তি চলছে · ২০২৬ সেশন · সীমিত আসন',
    titleMain: 'আধুনিক মাদ্রাসায়',
    titleAccent: 'ভর্তি চলছে!',
    titleSuffix: '',
    items: [
      { icon: '📚', text: 'প্লে — দশম শ্রেণি' },
      { icon: '🕌', text: 'কোরআন শিক্ষা' },
      { icon: '💻', text: 'কম্পিউটার' },
    ],
    logoIcon: '🎓',
    icon: '📖',
    note: 'আজই ভর্তি\nকরুন',
    buttonText: '📞 {phone}',
    linkUrl: '/admission',
  },
  b2: {
    template: 'b2',
    texture: 'none',
    eyebrowColor: '',
    titleColor: '',
    accentColor: '',
    itemsColor: '',
    eyebrow: 'বার্ষিক অনুষ্ঠান · ২৫ ডিসেম্বর ২০২৬',
    titleMain: 'বার্ষিক ক্রীড়া',
    titleAccent: 'প্রতিযোগিতা',
    titleSuffix: '',
    items: [
      { icon: '⏰', text: 'সকাল ৯টা' },
      { icon: '📍', text: 'প্রতিষ্ঠান মাঠ' },
      { icon: '🏅', text: 'পুরস্কার বিতরণী' },
    ],
    logoIcon: '🏫',
    icon: '🏆',
    note: 'সবাই অংশ\nনিন',
    buttonText: 'নাম জমা দিন →',
    linkUrl: '',
  },
  b3: {
    template: 'b3',
    texture: 'none',
    eyebrowColor: '',
    titleColor: '',
    accentColor: '',
    itemsColor: '',
    eyebrow: 'ফলাফল প্রকাশিত · বার্ষিক পরীক্ষা ২০২৬',
    titleMain: 'পরীক্ষার',
    titleAccent: 'ফলাফল',
    titleSuffix: 'প্রকাশিত হয়েছে',
    items: [
      { icon: '', text: 'লগইন করুন' },
      { icon: '', text: 'রিপোর্ট কার্ড' },
      { icon: '', text: 'মেধা তালিকা' },
    ],
    logoIcon: '⭐',
    icon: '🥇',
    note: 'অভিনন্দন\nসবাইকে',
    buttonText: 'ফলাফল দেখুন →',
    linkUrl: '/student/login',
  },
  b4: {
    template: 'b4',
    texture: 'none',
    eyebrowColor: '',
    titleColor: '',
    accentColor: '',
    itemsColor: '',
    eyebrow: 'জরুরি নোটিশ · সকল অভিভাবক',
    titleMain: 'আগামীকাল',
    titleAccent: 'অভিভাবক সভা',
    titleSuffix: '',
    items: [
      { icon: '⏰', text: 'সকাল ১০টা' },
      { icon: '📍', text: 'প্রতিষ্ঠান প্রাঙ্গণ' },
      { icon: '📋', text: 'উপস্থিতি বাধ্যতামূলক' },
    ],
    logoIcon: '📢',
    icon: '👨‍👩‍👧',
    note: 'উপস্থিতি\nকাম্য',
    buttonText: '📞 {phone}',
    linkUrl: '',
  },
  b5: {
    template: 'b5',
    texture: 'none',
    eyebrowColor: '',
    titleColor: '',
    accentColor: '',
    itemsColor: '',
    eyebrow: 'শিক্ষা → চরিত্র → সাফল্য',
    titleMain: 'শিক্ষার আলোয়',
    titleAccent: 'উজ্জ্বল ভবিষ্যৎ',
    titleSuffix: '',
    items: [
      { icon: '', text: 'আধুনিক মাদ্রাসা' },
      { icon: '', text: 'নূরানী কোরআন' },
      { icon: '', text: 'কম্পিউটার ট্রেনিং' },
    ],
    logoIcon: '🌿',
    icon: '🎓',
    note: 'স্বাগতম\nসবাইকে',
    buttonText: 'ভর্তি হোন →',
    linkUrl: '/admission',
  },
  b6: {
    template: 'b6',
    texture: 'none',
    eyebrowColor: '',
    titleColor: '',
    accentColor: '',
    itemsColor: '',
    eyebrow: 'নূরানী কোরআন শিক্ষা · নতুন ব্যাচ',
    titleMain: 'কোরআন শিক্ষার',
    titleAccent: 'নতুন ব্যাচ',
    titleSuffix: 'শুরু',
    items: [
      { icon: '📖', text: 'কায়দা' },
      { icon: '🕌', text: 'আমপারা' },
      { icon: '👧', text: 'ছোটদের ব্যাচ' },
    ],
    logoIcon: '☪️',
    icon: '🕌',
    note: 'ভর্তি\nচলছে',
    buttonText: '📞 {phone}',
    linkUrl: '',
  },
};

const TEMPLATE_NAMES: Record<string, string> = {
  b1: 'ডিজাইন ১ — কালো + নিয়ন সবুজ',
  b2: 'ডিজাইন ২ — কালো + সোনালি',
  b3: 'ডিজাইন ৩ — বেগুনি',
  b4: 'ডিজাইন ৪ — লাল',
  b5: 'ডিজাইন ৫ — সাদা + সবুজ',
  b6: 'ডিজাইন ৬ — নেভি + হলুদ সূর্য',
};

// Gradient textures for the banner middle background ('' colours adapt to
// the design). Names are Bengali keys translated in i18n.
const TEXTURES: { key: string; name: string }[] = [
  { key: 'none', name: 'টেক্সচার নেই' },
  { key: 'mesh', name: 'মেশ আলো' },
  { key: 'aurora', name: 'অরোরা ঢেউ' },
  { key: 'wave', name: 'নিচ থেকে ঢেউ' },
  { key: 'sunset', name: 'সূর্যাস্ত রঙ' },
  { key: 'dots', name: 'ডট ফেড' },
  { key: 'stripes', name: 'তির্যক দাগ' },
  { key: 'rings', name: 'রিং ঢেউ' },
  { key: 'geometric', name: 'জ্যামিতিক' },
  { key: 'glass', name: 'কাচের ঝলক' },
  { key: 'orb', name: 'আলোর গোলা' },
  { key: 'band', name: 'রঙের ব্যান্ড' },
  { key: 'islamic', name: 'ইসলামিক নকশা' },
];

const COLOR_PRESETS = [
  '#ffffff', '#0f172a', '#a3e635', '#16a34a', '#facc15', '#f59e0b',
  '#fb923c', '#dc2626', '#f472b6', '#c084fc', '#38bdf8', '#2563eb',
];

// Each design's own text colours — shown in the colour picker as the
// current colour until the admin picks another ('' in the form = these).
const TEMPLATE_COLORS: Record<string, Record<string, string>> = {
  b1: { eyebrowColor: '#a3e635', titleColor: '#ffffff', accentColor: '#a3e635', itemsColor: '#ffffff' },
  b2: { eyebrowColor: '#facc15', titleColor: '#ffffff', accentColor: '#f59e0b', itemsColor: '#ffffff' },
  b3: { eyebrowColor: '#c084fc', titleColor: '#ffffff', accentColor: '#c084fc', itemsColor: '#e9d5ff' },
  b4: { eyebrowColor: '#fecaca', titleColor: '#ffffff', accentColor: '#fde68a', itemsColor: '#ffffff' },
  b5: { eyebrowColor: '#65a30d', titleColor: '#0f172a', accentColor: '#0f172a', itemsColor: '#15803d' },
  b6: { eyebrowColor: '#facc15', titleColor: '#ffffff', accentColor: '#facc15', itemsColor: '#ffffff' },
};

const clone = (d: GeneratedBannerData): GeneratedBannerData => ({
  ...d,
  items: [0, 1, 2].map((i) => ({ ...(d.items[i] || { icon: '', text: '' }) })),
});

export default function BannerGeneratorPage() {
  const { t } = useLang();
  const { bootstrap } = useBootstrap();
  // Sample banners carry a {phone} token — filled with THIS
  // institution's own phone from Settings, never a hardcoded number.
  const withOwnPhone = (d: GeneratedBannerData): GeneratedBannerData => ({
    ...d,
    buttonText: d.buttonText.replace('{phone}', bootstrap?.settings?.phone || 'যোগাযোগ করুন'),
  });
  const [list, setList] = useState<GeneratedBannerAdmin[]>([]);
  const [form, setForm] = useState<GeneratedBannerData>(() => clone(SAMPLES.b1));
  const [endsAt, setEndsAt] = useState(''); // yyyy-mm-dd, '' = no end date
  const [editRow, setEditRow] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await api.listGeneratedBanners();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (bootstrap?.settings?.phone) {
      setForm((f) => (f.buttonText.includes('{phone}') ? withOwnPhone(f) : f));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootstrap?.settings?.phone]);

  const pickTemplate = (key: string) => {
    // Keep the admin's typed texts when only switching design; load the
    // sample only for a fresh form (nothing typed yet beyond a sample).
    setForm((f) => {
      const isSample = Object.values(SAMPLES).some(
        (s) => s.titleMain === f.titleMain && s.titleAccent === f.titleAccent,
      );
      return isSample && !editRow ? withOwnPhone(clone(SAMPLES[key])) : { ...f, template: key };
    });
    setErr('');
    setMsg('');
  };

  const set = (patch: Partial<GeneratedBannerData>) => setForm((f) => ({ ...f, ...patch }));
  const setItem = (i: number, patch: Partial<{ icon: string; text: string }>) =>
    setForm((f) => ({
      ...f,
      items: f.items.map((it, j) => (j === i ? { ...it, ...patch } : it)),
    }));

  const colorRow = (field: 'eyebrowColor' | 'titleColor' | 'accentColor' | 'itemsColor', label: string) => {
    const current = form[field];
    const templateColor = (TEMPLATE_COLORS[form.template] || TEMPLATE_COLORS.b1)[field];
    return (
      <div key={field}>
        <label>{t(label)}</label>
        <div className="gen-color-row">
          {COLOR_PRESETS.map((c) => (
            <button
              key={c}
              type="button"
              className={`gen-swatch${current === c ? ' selected' : ''}`}
              style={{ background: c }}
              onClick={() => set({ [field]: c } as Partial<GeneratedBannerData>)}
              aria-label={c}
              aria-pressed={current === c}
            />
          ))}
          <input
            type="color"
            className="gen-color-input"
            value={current || templateColor}
            onChange={(e) => set({ [field]: e.target.value } as Partial<GeneratedBannerData>)}
            aria-label={t('নিজের পছন্দের রঙ')}
          />
          {current && (
            <button
              type="button"
              className="btn small secondary"
              onClick={() => set({ [field]: '' } as Partial<GeneratedBannerData>)}
            >
              {t('ডিজাইনের রঙে ফিরুন')}
            </button>
          )}
        </div>
      </div>
    );
  };

  const payload = (active: boolean): GeneratedBannerInput => ({
    ...form,
    eyebrow: form.eyebrow.trim(),
    titleMain: form.titleMain.trim(),
    titleAccent: form.titleAccent.trim(),
    titleSuffix: form.titleSuffix.trim(),
    items: form.items.map((it) => ({ icon: it.icon, text: it.text.trim() })),
    note: form.note.trim(),
    buttonText: form.buttonText.trim(),
    linkUrl: form.linkUrl.trim(),
    active,
    // End of the chosen day (Dhaka) so the banner shows through that date.
    endsAt: endsAt ? new Date(`${endsAt}T23:59:59+06:00`).toISOString() : null,
  });

  const save = async (publish: boolean) => {
    if (!form.titleMain.trim() && !form.titleAccent.trim()) {
      setErr(t('বড় শিরোনাম লিখুন।'));
      return;
    }
    setBusy(true);
    setErr('');
    setMsg('');
    const body = payload(publish);
    const r = editRow
      ? await api.updateGeneratedBanner(editRow, body)
      : await api.createGeneratedBanner(body);
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    if (publish) setEditRow(r.data.row);
    setMsg(
      publish
        ? t('ব্যানারটি ওয়েবসাইটে সেট হয়েছে — এখন ওয়েবসাইটের উপরে দেখাবে।')
        : t('ব্যানার সংরক্ষণ হয়েছে।'),
    );
    load();
  };

  const activate = async (row: number) => {
    const r = await api.activateGeneratedBanner(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ব্যানারটি ওয়েবসাইটে সেট হয়েছে — এখন ওয়েবসাইটের উপরে দেখাবে।'));
    load();
  };

  const deactivate = async (b: GeneratedBannerAdmin) => {
    const r = await api.updateGeneratedBanner(b.row, {
      ...clone(b),
      active: false,
      endsAt: b.endsAt,
    });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ব্যানারটি বন্ধ করা হয়েছে — এখন আগের ব্যানার দেখাবে।'));
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই ব্যানারটি মুছবেন?'))) return;
    const r = await api.deleteGeneratedBanner(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    if (editRow === row) setEditRow(null);
    setMsg(t('ব্যানার মুছা হয়েছে।'));
    load();
  };

  const startEdit = (b: GeneratedBannerAdmin) => {
    setForm(clone(b));
    setEndsAt(b.endsAt ? b.endsAt.slice(0, 10) : '');
    setEditRow(b.row);
    setErr('');
    setMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startNew = () => {
    setForm(clone(SAMPLES[form.template] || SAMPLES.b1));
    setEndsAt('');
    setEditRow(null);
    setErr('');
    setMsg('');
  };

  const expired = (b: GeneratedBannerAdmin) =>
    !!b.endsAt && new Date(b.endsAt).getTime() <= Date.now();

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ব্যানার জেনারেটর')}</h1>
      <p className="muted">
        {t('ডিজাইন বাছুন, ঘরে ঘরে লেখা লিখুন — নিচে ব্যানারটা সাথে সাথে তৈরি হয়ে দেখা যাবে। পছন্দ হলে "ওয়েবসাইটে সেট করুন" চাপ দিলেই ওয়েবসাইটের উপরে ওই ব্যানার দেখাবে, আর ব্যানারে ক্লিক করলে আপনার দেওয়া লিংকে যাবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && (
        <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>
          {msg}
        </div>
      )}

      <h2 style={{ fontSize: 16, margin: '14px 0 8px' }}>{t('১. ডিজাইন বাছুন')}</h2>
      <div className="gen-pick">
        {Object.keys(SAMPLES).map((key) => (
          <div key={key}>
            <div className="muted" style={{ marginBottom: 4, fontWeight: 700 }}>
              {t(TEMPLATE_NAMES[key])}
              {form.template === key ? ` — ${t('বাছাই করা হয়েছে')}` : ''}
            </div>
            <button
              type="button"
              className={`gen-pick-item${form.template === key ? ' selected' : ''}`}
              style={{ width: '100%' }}
              onClick={() => pickTemplate(key)}
              aria-pressed={form.template === key}
            >
              <GeneratedBanner data={SAMPLES[key]} />
            </button>
          </div>
        ))}
      </div>

      <h2 style={{ fontSize: 16, margin: '18px 0 8px' }}>{t('২. লেখা লিখুন')}</h2>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row">
          <div>
            <label>{t('উপরের ছোট লেখা')}</label>
            <input value={form.eyebrow} onChange={(e) => set({ eyebrow: e.target.value })} />
          </div>
        </div>
        <div className="row">
          <div>
            <label>{t('বড় শিরোনাম (প্রথম অংশ)')}</label>
            <input value={form.titleMain} onChange={(e) => set({ titleMain: e.target.value })} />
          </div>
          <div>
            <label>{t('শিরোনামের রঙিন অংশ')}</label>
            <input value={form.titleAccent} onChange={(e) => set({ titleAccent: e.target.value })} />
          </div>
          <div>
            <label>{t('শিরোনামের শেষ অংশ (ঐচ্ছিক)')}</label>
            <input value={form.titleSuffix} onChange={(e) => set({ titleSuffix: e.target.value })} />
          </div>
        </div>
        {[0, 1, 2].map((i) => (
          <div className="row" key={i}>
            <div style={{ flex: '0 1 110px' }}>
              <label>{t('আইকন')} {i + 1}</label>
              <select
                value={form.items[i]?.icon || ''}
                onChange={(e) => setItem(i, { icon: e.target.value })}
                style={{ fontSize: 18 }}
              >
                <option value="">{t('নেই')}</option>
                {ITEM_ICONS.map((ic) => (
                  <option key={ic} value={ic}>{ic}</option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('নিচের তথ্য')} {i + 1}</label>
              <input
                value={form.items[i]?.text || ''}
                onChange={(e) => setItem(i, { text: e.target.value })}
              />
            </div>
          </div>
        ))}
        <div className="row">
          <div>
            <label>{t('হাতে-লেখা নোট (ঐচ্ছিক)')}</label>
            <input value={form.note} onChange={(e) => set({ note: e.target.value })} />
          </div>
          <div>
            <label>{t('ফোন / বাটনের লেখা (ঐচ্ছিক)')}</label>
            <input value={form.buttonText} onChange={(e) => set({ buttonText: e.target.value })} />
          </div>
        </div>
        <div>
          <label>{t('বড় আইকন (ডান পাশে)')}</label>
          <div className="gen-icon-pick">
            {ICONS.map((ic) => (
              <button
                key={ic}
                type="button"
                className={form.icon === ic ? 'selected' : ''}
                onClick={() => set({ icon: ic })}
                aria-pressed={form.icon === ic}
              >
                {ic}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label>{t('বাম পাশের গোল আইকন')}</label>
          <div className="gen-icon-pick">
            {[...ICONS, '🏫', '🌿', '☪️'].map((ic) => (
              <button
                key={ic}
                type="button"
                className={form.logoIcon === ic ? 'selected' : ''}
                onClick={() => set({ logoIcon: ic })}
                aria-pressed={form.logoIcon === ic}
              >
                {ic}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label>{t('মাঝখানের টেক্সচার (গ্রেডিয়েন্ট)')}</label>
          <div className="gen-tex-pick">
            {TEXTURES.map((tx) => (
              <button
                key={tx.key}
                type="button"
                className={`gen-tex-item${form.texture === tx.key ? ' selected' : ''}`}
                onClick={() => set({ texture: tx.key })}
                aria-pressed={form.texture === tx.key}
              >
                <span className={`gen-tex-tile gen-${form.template}`}>
                  {tx.key !== 'none' && <span className={`gen-tex gen-tex-${tx.key}`} />}
                </span>
                <span className="gen-tex-name">{t(tx.name)}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <label>{t('লেখার রঙ')}</label>
          {colorRow('eyebrowColor', 'উপরের ছোট লেখার রঙ')}
          {colorRow('titleColor', 'বড় শিরোনামের রঙ')}
          {colorRow('accentColor', 'শিরোনামের রঙিন অংশের রঙ')}
          {colorRow('itemsColor', 'নিচের তথ্যের রঙ')}
          {(form.eyebrowColor || form.titleColor || form.accentColor || form.itemsColor) && (
            <button
              type="button"
              className="btn small secondary"
              onClick={() =>
                set({ eyebrowColor: '', titleColor: '', accentColor: '', itemsColor: '' })
              }
            >
              {t('সব রঙ ডিজাইনের রঙে ফিরুন')}
            </button>
          )}
        </div>
        <div className="row">
          <div>
            <label>{t('লিংক (ব্যানারে ক্লিক করলে যাবে)')}</label>
            <input
              value={form.linkUrl}
              onChange={(e) => set({ linkUrl: e.target.value })}
              placeholder={t('যেমন: /admission অথবা https://...')}
            />
          </div>
          <div>
            <label>{t('শেষ তারিখ (ঐচ্ছিক — এই তারিখের পর ব্যানার নিজে নিজে সরে যাবে)')}</label>
            <input type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 16, margin: '18px 0 8px' }}>{t('৩. দেখে নিন ও সেট করুন')}</h2>
      <GeneratedBanner data={{ ...form, linkUrl: '' }} />
      <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn" disabled={busy} onClick={() => save(true)}>
          {t('ওয়েবসাইটে সেট করুন')}
        </button>
        <button type="button" className="btn secondary" disabled={busy} onClick={() => save(false)}>
          {t('শুধু সংরক্ষণ করুন')}
        </button>
        {editRow && (
          <button type="button" className="btn secondary" onClick={startNew}>
            {t('নতুন ব্যানার বানান')}
          </button>
        )}
      </div>

      <h2 style={{ fontSize: 16, margin: '22px 0 8px' }}>{t('সংরক্ষিত ব্যানার')}</h2>
      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো ব্যানার সংরক্ষণ হয়নি।')}</EmptyState>
      ) : (
        <div className="gen-saved" style={{ display: 'grid', gap: 16 }}>
          {list.map((b) => (
            <article key={b.row}>
              <GeneratedBanner data={{ ...b, linkUrl: '' }} />
              <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="badge">
                  {b.active && !expired(b)
                    ? t('ওয়েবসাইটে চলছে')
                    : b.active && expired(b)
                      ? t('মেয়াদ শেষ')
                      : t('বন্ধ আছে')}
                </span>
                {b.linkUrl && <span className="muted">{b.linkUrl}</span>}
                {b.endsAt && (
                  <span className="muted">
                    {t('শেষ তারিখ')}: {b.endsAt.slice(0, 10)}
                  </span>
                )}
                <span style={{ flex: 1 }} />
                {(!b.active || expired(b)) && (
                  <button type="button" className="btn small" onClick={() => activate(b.row)}>
                    {t('ওয়েবসাইটে সেট করুন')}
                  </button>
                )}
                {b.active && !expired(b) && (
                  <button type="button" className="btn small secondary" onClick={() => deactivate(b)}>
                    {t('বন্ধ করুন')}
                  </button>
                )}
                <button type="button" className="btn small" onClick={() => startEdit(b)}>
                  {t('সম্পাদনা')}
                </button>
                <button type="button" className="btn small danger" onClick={() => del(b.row)}>
                  {t('মুছুন')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
