'use client';

// প্রতিষ্ঠানের নিয়ন্ত্রণ — mockup owner-panel-special-03.
// Switches are stored now; enforcement comes with the multi-tenant
// foundation. Switches are owner-only by design.
import { useCallback, useEffect, useState } from 'react';
import {
  ownerApi, CORE_DIVISION_BN, PACKAGE_BN, DIVISION_BN, FEATURE_BN,
  INSTITUTION_TYPE_BN, INSTITUTION_TYPE_EN,
  type OwnerInstitution, type DivisionKey, type FeatureKey, type InstitutionAdmin, type InstitutionType,
} from '@/lib/ownerApi';
import { money, monthLabelBn, monthInput } from '@/lib/utils';
import { OwnerHeader, Switch, OwnerError } from '@/components/owner/ui';

export default function OwnerInstitutionPage({ params }: { params: { id: string } }) {
  const id = parseInt(params.id, 10);
  const [inst, setInst] = useState<OwnerInstitution | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rent, setRent] = useState('');
  const [domain, setDomain] = useState('');
  const [dbUrl, setDbUrl] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [admins, setAdmins] = useState<InstitutionAdmin[]>([]);
  const [resetUsername, setResetUsername] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const r = await ownerApi.institution(id);
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      setInst(null);
      return;
    }
    setError('');
    setInst(r.data);
    setRent(String(r.data.monthlyRent));
    setDomain(r.data.domain);
    const a = await ownerApi.admins(id);
    if (a.ok) {
      setAdmins(a.data.admins);
      setResetUsername((prev) => prev || (a.data.admins[0]?.username ?? ''));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function patch(body: Record<string, unknown>, optimistic?: OwnerInstitution) {
    if (optimistic) setInst(optimistic);
    setBusy(true);
    setNotice('');
    const r = await ownerApi.updateInstitution(id, body);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      load();
      return;
    }
    setError('');
    setInst(r.data);
    setRent(String(r.data.monthlyRent));
    setDomain(r.data.domain);
  }

  function toggleDivision(key: DivisionKey) {
    if (!inst) return;
    const next = { ...inst, divisions: { ...inst.divisions, [key]: !inst.divisions[key] } };
    patch({ divisions: next.divisions }, next);
  }

  function toggleFeature(key: FeatureKey) {
    if (!inst) return;
    const next = { ...inst, features: { ...inst.features, [key]: !inst.features[key] } };
    patch({ features: next.features }, next);
  }

  async function togglePayment() {
    if (!inst) return;
    setBusy(true);
    setNotice('');
    const r = await ownerApi.markPayment(id, monthInput(), !inst.payment?.paid);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError('');
    setInst(r.data);
    setNotice(r.data.payment?.paid ? 'এই মাসের পেমেন্ট পরিশোধিত হিসেবে চিহ্নিত হয়েছে।' : 'এই মাসের পেমেন্ট বাকি হিসেবে চিহ্নিত হয়েছে।');
  }

  async function toggleStatus() {
    if (!inst) return;
    const suspending = inst.status === 'active';
    if (suspending && !window.confirm(`${inst.name} সাময়িক বন্ধ করবেন?`)) return;
    await patch({ status: suspending ? 'suspended' : 'active' });
    setNotice(suspending ? 'প্রতিষ্ঠানটি সাময়িক বন্ধ করা হয়েছে।' : 'প্রতিষ্ঠানটি আবার চালু করা হয়েছে।');
  }

  async function provisionDatabase() {
    if (!inst) return;
    if (!window.confirm(`${inst.name}-এর আলাদা ডেটাবেস চালু করবেন?`)) return;
    setBusy(true);
    setNotice('');
    const r = await ownerApi.provisionDatabase(id, {
      databaseUrl: dbUrl.trim(), adminName: adminName.trim(),
      adminUsername: adminUsername.trim(), adminPassword,
    });
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setError('');
    setInst(r.data);
    setDbUrl(''); setAdminPassword('');
    setNotice(
      r.data.demoSeedError
        ? `আলাদা ডেটাবেস চালু হয়েছে, কিন্তু ডেমো ডেটা বসানো যায়নি (${r.data.demoSeedError})। নিচের "ডেমো ডেটা বসাও" বোতামে আবার চেষ্টা করুন।`
        : 'আলাদা ডেটাবেস চালু হয়েছে, ডেমো ডেটাও বসানো হয়েছে। এখন এই প্রতিষ্ঠানের ডোমেইনে ওদের নিজের ডেটাই দেখাবে — ডেমো দেখে ওরা বুঝতে পারবে কোথায় কোন তথ্য বসাতে হবে।',
    );
  }

  async function seedDemo() {
    if (!inst) return;
    if (!window.confirm(
      `${inst.name}-এ ডেমো ডেটা বসাবেন?\n\nশুধু খালি জায়গাগুলোতে ডেমো বসবে — ওদের বসানো আসল তথ্য মুছবে না, বদলাবেও না।`,
    )) return;
    setBusy(true);
    setNotice('');
    const r = await ownerApi.seedDemo(id);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setError('');
    const total = Object.values(r.data.demoSeed || {}).reduce((a, b) => a + b, 0);
    setNotice(total > 0
      ? `ডেমো ডেটা বসানো হয়েছে (${total}টি নমুনা তথ্য)। ওরা ডেমো দেখে বুঝতে পারবে কোথায় কোন তথ্য বসাতে হবে, তারপর নিজেদের তথ্য বসিয়ে নেবে।`
      : 'সব জায়গায় ইতিমধ্যে তথ্য আছে — নতুন করে ডেমো বসানোর খালি জায়গা পাওয়া যায়নি।');
  }

  async function resetAdminPassword() {
    if (!inst || !resetUsername) return;
    if (resetPassword.length < 8) { setError('নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে। (New password must be at least 8 characters.)'); return; }
    if (resetPassword !== resetConfirm) { setError('দুইবার দেওয়া পাসওয়ার্ড মিলছে না। (Passwords do not match.)'); return; }
    if (!window.confirm(`${inst.name}-এর অ্যাডমিন "${resetUsername}"-এর পাসওয়ার্ড বদলে দেবেন?\nReset password for admin "${resetUsername}"?`)) return;
    setBusy(true);
    setNotice('');
    const r = await ownerApi.resetAdminPassword(id, resetUsername, resetPassword);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    setError('');
    setResetPassword(''); setResetConfirm('');
    setNotice(`অ্যাডমিন "${r.data.username}"-এর পাসওয়ার্ড বদলে দেওয়া হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করা যাবে। (Password reset done — log in with the new password.)`);
  }

  const coreLabel = inst ? (CORE_DIVISION_BN[inst.coreDivision] || 'মাদ্রাসা বিভাগ') : '';

  return (
    <>
      <OwnerHeader
        title={inst ? inst.name : 'প্রতিষ্ঠানের নিয়ন্ত্রণ'}
        subtitle="প্রতিষ্ঠানের নিয়ন্ত্রণ"
        backHref="/owner/institutions"
      />

      {loading ? <p className="own-loading">লোড হচ্ছে…</p> : null}
      {!loading && error && !inst ? <OwnerError error={error} onRetry={load} /> : null}
      {error && inst ? <div className="own-error" role="alert">{error}</div> : null}
      {notice ? <div className="own-success" role="status">{notice}</div> : null}

      {inst ? (
        <>
          <div className="own-card gold-edge own-mb">
            <div className="own-strip">
              <div>
                <div className="own-strip-label">ভাড়া</div>
                <div className="own-strip-value gold">{money(inst.monthlyRent)}/মাস</div>
              </div>
              <div>
                <div className="own-strip-label">প্যাকেজ</div>
                <div className="own-strip-value">{PACKAGE_BN[inst.package] || inst.package}</div>
              </div>
              <div>
                <div className="own-strip-label">অবস্থা</div>
                <div className="own-strip-value" style={{ color: inst.status === 'active' ? 'var(--own-green)' : 'var(--own-red)' }}>
                  {inst.status === 'active' ? 'সক্রিয়' : 'বন্ধ'}
                </div>
              </div>
            </div>
          </div>

          <h2 className="own-section-title">
            প্রতিষ্ঠানের ধরন <span className="hint">Institution type</span>
          </h2>
          <div className="own-card own-mb">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 12 }}>
              {(['salafi_qawmi', 'alia_coaching_cadet'] as InstitutionType[]).map((value) => {
                const current = (inst.type || 'alia_coaching_cadet') === value;
                return (
                  <button
                    key={value}
                    type="button"
                    disabled={busy}
                    aria-pressed={current}
                    onClick={() => {
                      if (!current) patch({ type: value }, { ...inst, type: value });
                    }}
                    style={{
                      textAlign: 'left',
                      borderRadius: 16,
                      padding: '16px 18px',
                      cursor: busy ? 'wait' : 'pointer',
                      fontFamily: 'inherit',
                      color: 'var(--own-text)',
                      background: current ? 'rgba(232, 193, 90, 0.14)' : 'rgba(255,255,255,0.03)',
                      border: current ? '2px solid var(--own-gold)' : '1px solid var(--own-border)',
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.5 }}>
                      {INSTITUTION_TYPE_BN[value]} {current ? '✓' : ''}
                    </div>
                    <div className="own-switch-sub">{INSTITUTION_TYPE_EN[value]}</div>
                    {current ? (
                      <div style={{ color: 'var(--own-gold2)', fontWeight: 800, fontSize: 13, marginTop: 6 }}>
                        বর্তমানে এই ধরন
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p className="own-note">ধরন বদলালে বিভাগের সুইচ বা টেমপ্লেট নিজে থেকে বদলাবে না — সেগুলো নিচের সুইচ দিয়ে বদলান।</p>
          </div>

          <h2 className="own-section-title">
            বিভাগসমূহ <span className="hint">সুইচ শুধু মালিকের হাতে</span>
          </h2>
          <div className="own-card own-mb">
            {(Object.keys(DIVISION_BN) as DivisionKey[]).map((key) => (
              <div className="own-switch-row" key={key}>
                <div className="own-switch-main">
                  <div className="own-switch-name">{key === 'madrasa' ? coreLabel : DIVISION_BN[key]}</div>
                  {key === 'madrasa' ? <div className="own-switch-sub">মূল বিভাগ</div> : null}
                </div>
                <Switch
                  on={inst.divisions[key]}
                  disabled={busy}
                  label={key === 'madrasa' ? coreLabel : DIVISION_BN[key]}
                  onToggle={() => toggleDivision(key)}
                />
              </div>
            ))}
          </div>

          <h2 className="own-section-title">
            হোমপেজ টেমপ্লেট <span className="hint">প্রতিষ্ঠানের ওয়েবসাইটের ডিজাইন</span>
          </h2>
          <div className="own-card own-mb">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 12 }}>
              {[
                { value: 'classic', label: 'মূল টেমপ্লেট (ক্লাসিক)', sub: 'বর্তমান নেভি ডিজাইন' },
                { value: 'green-gold', label: 'নতুন টেমপ্লেট (সবুজ-সোনালি)', sub: 'ক্রিম পটভূমি, গাঢ় সবুজ ও সোনালি' },
              ].map((opt) => {
                const current = (inst.homepageTemplate || 'classic') === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={busy}
                    aria-pressed={current}
                    onClick={() => {
                      if (!current) {
                        patch(
                          { homepageTemplate: opt.value },
                          { ...inst, homepageTemplate: opt.value },
                        );
                      }
                    }}
                    style={{
                      textAlign: 'left',
                      borderRadius: 16,
                      padding: '16px 18px',
                      cursor: busy ? 'wait' : 'pointer',
                      fontFamily: 'inherit',
                      color: 'var(--own-text)',
                      background: current ? 'rgba(232, 193, 90, 0.14)' : 'rgba(255,255,255,0.03)',
                      border: current
                        ? '2px solid var(--own-gold)'
                        : '1px solid var(--own-border)',
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.5 }}>
                      {opt.label} {current ? '✓' : ''}
                    </div>
                    <div className="own-switch-sub">{opt.sub}</div>
                    {current ? (
                      <div style={{ color: 'var(--own-gold2)', fontWeight: 800, fontSize: 13, marginTop: 6 }}>
                        বর্তমানে চালু আছে
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <h2 className="own-section-title">ফিচারসমূহ</h2>
          <div className="own-card own-mb">
            {(Object.keys(FEATURE_BN) as FeatureKey[]).map((key) => (
              <div className="own-switch-row" key={key}>
                <div className="own-switch-main">
                  <div className="own-switch-name">{FEATURE_BN[key]}</div>
                </div>
                <Switch
                  on={inst.features[key]}
                  disabled={busy}
                  label={FEATURE_BN[key]}
                  onToggle={() => toggleFeature(key)}
                />
              </div>
            ))}
          </div>

          <div className="own-card own-mb">
            <div className="own-row">
              <div className="own-row-main"><div className="own-row-name">প্যাকেজ</div></div>
              <select
                className="own-select"
                style={{ width: 'auto', minWidth: 150 }}
                value={inst.package}
                disabled={busy}
                onChange={(e) => patch({ package: e.target.value })}
                aria-label="প্যাকেজ"
              >
                <option value="basic">বেসিক</option>
                <option value="premium">প্রিমিয়াম</option>
                <option value="custom">কাস্টম</option>
              </select>
            </div>
            <div className="own-row">
              <div className="own-row-main">
                <div className="own-row-name">মাসিক ভাড়া (৳)</div>
                <div className="own-row-sub">বদলে সংরক্ষণ চাপুন</div>
              </div>
              <input
                className="own-input"
                style={{ width: 130 }}
                inputMode="numeric"
                value={rent}
                onChange={(e) => setRent(e.target.value)}
                aria-label="মাসিক ভাড়া"
              />
              <button
                type="button" className="own-btn small" disabled={busy}
                onClick={() => patch({ monthlyRent: Math.max(0, parseInt(rent.replace(/[^\d]/g, ''), 10) || 0) })}
              >
                সংরক্ষণ
              </button>
            </div>
            <div className="own-row">
              <div className="own-row-main">
                <div className="own-row-name">ডোমেইন</div>
                <div className="own-row-sub">প্রতিষ্ঠানের নিজের ডোমেইন</div>
              </div>
              <input
                className="own-input"
                style={{ width: 190, maxWidth: '100%' }}
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="example.com, example.vercel.app"
                autoCapitalize="none"
                aria-label="ডোমেইন"
              />
              <button
                type="button" className="own-btn small" disabled={busy}
                onClick={() => patch({ domain: domain.trim() })}
              >
                সংরক্ষণ
              </button>
            </div>
            {!inst.isOwn ? (
              <div className="own-row">
                <div className="own-row-main">
                  <div className="own-row-name">এই মাসের পেমেন্ট</div>
                  <div className="own-row-sub">{monthLabelBn(monthInput())} · {money(inst.monthlyRent)}</div>
                </div>
                {inst.payment?.paid
                  ? <span className="own-pill paid">✓ পরিশোধিত</span>
                  : <span className="own-pill due">বাকি</span>}
                <button type="button" className="own-btn small ghost" disabled={busy} onClick={togglePayment}>
                  {inst.payment?.paid ? 'বাকি করুন' : 'পরিশোধিত করুন'}
                </button>
              </div>
            ) : null}
          </div>

          {!inst.isOwn ? (
            <>
              <h2 className="own-section-title">
                আলাদা ডেটাবেস <span className="hint">{inst.databaseProvisioned ? 'চালু আছে ✓' : 'এখনো চালু হয়নি'}</span>
              </h2>
              <div className="own-card own-mb">
                <p className="own-note" style={{ marginTop: 0 }}>
                  এই প্রতিষ্ঠানের জন্য Neon-এ আলাদা প্রজেক্ট বানিয়ে তার connection string এখানে বসান।
                  খালি ডেটাবেসে সব টেবিল নিজে থেকে তৈরি হয়ে যাবে, প্রথম অ্যাডমিন লগইন তৈরি হবে,
                  আর ডেমো ডেটাও বসে যাবে — যাতে ওরা ডেমো দেখে বুঝতে পারে কোথায় কোন তথ্য বসাতে হবে।
                </p>
                <div style={{ display: 'grid', gap: 10 }}>
                  <input className="own-input" value={dbUrl} onChange={(e) => setDbUrl(e.target.value)}
                    placeholder="postgresql://… (connection string)" autoCapitalize="none" aria-label="ডেটাবেসের ঠিকানা" />
                  <input className="own-input" value={adminName} onChange={(e) => setAdminName(e.target.value)}
                    placeholder="অ্যাডমিনের নাম" aria-label="অ্যাডমিনের নাম" />
                  <input className="own-input" value={adminUsername} onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="অ্যাডমিন ইউজারনেম" autoCapitalize="none" aria-label="অ্যাডমিন ইউজারনেম" />
                  <input className="own-input" type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="অ্যাডমিন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)" aria-label="অ্যাডমিন পাসওয়ার্ড" />
                  <button type="button" className="own-btn block" disabled={busy || !dbUrl.trim() || !adminUsername.trim() || adminPassword.length < 8}
                    onClick={provisionDatabase}>
                    {inst.databaseProvisioned ? 'ডেটাবেস আবার যাচাই/সংযোগ করুন' : 'আলাদা ডেটাবেস চালু করুন'}
                  </button>
                </div>
                {inst.databaseProvisioned ? (
                  <div style={{ marginTop: 16, borderTop: '1px solid var(--own-border)', paddingTop: 14 }}>
                    <p className="own-note" style={{ marginTop: 0 }}>
                      ডেমো ডেটা: ক্লাসের তালিকা, নমুনা ফি, নোটিশ, ইভেন্ট, শিক্ষক, ডেমো শিক্ষার্থীসহ
                      সব জায়গায় নমুনা তথ্য বসবে। শুধু খালি জায়গাগুলোতে বসবে —
                      ওদের বসানো আসল তথ্য মুছবে না, বদলাবেও না।
                    </p>
                    <button type="button" className="own-btn block ghost" disabled={busy} onClick={seedDemo}>
                      ডেমো ডেটা বসাও
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          <h2 className="own-section-title">
            অ্যাডমিন পাসওয়ার্ড রিসেট <span className="hint">Admin password reset</span>
          </h2>
          <div className="own-card own-mb">
            <p className="own-note" style={{ marginTop: 0 }}>
              প্রতিষ্ঠানের অ্যাডমিন পাসওয়ার্ড ভুলে গেলে এখান থেকে নতুন পাসওয়ার্ড বসিয়ে দিন।
              নতুন পাসওয়ার্ড শুধু এই প্রতিষ্ঠানের ডেটাবেসেই যাবে। (Set a new password if the institution admin forgot theirs.)
            </p>
            {admins.length ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 10 }}>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span className="own-row-sub">অ্যাডমিন ইউজারনেম (Admin username)</span>
                  <select className="own-select" value={resetUsername} disabled={busy}
                    onChange={(e) => setResetUsername(e.target.value)} aria-label="অ্যাডমিন ইউজারনেম (Admin username)">
                    {admins.map((a) => (
                      <option key={a.id} value={a.username}>
                        {a.username}{a.name && a.name !== a.username ? ` — ${a.name}` : ''} ({a.role})
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span className="own-row-sub">নতুন পাসওয়ার্ড (New password, কমপক্ষে ৮ অক্ষর)</span>
                  <input className="own-input" type="password" value={resetPassword} disabled={busy}
                    onChange={(e) => setResetPassword(e.target.value)} autoComplete="new-password"
                    placeholder="নতুন পাসওয়ার্ড (New password)" aria-label="নতুন পাসওয়ার্ড (New password)" />
                </label>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span className="own-row-sub">আবার লিখুন (Confirm new password)</span>
                  <input className="own-input" type="password" value={resetConfirm} disabled={busy}
                    onChange={(e) => setResetConfirm(e.target.value)} autoComplete="new-password"
                    placeholder="আবার লিখুন (Confirm)" aria-label="পাসওয়ার্ড আবার লিখুন (Confirm new password)" />
                </label>
              </div>
            ) : (
              <p className="own-note">এই প্রতিষ্ঠানের কোনো অ্যাডমিন অ্যাকাউন্ট পাওয়া যায়নি। (No admin account found for this institution.)</p>
            )}
            {admins.length ? (
              <button type="button" className="own-btn block" style={{ marginTop: 12 }}
                disabled={busy || !resetUsername || resetPassword.length < 8 || resetPassword !== resetConfirm}
                onClick={resetAdminPassword}>
                পাসওয়ার্ড রিসেট করুন (Reset password)
              </button>
            ) : null}
          </div>

          <p className="own-note">সুইচ শুধু মালিকের হাতে — প্রতিষ্ঠান নিজে বদলাতে পারবে না।</p>

          {inst.isOwn ? (
            <p className="own-note">এটি আপনার নিজের প্রতিষ্ঠান — এটি বন্ধ করা যাবে না।</p>
          ) : inst.status === 'active' ? (
            <button type="button" className="own-btn danger block" disabled={busy} onClick={toggleStatus}>
              সাময়িক বন্ধ করুন
            </button>
          ) : (
            <button type="button" className="own-btn block" disabled={busy} onClick={toggleStatus}>
              আবার চালু করুন
            </button>
          )}
        </>
      ) : null}
    </>
  );
}
