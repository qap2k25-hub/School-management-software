'use client';

import { useEffect, useState } from 'react';
import { api, type FeeSetupRow, type Settings } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { CLASS_ORDER } from '@/lib/utils';

export default function SettingsPage() {
  const { bootstrap, reload } = useBootstrap();
  const [s, setS] = useState<Settings | null>(null);
  const [fees, setFees] = useState<FeeSetupRow[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [newClass, setNewClass] = useState('');

  const load = async () => {
    const r = await api.get<Settings>('/api/settings');
    if (r.ok) setS(r.data);
    else setErr(r.error);
    const f = await api.get<FeeSetupRow[]>('/api/fee-setup');
    if (f.ok) setFees(f.data);
    const c = await api.get<string[]>('/api/classes');
    if (c.ok) setClasses(c.data);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    if (!s) return;
    const r = await api.post<{ saved: boolean }>('/api/settings', s);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg('সেটিংস সংরক্ষিত হয়েছে।');
    reload();
  };

  const saveFee = async (row: FeeSetupRow) => {
    const r = await api.post<{ className: string; monthlyFee: number }>('/api/fee-setup', {
      className: row.className,
      monthlyFee: Number(row.monthlyFee),
      admissionFee: Number(row.admissionFee || 0),
      otherFee: Number(row.otherFee || 0),
    });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(row.className + '-এর ফি সংরক্ষিত হয়েছে।');
    load();
  };

  const addClass = async () => {
    if (!newClass.trim()) return;
    const r = await api.post<{ className: string }>('/api/classes', { name: newClass.trim() });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setNewClass('');
    load();
  };

  const delClass = async (n: string) => {
    if (!confirm(n + ' শ্রেণি মুছবেন?')) return;
    const r = await api.del<{ deleted: boolean }>('/api/classes/' + encodeURIComponent(n));
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  if (!s) return <p>লোড হচ্ছে…</p>;

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>সেটিংস</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <p>
        ডেটা মোড: <span className="badge">{bootstrap?.mode === 'postgres' ? 'PostgreSQL (নিজস্ব ডেটাবেস)' : bootstrap?.mode || '—'}</span>{' '}
        <span className="muted">— এই ওয়েবসাইটের তথ্য নিজস্ব PostgreSQL-এ থাকে; Google Sheet-এর সাথে সিঙ্ক হয় না।</span>
      </p>
      <div className="panel">
        <h2>প্রতিষ্ঠান</h2>
        <div className="row">
          <div>
            <label>প্রতিষ্ঠানের নাম</label>
            <input value={s.instituteName} onChange={(e) => setS({ ...s, instituteName: e.target.value })} />
          </div>
          <div>
            <label>ঠিকানা</label>
            <input value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} />
          </div>
        </div>
        <div className="row">
          <div>
            <label>ফোন</label>
            <input value={s.phone} readOnly />
          </div>
          <div>
            <label>ইমেইল</label>
            <input value={s.email} readOnly />
          </div>
          <div>
            <label>শিক্ষাবর্ষ</label>
            <input value={s.session} onChange={(e) => setS({ ...s, session: e.target.value })} />
          </div>
          <div>
            <label>ভর্তি ফি</label>
            <input type="number" value={s.admissionFee || 0} onChange={(e) => setS({ ...s, admissionFee: Number(e.target.value) })} />
          </div>
        </div>
        <button className="btn" onClick={save}>
          সংরক্ষণ
        </button>
      </div>
      <div className="panel">
        <h2>ফি সেটআপ (মাসিক টিউশন ফি)</h2>
        <table>
          <thead>
            <tr>
              <th>শ্রেণি</th>
              <th>মাসিক ফি</th>
              <th>ভর্তি ফি</th>
              <th>অন্যান্য</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {fees.map((f) => (
              <tr key={f.className}>
                <td>{f.className}</td>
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
                    সংরক্ষণ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>শ্রেণি তালিকা</h2>
        {classes.map((c) => (
          <span key={c} className="tag" style={{ margin: 3 }}>
            {c}{' '}
            <button onClick={() => delClass(c)} style={{ border: 0, background: 'none', cursor: 'pointer' }}>
              ✕
            </button>
          </span>
        ))}
        <div className="row" style={{ marginTop: 10 }}>
          <div>
            <input value={newClass} onChange={(e) => setNewClass(e.target.value)} placeholder="নতুন শ্রেণির নাম" />
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn" onClick={addClass}>
              যোগ করুন
            </button>
          </div>
        </div>
      </div>
      <div className="panel">
        <h2>রুটিনের সেটিংস</h2>
        <div className="row">
          <div>
            <label>দিন সংখ্যা (১–৩১)</label>
            <input
              type="number"
              min="1"
              max="31"
              value={s.rangeDays}
              onChange={(e) => setS({ ...s, rangeDays: Number(e.target.value) })}
            />
          </div>
          <div>
            <label>প্রথম দিন</label>
            <input type="date" value={s.rangeStart} onChange={(e) => setS({ ...s, rangeStart: e.target.value })} />
          </div>
        </div>
        <button className="btn" onClick={save}>
          সংরক্ষণ
        </button>
      </div>
      <div className="panel">
        <h2>SMS সেটিংস</h2>
        <p className="err">
          SMS পাঠানো কনফিগার করা হয়নি — কোনো SMS টোকেন সংরক্ষিত নেই, তাই এই অ্যাপ থেকে SMS পাঠানো হবে না। নিচের ফিল্ডগুলো শুধু
          টেমপ্লেট/সেটিংস সংরক্ষণের জন্য।
        </p>
        <div className="row">
          <div>
            <label>Sender ID</label>
            <input value={s.smsSenderId || 'QAP'} onChange={(e) => setS({ ...s, smsSenderId: e.target.value })} />
          </div>
          <div>
            <label>টোকেন সংরক্ষিত?</label>
            <input value={s.smsTokenSaved ? 'হ্যাঁ' : 'না'} readOnly />
          </div>
        </div>
        <label>ফি টেমপ্লেট</label>
        <textarea rows={2} value={s.smsFeeTemplate || ''} onChange={(e) => setS({ ...s, smsFeeTemplate: e.target.value })} />
        <label>চেক-ইন টেমপ্লেট</label>
        <textarea rows={2} value={s.smsCheckInTemplate || ''} onChange={(e) => setS({ ...s, smsCheckInTemplate: e.target.value })} />
        <label>চেক-আউট টেমপ্লেট</label>
        <textarea rows={2} value={s.smsCheckOutTemplate || ''} onChange={(e) => setS({ ...s, smsCheckOutTemplate: e.target.value })} />
        <label>জন্মদিন টেমপ্লেট</label>
        <textarea rows={2} value={s.smsBirthdayTemplate || ''} onChange={(e) => setS({ ...s, smsBirthdayTemplate: e.target.value })} />
        <label>রেজাল্ট টেমপ্লেট</label>
        <textarea rows={2} value={s.smsResultTemplate || ''} onChange={(e) => setS({ ...s, smsResultTemplate: e.target.value })} />
        <div className="row">
          <div>
            <label>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!s.autoFee} onChange={(e) => setS({ ...s, autoFee: e.target.checked })} /> অটো
              ফি SMS
            </label>
          </div>
          <div>
            <label>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!s.autoAttendance} onChange={(e) => setS({ ...s, autoAttendance: e.target.checked })} />{' '}
              অটো হাজিরা SMS
            </label>
          </div>
          <div>
            <label>
              <input type="checkbox" style={{ width: 'auto' }} checked={!!s.autoBirthday} onChange={(e) => setS({ ...s, autoBirthday: e.target.checked })} />{' '}
              অটো জন্মদিন SMS
            </label>
          </div>
        </div>
        <button className="btn" onClick={save}>
          সংরক্ষণ
        </button>
      </div>
    </div>
  );
}
