'use client';

import { useEffect, useState } from 'react';
import { api, type AuthUser } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn } from '@/lib/utils';

// Super Admin only: list Admin accounts, create new ones, enable/disable
// them, and reset their password. Admins see an access-denied message and
// no API call is made for them.
export default function UsersPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLang();
  const fmt = useFmt();
  const [users, setUsers] = useState<AuthUser[] | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [resetPw, setResetPw] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);

  const isSuper = user?.role === 'SUPER_ADMIN';

  const load = async () => {
    const r = await api.listUsers();
    if (r.ok) setUsers(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    if (!authLoading && isSuper) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isSuper]);

  const create = async () => {
    if (!name.trim() || !username.trim() || !password) {
      setErr(t('সব ঘর পূরণ করুন।'));
      return;
    }
    setBusy(true);
    setErr('');
    const r = await api.createUser({ name: name.trim(), username: username.trim(), password });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setName('');
    setUsername('');
    setPassword('');
    setMsg(t('অ্যাডমিন যোগ হয়েছে।'));
    load();
  };

  const toggleActive = async (u: AuthUser) => {
    setErr('');
    const r = await api.updateUser(u.id, { active: !u.active });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  const resetPassword = async (u: AuthUser) => {
    const pw = (resetPw[u.id] || '').trim();
    if (!pw) {
      setErr(t('পাসওয়ার্ড লিখুন।'));
      return;
    }
    setErr('');
    const r = await api.updateUser(u.id, { password: pw });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setResetPw({ ...resetPw, [u.id]: '' });
    setMsg(t('পাসওয়ার্ড বদলানো হয়েছে।'));
    load();
  };

  if (authLoading) return <p>{t('লোড হচ্ছে…')}</p>;

  if (!isSuper) {
    return (
      <div>
        <h1 style={{ fontSize: 19 }}>{t('ব্যবহারকারী')}</h1>
        <div className="err">{t('এই পাতা দেখার অনুমতি নেই।')}</div>
      </div>
    );
  }

  if (!users) return <p>{t('লোড হচ্ছে…')}</p>;

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('ব্যবহারকারী')}</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="panel">
        <h2>{t('নতুন অ্যাডমিন যোগ করুন')}</h2>
        <div className="row">
          <div>
            <label>{t('নাম')}</label>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label>{t('ব্যবহারকারীর নাম')}</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div>
            <label>{t('পাসওয়ার্ড')}</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn" disabled={busy} onClick={create}>
            {t('যোগ করুন')}
          </button>
        </div>
      </div>
      <div className="panel">
        <h2>{t('ব্যবহারকারী')}</h2>
        {users.length === 0 ? (
          <p className="muted">{t('কোনো ব্যবহারকারী পাওয়া যায়নি।')}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('নাম')}</th>
                <th>{t('ব্যবহারকারীর নাম')}</th>
                <th>{t('ভূমিকা')}</th>
                <th>{t('অবস্থা')}</th>
                <th>{t('তৈরির তারিখ')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.username}</td>
                  <td>{t(u.role === 'SUPER_ADMIN' ? 'সুপার অ্যাডমিন' : 'অ্যাডমিন')}</td>
                  <td>
                    <span className="tag">{u.active ? t('সক্রিয়') : t('নিষ্ক্রিয়')}</span>
                  </td>
                  <td>{u.createdAt ? fmt.date(u.createdAt.slice(0, 10)) || u.createdAt.slice(0, 10) : '—'}</td>
                  <td>
                    <div className="users-actions">
                      <button
                        className="btn small secondary"
                        onClick={() => toggleActive(u)}
                        disabled={u.role === 'SUPER_ADMIN' && u.id === user?.id}
                      >
                        {u.active ? t('নিষ্ক্রিয় করুন') : t('সক্রিয় করুন')}
                      </button>
                      <input
                        type="password"
                        className="users-reset-input"
                        placeholder={t('নতুন পাসওয়ার্ড')}
                        value={resetPw[u.id] || ''}
                        onChange={(e) => setResetPw({ ...resetPw, [u.id]: e.target.value })}
                      />
                      <button className="btn small" onClick={() => resetPassword(u)}>
                        {t('পাসওয়ার্ড বদলান')}
                      </button>
                    </div>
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
