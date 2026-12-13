'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';

// Attendance rules (2026-12-09, Phase 2): class start time + how many
// minutes after it a tap still counts as present. An RFID tap after
// start + lateAfterMinutes is marked Late; a tap before that is Present.
export default function AttendanceSettingsPage() {
  const { t } = useLang();
  // Blank until the DB row loads (seeded 07:00 + 15).
  const [lateAfterMinutes, setLateAfterMinutes] = useState(0);
  const [startTime, setStartTime] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await api.getAttendanceSettings();
      if (r.ok) {
        setLateAfterMinutes(r.data.lateAfterMinutes);
        setStartTime(r.data.startTime);
      } else {
        setErr(r.error);
      }
      setLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setErr('');
    setMsg('');
    const late = Number(lateAfterMinutes);
    if (!Number.isFinite(late) || late < 0 || late > 120) {
      setErr(t('দেরির মিনিট ০ থেকে ১২০-এর মধ্যে হতে হবে।'));
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(startTime)) {
      setErr(t('ক্লাস শুরুর সময় সঠিকভাবে দিন (ঘণ্টা:মিনিট)।'));
      return;
    }
    setBusy(true);
    const r = await api.saveAttendanceSettings({ lateAfterMinutes: late, startTime });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setLateAfterMinutes(r.data.lateAfterMinutes);
    setStartTime(r.data.startTime);
    setMsg(t('হাজিরার নিয়ম সংরক্ষিত হয়েছে।'));
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('হাজিরার নিয়ম')}</h1>
      <p className="muted">
        {t('RFID কার্ড ট্যাপের সময় ক্লাস শুরুর সময়ের চেয়ে দেরির মিনিটের বেশি পরে হলে সেই হাজিরা "দেরি" হিসেবে গণ্য হবে; তার আগে ট্যাপ করলে "উপস্থিত" হবে। যেমন — ক্লাস শুরু সকাল ৭:০০, দেরির মিনিট ১৫ হলে ৭:১৫-এর পরে ট্যাপ করলে দেরি হবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}
      <div className="panel">
        {!loaded ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                <label>{t('ক্লাস শুরুর সময়')}</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  style={{ maxWidth: 180 }}
                />
              </div>
              <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                <label>{t('দেরি ধরা হবে (মিনিট, ০–১২০)')}</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={lateAfterMinutes}
                  onChange={(e) => setLateAfterMinutes(Number(e.target.value))}
                  style={{ maxWidth: 140 }}
                />
              </div>
            </div>
            <div style={{ marginTop: 12 }}>
              <button className="btn" disabled={busy} onClick={save}>
                {busy ? t('সংরক্ষণ হচ্ছে…') : t('সংরক্ষণ করুন')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
