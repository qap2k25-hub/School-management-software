'use client';

import { useEffect, useState } from 'react';
import { api, type RfidCardOut, type Student } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';

// RFID cards (2026-12-09, Phase 2): link a card UID to a student, unlink
// it, and manage the machine key the RFID reader must send with every tap.
export default function AttendanceCardsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [cards, setCards] = useState<RfidCardOut[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Link form.
  const [cardUid, setCardUid] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [searchCls, setSearchCls] = useState('');
  const [searchResults, setSearchResults] = useState<Student[]>([]);
  const [searching, setSearching] = useState(false);
  const [studentId, setStudentId] = useState<number | ''>('');

  // RFID key.
  const [rfidKey, setRfidKey] = useState<string | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadCards = async () => {
    const r = await api.listRfidCards();
    if (r.ok) setCards(r.data);
    else setErr(r.error);
  };

  const loadKey = async () => {
    const r = await api.getRfidKey();
    if (r.ok) {
      setRfidKey(r.data.key);
      setHasKey(r.data.hasKey);
    } else {
      setErr(r.error);
    }
  };

  useEffect(() => {
    (async () => {
      await Promise.all([loadCards(), loadKey()]);
      setLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const searchStudents = async () => {
    setSearching(true);
    const r = await api.get<Student[]>(
      '/api/students?q=' +
        encodeURIComponent(searchQ.trim()) +
        '&className=' +
        encodeURIComponent(searchCls),
    );
    setSearching(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setSearchResults(r.data.filter((s) => s.status === 'সক্রিয়'));
    setStudentId('');
  };

  const link = async () => {
    setErr('');
    setMsg('');
    if (!cardUid.trim()) {
      setErr(t('কার্ডের UID দিন।'));
      return;
    }
    if (!studentId) {
      setErr(t('ছাত্র নির্বাচন করুন।'));
      return;
    }
    setBusy(true);
    const r = await api.linkRfidCard({ cardUid: cardUid.trim(), studentId: Number(studentId) });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('কার্ড যুক্ত হয়েছে।'));
    setCardUid('');
    setStudentId('');
    setSearchResults([]);
    setSearchQ('');
    loadCards();
  };

  const unlink = async (c: RfidCardOut) => {
    if (!confirm(t('এই কার্ডটি {name} থেকে খুলে ফেলবেন?', { name: c.studentName }))) return;
    setErr('');
    setMsg('');
    const r = await api.unlinkRfidCard(c.id);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('কার্ড খোলা হয়েছে।'));
    loadCards();
  };

  const copyKey = async () => {
    if (!rfidKey) return;
    try {
      await navigator.clipboard.writeText(rfidKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr(t('কপি করা যায়নি — কী-টি হাতে লিখে নিন।'));
    }
  };

  const regenerate = async () => {
    if (
      !confirm(
        t('নতুন কী বানালে আগের কী-টি আর কাজ করবে না — RFID মেশিনে নতুন কী-টি আবার বসাতে হবে। নতুন কী বানাবেন?'),
      )
    )
      return;
    setErr('');
    setMsg('');
    const r = await api.regenerateRfidKey();
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setRfidKey(r.data.key);
    setHasKey(true);
    setMsg(t('নতুন কী বানানো হয়েছে — মেশিনে নতুন কী-টি বসিয়ে নিন।'));
  };

  const picked = searchResults.find((s) => s.row === studentId);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('RFID কার্ড')}</h1>
      <p className="muted">
        {t('প্রত্যেক ছাত্রের আইডি কার্ডের RFID UID এখানে যুক্ত করুন। মেশিনে কার্ড ট্যাপ করলে ওই ছাত্রের হাজিরা উঠবে।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}

      <div className="panel">
        <h2>{t('কার্ড যুক্ত করুন')}</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <label>{t('কার্ডের UID')}</label>
            <input
              value={cardUid}
              onChange={(e) => setCardUid(e.target.value)}
              placeholder={t('যেমন: 04A1B2C3D4E80')}
              style={{ maxWidth: '100%' }}
            />
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          <label>{t('ছাত্র খুঁজুন (নাম / রোল / মোবাইল)')}</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') searchStudents();
              }}
              style={{ flex: '1 1 180px', minWidth: 0 }}
            />
            <select value={searchCls} onChange={(e) => setSearchCls(e.target.value)} style={{ maxWidth: 140 }}>
              <option value="">{t('সব শ্রেণি')}</option>
              {classNames.map((c) => (
                <option key={c} value={c}>
                  {fmt.classLabel(c, labelBn(c))}
                </option>
              ))}
            </select>
            <button type="button" className="btn secondary" disabled={searching} onClick={searchStudents}>
              {searching ? t('খুঁজছি…') : t('খুঁজুন')}
            </button>
          </div>
        </div>
        {searchResults.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <label>{t('ছাত্র নির্বাচন করুন')}</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value ? Number(e.target.value) : '')}
              style={{ maxWidth: '100%' }}
            >
              <option value="">{t('— নির্বাচন করুন —')}</option>
              {searchResults.map((s) => (
                <option key={s.row} value={s.row}>
                  {s.name} — {t('রোল')} {s.roll} ({fmt.classLabel(s.className, labelBn(s.className))})
                </option>
              ))}
            </select>
            {picked && (
              <p className="muted" style={{ marginTop: 6 }}>
                {picked.name} • {t('রোল')} {picked.roll} • {fmt.classLabel(picked.className, labelBn(picked.className))} • {picked.uniqueId}
              </p>
            )}
          </div>
        )}
        {searchResults.length === 0 && searchQ.trim() !== '' && !searching && (
          <p className="muted" style={{ marginTop: 8 }}>
            {t('কোনো ছাত্র পাওয়া যায়নি।')}
          </p>
        )}
        <div style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy} onClick={link}>
            {busy ? t('যুক্ত হচ্ছে…') : t('কার্ড যুক্ত করুন')}
          </button>
        </div>
      </div>

      <div className="panel">
        <h2>{t('যুক্ত কার্ডগুলো')}</h2>
        {!loaded ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : cards.length === 0 ? (
          <p className="muted">{t('এখনো কোনো কার্ড যুক্ত হয়নি।')}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('কার্ড UID')}</th>
                <th>{t('ছাত্র')}</th>
                <th>{t('রোল')}</th>
                <th>{t('শ্রেণি')}</th>
                <th>{t('অবস্থা')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cards.map((c) => (
                <tr key={c.id}>
                  <td style={{ wordBreak: 'break-all' }}>{c.cardUid}</td>
                  <td>{c.studentName}</td>
                  <td>{c.roll}</td>
                  <td>{fmt.classLabel(c.className, labelBn(c.className))}</td>
                  <td>{c.active ? t('সক্রিয়') : t('নিষ্ক্রিয়')}</td>
                  <td>
                    <button type="button" className="btn small danger" onClick={() => unlink(c)}>
                      {t('খুলুন')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <h2>{t('RFID মেশিনের কী')}</h2>
        <p className="muted">
          {t('মেশিন প্রতিটি ট্যাপের সঙ্গে এই কী-টি পাঠাবে। কী বদলালে মেশিনে নতুন কী-টি আবার বসাতে হবে, নাহলে ট্যাপ কাজ করবে না।')}
        </p>
        {!loaded ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : !hasKey || !rfidKey ? (
          <p className="muted">{t('এখনো কোনো কী বানানো হয়নি — নিচের বোতামে নতুন কী বানান।')}</p>
        ) : (
          <div
            style={{
              wordBreak: 'break-all',
              fontFamily: 'monospace',
              fontSize: 13,
              background: '#f1f5fa',
              border: '1px solid #d7dee8',
              borderRadius: 8,
              padding: '10px 12px',
            }}
          >
            {rfidKey}
          </div>
        )}
        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn secondary" disabled={!rfidKey} onClick={copyKey}>
            {copied ? t('কপি হয়েছে ✓') : t('কী কপি করুন')}
          </button>
          <button type="button" className="btn secondary" onClick={regenerate}>
            {t('নতুন কী বানান')}
          </button>
        </div>
        <p className="muted" style={{ marginTop: 12 }}>
          {t('মেশিনকে যা পাঠাতে হবে:')}
        </p>
        <div
          style={{
            wordBreak: 'break-all',
            fontFamily: 'monospace',
            fontSize: 13,
            background: '#f1f5fa',
            border: '1px solid #d7dee8',
            borderRadius: 8,
            padding: '10px 12px',
          }}
        >
          POST /api/public/attendance/rfid-tap
          <br />
          {'{ "cardUid": "...", "key": "<' + t('উপরের কী') + '>", "time": "HH:mm" }'}
        </div>
      </div>
    </div>
  );
}
