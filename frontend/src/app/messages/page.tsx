'use client';

import { useEffect, useState } from 'react';
import { api, type MessageAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn, toBn } from '@/lib/utils';

export default function MessagesPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const [list, setList] = useState<MessageAdmin[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.listMessages();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const unread = list.filter((m) => !m.read).length;

  const mark = async (m: MessageAdmin, patch: { read?: boolean; replied?: boolean }) => {
    const r = await api.updateMessage(m.id, patch);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(patch.replied ? t('উত্তর দেওয়া হয়েছে বলে চিহ্নিত হয়েছে।') : t('পড়া হয়েছে বলে চিহ্নিত হয়েছে।'));
    load();
  };

  const del = async (m: MessageAdmin) => {
    if (!confirm(t('এই মেসেজটি মুছবেন?'))) return;
    const r = await api.deleteMessage(m.id);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('মেসেজ মুছা হয়েছে।'));
    if (openId === m.id) setOpenId(null);
    load();
  };

  const toggle = (m: MessageAdmin) => {
    setOpenId(openId === m.id ? null : m.id);
    setErr('');
    setMsg('');
  };

  const when = (m: MessageAdmin) => {
    const date = fmt.date(m.createdAt) || '';
    const time = m.createdAt ? fmt.num(m.createdAt.slice(11, 16)) : '';
    return time ? `${date} ${time}` : date;
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('মেসেজ ইনবক্স')}</h1>
      <p className="muted">
        {t('মোট {total}টি মেসেজ | {unread}টি নতুন', { total: fmt.num(list.length), unread: fmt.num(unread) })}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো মেসেজ আসেনি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((m) => {
            const open = openId === m.id;
            const preview = m.message.length > 80 ? m.message.slice(0, 80) + '…' : m.message;
            return (
              <article
                className="notice-card"
                key={m.id}
                style={!m.read ? { background: '#eef4ff' } : undefined}
              >
                <div
                  className="notice-head"
                  onClick={() => toggle(m)}
                  style={{ cursor: 'pointer' }}
                >
                  <b>{m.name}</b>
                  <span className="muted">{when(m)}</span>
                </div>
                <div className="muted" style={{ fontSize: 14 }}>{m.phone}</div>
                <p>{open ? m.message : preview}</p>
                <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {!m.read && <span className="badge" style={{ background: '#16a34a', color: '#fff' }}>{t('নতুন')}</span>}
                  {m.replied && <span className="badge">{t('উত্তর দেওয়া হয়েছে')}</span>}
                  <span style={{ flex: 1 }} />
                  {open && (
                    <>
                      {!m.read && (
                        <button type="button" className="btn small" onClick={() => mark(m, { read: true })}>
                          {t('পড়া হয়েছে')}
                        </button>
                      )}
                      {!m.replied && (
                        <button type="button" className="btn small" onClick={() => mark(m, { replied: true })}>
                          {t('উত্তর দেওয়া হয়েছে')}
                        </button>
                      )}
                    </>
                  )}
                  <button type="button" className="btn small" onClick={() => toggle(m)}>
                    {open ? t('বন্ধ করুন') : t('খুলুন')}
                  </button>
                  <button type="button" className="btn small danger" onClick={() => del(m)}>{t('মুছুন')}</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
