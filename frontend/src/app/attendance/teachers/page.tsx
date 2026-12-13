'use client';

import { useEffect, useState } from 'react';
import { api, type AttendanceTeacher, type Teacher } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';

// Attendance teacher logins (2026-12-09, Phase 2): which teachers can log
// in to mark attendance, and which classes each one marks. An existing HR
// teacher can be enabled for login, or a new login-only teacher created.
// Login id is the teacher's email (2026-12-13). Passwords are never
// displayed; reset returns the password to the teacher's mobile number.
export default function AttendanceTeachersPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [list, setList] = useState<AttendanceTeacher[]>([]);
  const [hrTeachers, setHrTeachers] = useState<Teacher[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Add form: 'existing' picks an HR teacher, 'new' creates one.
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [teacherId, setTeacherId] = useState<number | ''>('');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('');
  const [password, setPassword] = useState('');
  const [classes, setClasses] = useState<string[]>([]);
  // Edit form (null = adding).
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editActive, setEditActive] = useState(true);

  const load = async () => {
    const r = await api.listAttendanceTeachers();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    (async () => {
      const [hr] = await Promise.all([api.get<Teacher[]>('/api/teachers')]);
      if (hr.ok) setHrTeachers(hr.data);
      await load();
      setLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleClass = (c: string) =>
    setClasses((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  const resetForm = () => {
    setMode('existing');
    setTeacherId('');
    setName('');
    setMobile('');
    setEmail('');
    setDesignation('');
    setPassword('');
    setClasses([]);
    setEditingId(null);
    setEditActive(true);
  };

  const pickExisting = (row: number | '') => {
    setTeacherId(row);
    const hr = hrTeachers.find((x) => x.row === row);
    setName(hr?.name ?? '');
    setMobile(hr?.mobile ?? '');
    setEmail(hr?.email ?? '');
    setDesignation(hr?.designation ?? '');
  };

  const startEdit = (at: AttendanceTeacher) => {
    setErr('');
    setMsg('');
    setEditingId(at.id);
    setMode('new');
    setTeacherId('');
    setName(at.name);
    setMobile(at.mobile);
    setEmail(at.email ?? '');
    setDesignation(at.designation);
    setPassword('');
    setClasses([...at.classes]);
    setEditActive(at.active);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = async () => {
    setErr('');
    setMsg('');
    if (editingId === null) {
      if (password.length < 6) {
        setErr(t('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'));
        return;
      }
      if (!email.trim()) {
        setErr(t('লগইনের জন্য শিক্ষকের ইমেইল দিন।'));
        return;
      }
      if (mode === 'existing' && !teacherId) {
        setErr(t('শিক্ষক নির্বাচন করুন।'));
        return;
      }
      if (mode === 'new' && !name.trim()) {
        setErr(t('শিক্ষকের নাম দিন।'));
        return;
      }
      if (classes.length === 0) {
        setErr(t('অন্তত একটি শ্রেণি নির্বাচন করুন।'));
        return;
      }
      setBusy(true);
      const r = await api.createAttendanceTeacher(
        mode === 'existing'
          ? { teacherId: Number(teacherId), email: email.trim(), password, classes }
          : { name: name.trim(), mobile: mobile.trim(), email: email.trim(), designation: designation.trim(), password, classes },
      );
      setBusy(false);
      if (!r.ok) {
        setErr(r.error);
        return;
      }
      setMsg(t('শিক্ষকের লগইন চালু হয়েছে।'));
      resetForm();
      load();
      return;
    }
    // Edit.
    if (password && password.length < 6) {
      setErr(t('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'));
      return;
    }
    if (!name.trim() || !email.trim()) {
      setErr(t('নাম ও ইমেইল দিন।'));
      return;
    }
    if (classes.length === 0) {
      setErr(t('অন্তত একটি শ্রেণি নির্বাচন করুন।'));
      return;
    }
    setBusy(true);
    const r = await api.updateAttendanceTeacher(editingId, {
      name: name.trim(),
      mobile: mobile.trim(),
      email: email.trim(),
      designation: designation.trim(),
      active: editActive,
      classes,
      ...(password ? { password } : {}),
    });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('শিক্ষকের তথ্য সংরক্ষিত হয়েছে।'));
    resetForm();
    load();
  };

  const resetPassword = async (at: AttendanceTeacher) => {
    if (!confirm(t('এই শিক্ষকের পাসওয়ার্ড রিসেট করবেন? নতুন পাসওয়ার্ড হবে তার মোবাইল নম্বর।'))) return;
    setErr('');
    setMsg('');
    const r = await api.resetAttendanceTeacherPassword(at.id);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(
      t('পাসওয়ার্ড রিসেট হয়েছে — {name} এখন তার ইমেইল ({email}) ও মোবাইল নম্বর পাসওয়ার্ড হিসেবে দিয়ে লগইন করতে পারবেন।', {
        name: at.name,
        email: at.email,
      }),
    );
    load();
  };

  const chip = (active: boolean, onClick: () => void, label: string) => (
    <button
      key={label}
      type="button"
      className={active ? 'btn small' : 'btn small secondary'}
      onClick={onClick}
      style={{ margin: '0 6px 6px 0' }}
    >
      {label}
    </button>
  );

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('শিক্ষক লগইন')}</h1>
      <p className="muted">
        {t('যেসব শিক্ষক হাজিরা নেবেন, তাদের লগইন এখান থেকে চালু করুন। প্রত্যেক শিক্ষকের জন্য শ্রেণি ঠিক করে দিন — তিনি শুধু ওই শ্রেণিগুলোর হাজিরা নিতে পারবেন।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}
      <div className="panel">
        <h2>{editingId === null ? t('নতুন শিক্ষক লগইন') : t('শিক্ষক সম্পাদনা')}</h2>
        {editingId === null && (
          <div style={{ marginBottom: 10 }}>
            {chip(mode === 'existing', () => setMode('existing'), t('বিদ্যমান শিক্ষক'))}
            {chip(mode === 'new', () => setMode('new'), t('নতুন শিক্ষক'))}
          </div>
        )}
        {editingId === null && mode === 'existing' && (
          <div style={{ marginBottom: 10 }}>
            <label>{t('শিক্ষক নির্বাচন করুন')}</label>
            <select
              value={teacherId}
              onChange={(e) => pickExisting(e.target.value ? Number(e.target.value) : '')}
              style={{ maxWidth: '100%' }}
            >
              <option value="">{t('— নির্বাচন করুন —')}</option>
              {hrTeachers.map((hr) => (
                <option key={hr.row} value={hr.row}>
                  {hr.name}
                  {hr.employeeId ? ` (${hr.employeeId})` : ''}
                  {hr.mobile ? ` — ${hr.mobile}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <label>{t('নাম')}</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={editingId === null && mode === 'existing'}
              style={{ maxWidth: '100%' }}
            />
          </div>
          <div style={{ flex: '1 1 160px', minWidth: 0 }}>
            <label>{t('মোবাইল নম্বর')}</label>
            <input
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              disabled={editingId === null && mode === 'existing'}
              style={{ maxWidth: '100%' }}
            />
          </div>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <label>{t('ইমেইল (লগইন আইডি)')}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@example.com"
              style={{ maxWidth: '100%' }}
            />
          </div>
          <div style={{ flex: '1 1 160px', minWidth: 0 }}>
            <label>{t('পদবি')}</label>
            <input
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              disabled={editingId === null && mode === 'existing'}
              style={{ maxWidth: '100%' }}
            />
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          <label>
            {editingId === null ? t('পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)') : t('নতুন পাসওয়ার্ড (খালি রাখলে আগেরটাই থাকবে)')}
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ maxWidth: 260 }}
            autoComplete="new-password"
          />
        </div>
        <div style={{ marginTop: 10 }}>
          <label>{t('শ্রেণি')}</label>
          <div>
            {classNames.map((c) => chip(classes.includes(c), () => toggleClass(c), fmt.classLabel(c, labelBn(c))))}
          </div>
        </div>
        {editingId !== null && (
          <div style={{ marginTop: 10 }}>
            <label>
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                style={{ width: 'auto', marginRight: 6 }}
              />
              {t('সক্রিয় (লগইন করতে পারবে)')}
            </label>
          </div>
        )}
        <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="btn" disabled={busy} onClick={save}>
            {busy ? t('সংরক্ষণ হচ্ছে…') : editingId === null ? t('লগইন চালু করুন') : t('সংরক্ষণ করুন')}
          </button>
          {editingId !== null && (
            <button type="button" className="btn secondary" onClick={resetForm}>
              {t('বাতিল')}
            </button>
          )}
        </div>
      </div>
      <div className="panel">
        <h2>{t('লগইন চালু আছে এমন শিক্ষক')}</h2>
        {!loaded ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : list.length === 0 ? (
          <p className="muted">{t('এখনো কোনো শিক্ষকের লগইন চালু হয়নি।')}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('নাম')}</th>
                <th>{t('ইমেইল')}</th>
                <th>{t('আইডি')}</th>
                <th>{t('পদবি')}</th>
                <th>{t('শ্রেণি')}</th>
                <th>{t('অবস্থা')}</th>
                <th>{t('পাসওয়ার্ড')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((at) => (
                <tr key={at.id}>
                  <td>{at.name}</td>
                  <td>{at.email || '—'}</td>
                  <td>{at.employeeId || '—'}</td>
                  <td>{at.designation || '—'}</td>
                  <td>{at.classes.map((c) => fmt.classLabel(c, labelBn(c))).join(', ') || '—'}</td>
                  <td>{at.active ? t('সক্রিয়') : t('নিষ্ক্রিয়')}</td>
                  <td>{at.hasPassword ? t('সেট আছে') : t('সেট নেই')}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="btn small secondary" onClick={() => startEdit(at)}>
                      {t('সম্পাদনা')}
                    </button>{' '}
                    <button type="button" className="btn small secondary" onClick={() => resetPassword(at)}>
                      {t('পাসওয়ার্ড রিসেট')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
