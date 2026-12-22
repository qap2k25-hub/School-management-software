'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, type ApiResult, type ClassDetailAdmin } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { ADMIN_DIVISIONS, divisionLabel, type DivisionKey } from '@/lib/divisions';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { toBn } from '@/lib/utils';
import '../../components/batch10.css';

// Admin — ক্লাস গ্রুপ কার্ড তৈরি (mockup admin-class-group-card-builder-v1,
// batch 10). The admin builds the class-group cards shown on the public
// division pages: name, division, range line, which classes sit inside
// (and in what order), card colour, fee line and visibility. List on
// the left (↑ ↓ reorder, edit, delete, show/hide), editor + live
// preview on the right (preview drops below on phone).
//
// CRUD goes through the api.ts class-group-card methods when they exist
// (classGroupCards / createClassGroupCard / updateClassGroupCard /
// deleteClassGroupCard); until then the same REST endpoints are called
// through the generic api.get/post/put/del helpers, so this page works
// either way. Field aliases are normalised on read and sent on write so
// a slightly different backend naming still round-trips.

type FeeMode = 'auto' | 'hidden' | 'custom';

interface GroupCard {
  id: number | null;
  name: string;
  division: string;
  rangeText: string;
  classKeys: string[];
  sortOrder: number;
  colorFrom: string;
  colorTo: string;
  feeMode: FeeMode;
  feeText: string;
  // Demo card (seeded / pre-existing) vs main card: editing a demo
  // card converts that same card to main server-side; a card created
  // here is main from the start. Never sent back on save (below).
  isDemo: boolean;
  active: boolean;
}

const PRESETS: { from: string; to: string; label: string }[] = [
  { from: '#0a2a6b', to: '#0a7a4b', label: 'নেভি-সবুজ' },
  { from: '#0a2a6b', to: '#0e7c86', label: 'নেভি-টিল' },
  { from: '#14265e', to: '#c99700', label: 'নেভি-সোনালি' },
  { from: '#4a0e18', to: '#a31621', label: 'মেরুন' },
  { from: '#2b1055', to: '#6d28a8', label: 'বেগুনি' },
  { from: '#111111', to: '#8a6d1f', label: 'কালো-সোনালি' },
];

