'use client';

// প্রতিষ্ঠানসমূহ — mockup owner-panel-special-02.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ownerApi, INSTITUTION_TYPE_BN, INSTITUTION_TYPE_EN, type OwnerInstitution, type InstitutionType } from '@/lib/ownerApi';
import { toBn, money } from '@/lib/utils';
import {
  OwnerHeader, OwnerTopNav, PaymentBadge, DivisionPills, OwnerError, initialOf,
} from '@/components/owner/ui';

export default function OwnerInstitutionsPage() {
  const router = useRouter();
  const [list, setList] = useState<OwnerInstitution[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<{ name: string; domain: string; coreDivision: string; type: InstitutionType; monthlyRent: string; package: string }>({ name: '', domain: '', coreDivision: 'madrasa', type: 'alia_coaching_cadet', monthlyRent: '', package: 'basic' });
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await ownerApi.institutions();
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      setList(null);
      return;
    }
    setError('');
    setList(r.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function create() {
    setFormError('');
    if (!form.name.trim()) {
      setFormError('প্রতিষ্ঠানের নাম দিন।');
      return;
    }
    setBusy(true);
    const r = await ownerApi.createInstitution({
      name: form.name.trim(),
      domain: form.domain.trim(),
      coreDivision: form.coreDivision,
      type: form.type,
      monthlyRent: Math.max(0, parseInt(form.monthlyRent.replace(/[^\d]/g, ''), 10) || 0),
      package: form.package,
    });
    setBusy(false);
    if (!r.ok) {
      setFormError(r.error);
      return;
    }
    router.push(`/owner/institutions/${r.data.id}`);
  }

  const active = list ? list.filter((i) => i.status === 'active').length : 0;
  const monthlyIncome = list
    ? list.filter((i) => !i.isOwn && i.payment?.paid).reduce((s, i) => s + (i.payment?.amount || 0), 0)
    : 0;

  return (
    <>
      <OwnerHeader title="প্রতিষ্ঠানসমূহ" nav={<OwnerTopNav />} />

      {loading ? <p className="own-loading">লোড হচ্ছে…</p> : null}
      {!loading && error ? <OwnerError error={error} onRetry={load} /> : null}

      {list ? (
        <>
          <div className="own-card gold-edge own-mb">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div className="own-stat-sub">মোট প্রতিষ্ঠান</div>
                <div style={{ fontSize: 20, fontWeight: 800 }}>
                  {toBn(list.length)}টি · {active === list.length ? 'সব সক্রিয়' : `${toBn(active)}টি সক্রিয়`}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="own-stat-sub">এই মাসের আয়</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--own-gold2)' }}>{money(monthlyIncome)}</div>
              </div>
            </div>
          </div>

          <div className="own-inst-grid own-mb">
            {list.map((inst) => (
              <Link key={inst.id} href={`/owner/institutions/${inst.id}`} className="own-card own-inst-card">
                <div className="own-inst-top">
                  <span className="own-avatar">{initialOf(inst.name)}</span>
                  <div className="own-row-main">
                    <div className="own-row-name">{inst.name}{inst.isOwn ? ' (QAP)' : ''}</div>
                    <div className="own-row-sub">
                      {inst.domain || 'ডোমেইন দেওয়া হয়নি'}
                      {' · '}{INSTITUTION_TYPE_BN[inst.type || 'alia_coaching_cadet']} ({INSTITUTION_TYPE_EN[inst.type || 'alia_coaching_cadet']})
                    </div>
                  </div>
                  <PaymentBadge inst={inst} />
                </div>
                <DivisionPills inst={inst} />
              </Link>
            ))}
          </div>

          {showForm ? (
            <form className="own-card gold-edge" onSubmit={(e) => { e.preventDefault(); create(); }}>
              <h2 className="own-section-title">নতুন প্রতিষ্ঠান যোগ করুন</h2>
              {formError ? <div className="own-error" role="alert">{formError}</div> : null}
              <label className="own-label" htmlFor="inst-name">প্রতিষ্ঠানের নাম</label>
              <input id="inst-name" className="own-input" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <label className="own-label" htmlFor="inst-domain">ডোমেইন (থাকলে)</label>
              <input id="inst-domain" className="own-input" value={form.domain}
                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                placeholder="example.edu.bd" autoCapitalize="none" />
              <label className="own-label" htmlFor="inst-type">প্রতিষ্ঠানের ধরন (Institution type)</label>
              <select id="inst-type" className="own-select" value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as InstitutionType })}>
                <option value="salafi_qawmi">সালাফি/কওমি (Salafi/Qawmi)</option>
                <option value="alia_coaching_cadet">আলিয়া/কোচিং/ক্যাডেট (Alia/Coaching/Cadet)</option>
              </select>
              <p className="own-note">
                {form.type === 'salafi_qawmi'
                  ? 'সালাফি/কওমি: মাদ্রাসা + নূরানী বিভাগ চালু, কোচিং + কম্পিউটার বন্ধ, সবুজ-সোনালি টেমপ্লেট দিয়ে শুরু হবে।'
                  : 'আলিয়া/কোচিং/ক্যাডেট: বর্তমান ডিফল্ট কাঠামো দিয়ে শুরু হবে।'}
              </p>
              <label className="own-label" htmlFor="inst-core">মূল বিভাগের নাম</label>
              <select id="inst-core" className="own-select" value={form.coreDivision}
                onChange={(e) => setForm({ ...form, coreDivision: e.target.value })}>
                <option value="madrasa">মাদ্রাসা বিভাগ</option>
                <option value="school">স্কুল বিভাগ</option>
                <option value="kindergarten">কিন্ডারগার্টেন বিভাগ</option>
              </select>
              <label className="own-label" htmlFor="inst-rent">মাসিক ভাড়া (৳)</label>
              <input id="inst-rent" className="own-input" inputMode="numeric" value={form.monthlyRent}
                onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })} placeholder="১০০০" />
              <label className="own-label" htmlFor="inst-package">প্যাকেজ</label>
              <select id="inst-package" className="own-select" value={form.package}
                onChange={(e) => setForm({ ...form, package: e.target.value })}>
                <option value="basic">বেসিক</option>
                <option value="premium">প্রিমিয়াম</option>
                <option value="custom">কাস্টম</option>
              </select>
              <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                <button type="submit" className="own-btn" disabled={busy}>
                  {busy ? 'অপেক্ষা করুন…' : 'যোগ করুন'}
                </button>
                <button type="button" className="own-btn ghost" onClick={() => setShowForm(false)}>বাতিল</button>
              </div>
            </form>
          ) : (
            <button type="button" className="own-btn block" onClick={() => setShowForm(true)}>
              + নতুন প্রতিষ্ঠান যোগ করুন
            </button>
          )}
          <p className="own-note">প্রতিষ্ঠানে ট্যাপ করলে সুইচ ও পেমেন্ট নিয়ন্ত্রণ খুলবে।</p>
        </>
      ) : null}
    </>
  );
}