const blankCard = (division: string, sortOrder: number): GroupCard => ({
  id: null,
  name: '',
  division,
  rangeText: '',
  classKeys: [],
  sortOrder,
  colorFrom: PRESETS[0].from,
  colorTo: PRESETS[0].to,
  feeMode: 'auto',
  feeText: '',
  isDemo: false,
  active: true,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalize(raw: any, index: number): GroupCard {
  const keysRaw = raw?.classKeys ?? raw?.classes ?? raw?.class_keys ?? [];
  let classKeys: string[] = [];
  if (Array.isArray(keysRaw)) {
    classKeys = keysRaw.map((k: unknown) =>
      typeof k === 'string' ? k : String((k as { key?: string })?.key ?? ''),
    ).filter(Boolean);
  } else if (typeof keysRaw === 'string') {
    try {
      const parsed = JSON.parse(keysRaw);
      if (Array.isArray(parsed)) classKeys = parsed.map(String);
    } catch {
      classKeys = keysRaw.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
  }
  const colourPair = String(raw?.gradient ?? raw?.color ?? '').split(/[,\s]+/).filter((s: string) => s.startsWith('#'));
  const feeModeRaw = String(raw?.feeMode ?? raw?.fee_mode ?? '');
  return {
    id: raw?.id ?? raw?.row ?? null,
    name: String(raw?.name ?? raw?.title ?? ''),
    division: String(raw?.division ?? 'madrasa'),
    rangeText: String(raw?.subtitle ?? raw?.sub ?? raw?.rangeText ?? raw?.range ?? raw?.rangeLabel ?? ''),
    classKeys,
    sortOrder: Number(raw?.sortOrder ?? raw?.order ?? raw?.position ?? index) || 0,
    colorFrom: String(raw?.colorFrom ?? raw?.colorStart ?? raw?.gradientFrom ?? colourPair[0] ?? PRESETS[0].from),
    colorTo: String(raw?.colorTo ?? raw?.colorEnd ?? raw?.gradientTo ?? colourPair[1] ?? PRESETS[0].to),
    // The backend stores feeMode ('auto' | 'hidden' | 'custom') and
    // returns it — trust it exactly, so 'hidden' stays hidden after a
    // reload. Inference from the fee text is only a fallback for a
    // response with no valid feeMode at all (older backend).
    feeMode: feeModeRaw === 'auto' || feeModeRaw === 'hidden' || feeModeRaw === 'custom'
      ? feeModeRaw
      : feeModeRaw === 'none' || raw?.showFee === false
        ? 'hidden'
        : feeModeRaw === 'text' || String(raw?.feeText ?? raw?.fee ?? '').trim()
          ? 'custom'
          : 'auto',
    feeText: String(raw?.feeText ?? raw?.fee ?? raw?.feeLabel ?? ''),
    isDemo: raw?.isDemo === true || raw?.is_demo === true,
    active: raw?.active ?? raw?.visible ?? raw?.isVisible ?? true,
  };
}

function payload(card: GroupCard) {
  // isDemo is deliberately NOT sent: a created card is main, and the
  // server converts a demo card to main on any edit of that card.
  return {
    name: card.name.trim(),
    division: card.division,
    subtitle: card.rangeText.trim(),
    rangeText: card.rangeText.trim(),
    range: card.rangeText.trim(),
    classKeys: card.classKeys,
    classes: card.classKeys,
    sortOrder: card.sortOrder,
    order: card.sortOrder,
    color: card.colorFrom,
    gradient: `linear-gradient(120deg, ${card.colorFrom} 0%, ${card.colorTo} 100%)`,
    colorFrom: card.colorFrom,
    colorTo: card.colorTo,
    colorStart: card.colorFrom,
    colorEnd: card.colorTo,
    fee: card.feeMode === 'custom' ? card.feeText.trim() : '',
    feeMode: card.feeMode,
    feeText: card.feeMode === 'custom' ? card.feeText.trim() : '',
    active: card.active,
    visible: card.active,
  };
}

// api.ts methods when present, generic helpers otherwise (same endpoints).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const a = api as any;
const cgApi = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  list: (): Promise<ApiResult<any>> =>
    a.classGroupCards ? a.classGroupCards()
      : a.listClassGroupCards ? a.listClassGroupCards()
        : api.get('/api/class-group-cards'),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  create: (body: unknown): Promise<ApiResult<any>> =>
    a.createClassGroupCard ? a.createClassGroupCard(body)
      : a.createClassGroupCards ? a.createClassGroupCards(body)
        : api.post('/api/class-group-cards', body),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  update: (id: number, body: unknown): Promise<ApiResult<any>> =>
    a.updateClassGroupCard ? a.updateClassGroupCard(id, body)
      : a.updateClassGroupCards ? a.updateClassGroupCards(id, body)
        : api.put(`/api/class-group-cards/${id}`, body),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  remove: (id: number): Promise<ApiResult<any>> =>
    a.deleteClassGroupCard ? a.deleteClassGroupCard(id)
      : a.deleteClassGroupCards ? a.deleteClassGroupCards(id)
        : api.del(`/api/class-group-cards/${id}`),
};

export default function ClassGroupCardsPage() {
  const { t, lang } = useLang();
  const { switches } = useDivisionSwitches();
  const onDivisions = ADMIN_DIVISIONS.filter((d) => switches[d.key]);
  const divisionOptions = onDivisions.length ? onDivisions : ADMIN_DIVISIONS;

  const [cards, setCards] = useState<GroupCard[]>([]);
  const [classes, setClasses] = useState<ClassDetailAdmin[]>([]);
  const [draft, setDraft] = useState<GroupCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const bn = (n: number | string) => toBn(n, lang === 'en' ? 'en' : 'bn');
  const className = (key: string) => classes.find((c) => c.key === key)?.name || key;

  // The editor's sortOrder is the card's POSITION among its division's
  // cards (0,1,2… for the ক্রম select); the stored sortOrder can be
  // sparse (see save). Convert when a card enters the editor.
  const draftFrom = (card: GroupCard, list: GroupCard[]): GroupCard => {
    const siblings = list
      .filter((c) => c.division === card.division)
      .sort((x, y) => x.sortOrder - y.sortOrder);
    const pos = siblings.findIndex((c) => c.id === card.id);
    return { ...card, classKeys: [...card.classKeys], sortOrder: pos >= 0 ? pos : card.sortOrder };
  };

  const load = async (keepDraftId?: number | null) => {
    const [rCards, rClasses] = await Promise.all([cgApi.list(), api.listClassDetails()]);
    if (rClasses.ok) {
      setClasses([...rClasses.data].sort((x, y) => x.sortOrder - y.sortOrder || x.row - y.row));
    }
    if (rCards.ok) {
      const rawList = Array.isArray(rCards.data)
        ? rCards.data
        : rCards.data?.cards ?? rCards.data?.items ?? [];
      const list = rawList.map(normalize).sort(
        (x: GroupCard, y: GroupCard) =>
          x.division.localeCompare(y.division) || x.sortOrder - y.sortOrder,
      );
      setCards(list);
      if (keepDraftId !== undefined) {
        const found = list.find((c: GroupCard) => c.id === keepDraftId);
        const pick = found || list[0];
        setDraft(pick ? draftFrom(pick, list) : null);
      }
    } else {
      setErr(rCards.error);
    }
    setLoading(false);
  };

  useEffect(() => {
    load(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const editCard = (card: GroupCard) => {
    setErr('');
    setMsg('');
    setDraft(draftFrom(card, cards));
  };

  const newCard = () => {
    setErr('');
    setMsg('');
    const division = draft?.division || divisionOptions[0]?.key || 'madrasa';
    const count = cards.filter((c) => c.division === division).length;
    setDraft(blankCard(division, count));
  };

  const cancel = () => {
    setErr('');
    if (draft?.id != null) {
      const orig = cards.find((c) => c.id === draft.id);
      if (orig) {
        editCard(orig);
        return;
      }
    }
    setDraft(cards[0] ? draftFrom(cards[0], cards) : null);
  };

  // Cards of one division in display order (order is per division).
  const divisionCards = (division: string, excludeId?: number | null) =>
    cards
      .filter((c) => c.division === division && c.id !== excludeId)
      .sort((x, y) => x.sortOrder - y.sortOrder);

  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim()) {
      setErr(t('কার্ডের নাম দিন।'));
      return;
    }
    if (!draft.classKeys.length) {
      setErr(t('কমপক্ষে একটি শ্রেণি বেছে নিন।'));
      return;
    }
    if (draft.feeMode === 'custom' && !draft.feeText.trim()) {
      setErr(t('বেতনের লেখাটি লিখুন, অথবা অটো বেছে নিন।'));
      return;
    }
    setSaving(true);
    setErr('');
    setMsg('');
    // Save ONLY this card. Its stored sortOrder is picked to sit at
    // the chosen position among the division's other cards (sparse
    // values are fine — lists sort by sortOrder, then id). The other
    // cards are never re-saved: a PUT would convert a demo sibling to
    // main even though the admin never edited it, and creating a new
    // card must leave every existing card exactly as it was.
    const siblings = divisionCards(draft.division, draft.id);
    const pos = Math.max(0, Math.min(draft.sortOrder, siblings.length));
    let storedOrder = 0;
    if (siblings.length === 0) storedOrder = 0;
    else if (pos === 0) storedOrder = siblings[0].sortOrder - 1;
    else if (pos >= siblings.length) storedOrder = siblings[siblings.length - 1].sortOrder + 1;
    else {
      const prev = siblings[pos - 1].sortOrder;
      const next = siblings[pos].sortOrder;
      storedOrder = next - prev > 1 ? prev + Math.floor((next - prev) / 2) : prev;
    }
    const body = payload({ ...draft, sortOrder: storedOrder });
    const r = draft.id != null
      ? await cgApi.update(draft.id, body)
      : await cgApi.create(body);
    if (!r.ok) {
      setErr(r.error);
      setSaving(false);
      await load(draft.id);
      return;
    }
    const savedId = draft.id ?? r.data?.id ?? r.data?.row ?? r.data?.card?.id ?? null;
    setSaving(false);
    setMsg(t('কার্ড সংরক্ষিত হয়েছে — ওয়েবসাইটে এই ক্রমেই দেখাবে।'));
    await load(savedId);
  };

  const remove = async (card: GroupCard) => {
    if (card.id == null) return;
    if (!confirm(t('এই কার্ডটি মুছবেন? ওয়েবসাইট থেকে কার্ডটি সরে যাবে (শ্রেণিগুলো মুছবে না)।'))) return;
    const r = await cgApi.remove(card.id);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('কার্ড মুছা হয়েছে।'));
    await load(draft?.id === card.id ? null : draft?.id);
  };

  const toggleVisible = async (card: GroupCard) => {
    if (card.id == null) return;
    const next = { ...card, active: !card.active };
    const r = await cgApi.update(card.id, payload(next));
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    if (draft?.id === card.id) setDraft((d) => (d ? { ...d, active: next.active } : d));
    await load(draft?.id);
  };

  const moveCard = async (card: GroupCard, dir: -1 | 1) => {
    if (card.id == null) return;
    const siblings = divisionCards(card.division);
    const i = siblings.findIndex((c) => c.id === card.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= siblings.length) return;
    // Move only this card (one PUT): give it a sortOrder just past its
    // neighbour. Re-saving the neighbour too would convert a demo
    // neighbour to main without the admin editing it. In a dense
    // 0,1,2… run the tie with the far card is broken by id, which
    // normally follows creation/position order.
    const neighbour = siblings[j];
    let storedOrder: number;
    if (dir < 0) {
      const before = siblings[j - 1];
      if (!before) storedOrder = neighbour.sortOrder - 1;
      else if (neighbour.sortOrder - before.sortOrder > 1) {
        storedOrder = before.sortOrder + Math.floor((neighbour.sortOrder - before.sortOrder) / 2);
      } else storedOrder = before.sortOrder;
    } else {
      const after = siblings[j + 1];
      if (!after) storedOrder = neighbour.sortOrder + 1;
      else if (after.sortOrder - neighbour.sortOrder > 1) {
        storedOrder = neighbour.sortOrder + Math.floor((after.sortOrder - neighbour.sortOrder) / 2);
      } else storedOrder = after.sortOrder;
    }
    const r = await cgApi.update(card.id, payload({ ...card, sortOrder: storedOrder }));
    if (!r.ok) setErr(r.error);
    await load(draft?.id);
  };

  const toggleClass = (key: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      classKeys: draft.classKeys.includes(key)
        ? draft.classKeys.filter((k) => k !== key)
        : [...draft.classKeys, key],
    });
  };

  const moveClass = (index: number, dir: -1 | 1) => {
    if (!draft) return;
    const keys = [...draft.classKeys];
    const j = index + dir;
    if (j < 0 || j >= keys.length) return;
    [keys[index], keys[j]] = [keys[j], keys[index]];
    setDraft({ ...draft, classKeys: keys });
  };

  // Live-preview derived lines.
  const preview = useMemo(() => {
    if (!draft) return null;
    const names = draft.classKeys.map(className);
    const range = draft.rangeText.trim()
      || (names.length > 1 ? `${names[0]} – ${names[names.length - 1]}` : names[0] || '');
    let fee = '';
    if (draft.feeMode === 'custom' && draft.feeText.trim()) fee = draft.feeText.trim().startsWith(t('মাসিক')) ? draft.feeText.trim() : `${t('মাসিক বেতন')} ${draft.feeText.trim()}`;
    else if (draft.feeMode === 'auto') {
      const fees = [...new Set(
        draft.classKeys
          .map((k) => classes.find((c) => c.key === k)?.fee || 0)
          .filter((f) => f > 0),
      )].sort((x, y) => x - y);
      if (fees.length === 1) fee = `${t('মাসিক বেতন')} ৳${bn(fees[0])}`;
      else if (fees.length > 1) fee = `${t('মাসিক বেতন')} ৳${bn(fees[0])}–৳${bn(fees[fees.length - 1])}`;
    }
    return { names, range, fee };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, classes, lang]);

  const orderOptions = draft
    ? divisionCards(draft.division, draft.id).length + 1
    : 1;

  return (
    <div className="agc-wrap">
      <div className="agc-head">
        <div>
          <h1>{t('ক্লাস গ্রুপ কার্ড তৈরি করুন')}</h1>
          <div className="agc-sub">
            {t('নিজের মতো কার্ড বানান — কার্ডের নাম দিন, ভেতরে কোন কোন শ্রেণি থাকবে বেছে নিন, রং ও ক্রম ঠিক করুন। ওয়েবসাইটে অটো দেখাবে।')}
          </div>
        </div>
        <button type="button" className="agc-btn agc-btn-gold" onClick={newCard}>
          ＋ {t('নতুন কার্ড তৈরি করুন')}
        </button>
      </div>

      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <div className="agc-layout">
        {/* ---- card list ---- */}
        <div className="agc-panel">
          <h2>{t('আমার তৈরি কার্ডসমূহ')}</h2>
          <div className="agc-hint">{t('↑ ↓ দিয়ে কার্ডের ক্রম বদলান — ওয়েবসাইটে এই ক্রমেই দেখাবে।')}</div>
          <div className="agc-hint">{t('নতুন কার্ড তৈরি করলে আগের কার্ডগুলো যেমন আছে তেমনই থাকবে।')}</div>
          {loading ? (
            <div className="agc-empty">{t('লোড হচ্ছে…')}</div>
          ) : cards.length === 0 ? (
            <div className="agc-empty">{t('এখনো কোনো কার্ড তৈরি করা হয়নি — নতুন কার্ড তৈরি করুন।')}</div>
          ) : (
            cards.map((card) => {
              const siblings = divisionCards(card.division);
              const idx = siblings.findIndex((c) => c.id === card.id);
              return (
                <div
                  key={card.id ?? card.name}
                  className={`agc-cardrow${draft?.id != null && draft.id === card.id ? ' active' : ''}${card.active ? '' : ' off'}`}
                >
                  <div className="agc-row1">
                    <div
                      className="agc-swatchmini"
                      style={{ background: `linear-gradient(135deg, ${card.colorFrom}, ${card.colorTo})` }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="agc-name" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ overflowWrap: 'anywhere' }}>{card.name}</span>
                        {card.isDemo && (
                          <span
                            style={{
                              background: '#fff3cd', color: '#7a5a00', border: '1px solid #f0d48a',
                              borderRadius: 999, padding: '1px 10px', fontSize: 13, lineHeight: 1.6,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {t('ডেমো')}
                          </span>
                        )}
                      </div>
                      <div className="agc-meta">
                        {t(divisionLabel(card.division as DivisionKey, switches.coreDivision))} · {bn(card.classKeys.length)}{t('টি শ্রেণি')} · {t('ক্রম')} {bn(idx + 1)}
                      </div>
                      {card.isDemo && (
                        <div style={{ fontSize: 13.5, lineHeight: 1.6, color: '#7a5a00', marginTop: 2 }}>
                          {t('এডিট করলে এই কার্ডই মেইন কার্ড হবে')}
                        </div>
                      )}
                    </div>
                    <div className="agc-order">
                      <button type="button" className="agc-iconbtn" disabled={idx <= 0} onClick={() => moveCard(card, -1)} aria-label={t('উপরে তুলুন')}>↑</button>
                      <button type="button" className="agc-iconbtn" disabled={idx >= siblings.length - 1} onClick={() => moveCard(card, 1)} aria-label={t('নিচে নামান')}>↓</button>
                    </div>
                  </div>
                  <div className="agc-chips">
                    {card.classKeys.map((k) => (
                      <span className="agc-chip" key={k}>{className(k)}</span>
                    ))}
                  </div>
                  <div className="agc-actions">
                    <button type="button" className="agc-smallbtn" onClick={() => editCard(card)}>✎ {t('সম্পাদনা')}</button>
                    <button type="button" className="agc-smallbtn danger" onClick={() => remove(card)}>{t('মুছে ফেলুন')}</button>
                    <button type="button" className="agc-toggle" onClick={() => toggleVisible(card)} aria-pressed={card.active}>
                      {card.active ? t('দেখানো হচ্ছে') : t('লুকানো আছে')}
                      <span className={`agc-switch${card.active ? ' on' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
          <button type="button" className="agc-addcard" onClick={newCard}>
            ＋ {t('আরেকটি কার্ড যোগ করুন')}
          </button>
        </div>

        {/* ---- editor + preview ---- */}
        {draft ? (
          <div className="agc-editor-grid">
            <div className="agc-panel">
              <h2>
                {draft.id == null
                  ? t('নতুন কার্ড')
                  : `${t('কার্ড সম্পাদনা')} — ${draft.name || t('নামহীন')}`}
              </h2>
              <div className="agc-hint">{t('যা বদলাবেন, ডান পাশে (মোবাইলে নিচে) সাথে সাথে প্রিভিউতে দেখতে পাবেন।')}</div>
              {draft.isDemo && (
                <div
                  style={{
                    background: '#fff8e1', border: '1.5px solid #f0d48a', borderRadius: 12,
                    padding: '10px 14px', fontSize: 15, lineHeight: 1.65, color: '#5c4700',
                    marginBottom: 14, display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      background: '#f5b301', color: '#231a00', borderRadius: 999,
                      padding: '0 10px', fontSize: 13.5, lineHeight: 1.7, whiteSpace: 'nowrap',
                    }}
                  >
                    {t('ডেমো')}
                  </span>
                  <span style={{ flex: '1 1 200px', minWidth: 0 }}>
                    {t('এডিট করলে এই কার্ডই মেইন কার্ড হবে')} — {t('নতুন কার্ড তৈরি করলে আগের কার্ডগুলো যেমন আছে তেমনই থাকবে।')}
                  </span>
                </div>
              )}

              <label className="agc-label" htmlFor="agc-name">{t('কার্ডের নাম')}</label>
              <input
                id="agc-name"
                className="agc-input"
                type="text"
                value={draft.name}
                placeholder={t('যেমন: নূরানী')}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />

              <div className="agc-two">
                <div>
                  <label className="agc-label" htmlFor="agc-division">{t('কোন বিভাগে দেখাবে')}</label>
                  <select
                    id="agc-division"
                    className="agc-select"
                    value={draft.division}
                    onChange={(e) => {
                      const division = e.target.value;
                      const count = cards.filter((c) => c.division === division && c.id !== draft.id).length;
                      setDraft({ ...draft, division, sortOrder: Math.min(draft.sortOrder, count) });
                    }}
                  >
                    {divisionOptions.map((d) => (
                      <option key={d.key} value={d.key}>
                        {t(divisionLabel(d.key, switches.coreDivision))}
                      </option>
                    ))}
                    {!divisionOptions.some((d) => d.key === draft.division) && (
                      <option value={draft.division}>
                        {t(divisionLabel(draft.division as DivisionKey, switches.coreDivision))}
                      </option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="agc-label" htmlFor="agc-order">{t('ক্রম (কত নম্বরে থাকবে)')}</label>
                  <select
                    id="agc-order"
                    className="agc-select"
                    value={Math.min(draft.sortOrder, orderOptions - 1)}
                    onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) })}
                  >
                    {Array.from({ length: orderOptions }, (_, i) => (
                      <option key={i} value={i}>{bn(i + 1)} {t('নম্বরে')}</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="agc-label" htmlFor="agc-range">
                {t('কার্ডের নিচের লেখা (রেঞ্জ)')} — {t('খালি রাখলে শ্রেণি থেকে অটো আসবে')}
              </label>
              <input
                id="agc-range"
                className="agc-input"
                type="text"
                value={draft.rangeText}
                placeholder={preview?.range || t('যেমন: প্লে শ্রেণি – প্রথম শ্রেণি')}
                onChange={(e) => setDraft({ ...draft, rangeText: e.target.value })}
              />

              <label className="agc-label">{t('এই কার্ডে কোন কোন শ্রেণি থাকবে')} — {t('ট্যাপ করে বেছে নিন')}</label>
              {classes.length === 0 ? (
                <div className="agc-empty">{t('কোনো শ্রেণি পাওয়া যায়নি — আগে ক্লাস কাস্টমাইজ থেকে শ্রেণি যোগ করুন।')}</div>
              ) : (
                <div className="agc-classpick">
                  {classes.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      className={`agc-pick${draft.classKeys.includes(c.key) ? ' on' : ''}`}
                      onClick={() => toggleClass(c.key)}
                      aria-pressed={draft.classKeys.includes(c.key)}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}

              {draft.classKeys.length > 0 && (
                <>
                  <label className="agc-label">{t('বেছে নেওয়া শ্রেণির ক্রম')} — {t('↑ ↓ দিয়ে আগে-পরে করুন')}</label>
                  <div className="agc-selected">
                    {draft.classKeys.map((k, i) => (
                      <div className="agc-selrow" key={k}>
                        <span className="agc-num">{bn(i + 1)}</span>
                        {className(k)}
                        <span className="agc-seltools">
                          <button type="button" className="agc-iconbtn" disabled={i === 0} onClick={() => moveClass(i, -1)} aria-label={t('উপরে তুলুন')}>↑</button>
                          <button type="button" className="agc-iconbtn" disabled={i === draft.classKeys.length - 1} onClick={() => moveClass(i, 1)} aria-label={t('নিচে নামান')}>↓</button>
                          <button type="button" className="agc-x" onClick={() => toggleClass(k)} aria-label={t('সরিয়ে দিন')}>✕</button>
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <label className="agc-label">{t('কার্ডের রং')}</label>
              <div className="agc-colors">
                {PRESETS.map((p) => {
                  const sel = draft.colorFrom.toLowerCase() === p.from && draft.colorTo.toLowerCase() === p.to;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      title={t(p.label)}
                      aria-label={t(p.label)}
                      aria-pressed={sel}
                      className={`agc-color${sel ? ' sel' : ''}`}
                      style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}
                      onClick={() => setDraft({ ...draft, colorFrom: p.from, colorTo: p.to })}
                    />
                  );
                })}
              </div>
              <div className="agc-custom">
                {t('নিজের রং বানাতে চাইলে:')} {t('শুরু')}
                <input
                  type="color"
                  value={draft.colorFrom}
                  onChange={(e) => setDraft({ ...draft, colorFrom: e.target.value })}
                  aria-label={t('শুরুর রং')}
                />
                {t('শেষ')}
                <input
                  type="color"
                  value={draft.colorTo}
                  onChange={(e) => setDraft({ ...draft, colorTo: e.target.value })}
                  aria-label={t('শেষের রং')}
                />
              </div>

              <label className="agc-label" htmlFor="agc-fee-mode">{t('মাসিক বেতনের লেখা')}</label>
              <select
                id="agc-fee-mode"
                className="agc-select"
                value={draft.feeMode}
                onChange={(e) => setDraft({ ...draft, feeMode: e.target.value as FeeMode })}
              >
                <option value="auto">{t('অটো — শ্রেণির বেতন থেকে আসবে')}{preview?.fee && draft.feeMode === 'auto' ? ` (${preview.fee})` : ''}</option>
                <option value="hidden">{t('দেখাবেন না')}</option>
                <option value="custom">{t('নিজে লিখবো')}</option>
              </select>
              {draft.feeMode === 'custom' && (
                <>
                  <div style={{ height: 10 }} />
                  <input
                    className="agc-input"
                    type="text"
                    value={draft.feeText}
                    placeholder={t('যেমন: ৳৫০০')}
                    onChange={(e) => setDraft({ ...draft, feeText: e.target.value })}
                  />
                </>
              )}

              <label className="agc-label">{t('ওয়েবসাইটে দেখানো')}</label>
              <button
                type="button"
                className="agc-toggle"
                style={{ marginLeft: 0 }}
                onClick={() => setDraft({ ...draft, active: !draft.active })}
                aria-pressed={draft.active}
              >
                {draft.active ? t('দেখানো হচ্ছে') : t('লুকানো আছে')}
                <span className={`agc-switch${draft.active ? ' on' : ''}`} />
              </button>

              <div className="agc-savebar">
                <button type="button" className="agc-btn agc-btn-save" disabled={saving} onClick={save}>
                  {saving ? t('সংরক্ষণ হচ্ছে…') : t('সংরক্ষণ করুন')}
                </button>
                <button type="button" className="agc-btn agc-btn-cancel" onClick={cancel}>
                  {t('বাতিল')}
                </button>
              </div>
            </div>

            <div className="agc-preview-wrap">
              <span className="agc-preview-tag">{t('লাইভ প্রিভিউ — ওয়েবসাইটে যেমন দেখাবে')}</span>
              <div className="agc-preview-bg">
                <div
                  className="agc-gcard"
                  style={{ background: `linear-gradient(120deg, ${draft.colorFrom} 0%, ${draft.colorTo} 100%)` }}
                >
                  <h3>{draft.name || t('কার্ডের নাম')}</h3>
                  {preview?.range && <div className="agc-range">{preview.range}</div>}
                  {preview?.fee && <div className="agc-fee">{preview.fee}</div>}
                  <div className="agc-pills">
                    {(preview?.names.length ? preview.names : [t('শ্রেণি বেছে নিন')]).map((n) => (
                      <div className="agc-pill" key={n}>{n} <span>›</span></div>
                    ))}
                  </div>
                </div>
              </div>
              {!draft.active && (
                <div className="agc-note">{t('কার্ডটি এখন লুকানো আছে — সংরক্ষণ করলেও ওয়েবসাইটে দেখাবে না। দেখাতে চাইলে “দেখানো হচ্ছে” চালু করুন।')}</div>
              )}
              <div className="agc-note">
                {t('সংরক্ষণ করলেই কার্ডটি বিভাগ পেজের “কোর্স ও শ্রেণি” সেকশনে এই ক্রমে দেখাবে। শ্রেণিতে ট্যাপ করলে সেই শ্রেণির পেজ খুলবে। নতুন শ্রেণি যোগ হলে এখান থেকেই যেকোনো কার্ডে বসাতে পারবেন।')}
              </div>
            </div>
          </div>
        ) : (
          <div className="agc-panel">
            <div className="agc-empty">
              {loading ? t('লোড হচ্ছে…') : t('বাম পাশ থেকে কার্ড বেছে সম্পাদনা করুন, অথবা নতুন কার্ড তৈরি করুন।')}
            </div>
            {!loading && (
              <button type="button" className="agc-btn agc-btn-save" onClick={newCard}>
                ＋ {t('নতুন কার্ড তৈরি করুন')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
