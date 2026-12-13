'use client';

import { useEffect, useState } from 'react';
import { api, type ChatClassSummary, type ChatMessage } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { classBn, toBn } from '@/lib/utils';

// Admin moderation for the student class chats (/chats): every class's
// room with its message count and latest message, and the full message
// list with delete. Students are minors — the admin can delete any
// message; the deleter is written to the server log by the backend.
export default function ChatsAdminPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const [classes, setClasses] = useState<ChatClassSummary[]>([]);
  const [selected, setSelected] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const loadClasses = async () => {
    const r = await api.adminChatClasses();
    if (r.ok) setClasses(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    loadClasses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openClass = async (classKey: string) => {
    setSelected(classKey);
    setErr('');
    setMsg('');
    const r = await api.adminChatMessages(classKey);
    if (r.ok) {
      setMessages(r.data.messages);
      setHasMore(r.data.hasMore);
    } else {
      setErr(r.error);
    }
  };

  const loadOlder = async () => {
    if (!selected || !messages.length || loadingOlder) return;
    setLoadingOlder(true);
    const r = await api.adminChatMessages(selected, messages[0].id);
    setLoadingOlder(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMessages((prev) => {
      const known = new Set(prev.map((m) => m.id));
      const older = r.data.messages.filter((m) => !known.has(m.id));
      return [...older, ...prev].sort((a, b) => a.id - b.id);
    });
    setHasMore(r.data.hasMore);
  };

  const del = async (m: ChatMessage) => {
    if (!confirm(t('এই মেসেজটি মুছে ফেলবেন?') + '\n' + m.senderName + ': ' + m.text.slice(0, 100))) return;
    setBusy(true);
    setErr('');
    setMsg('');
    const r = await api.adminDeleteChatMessage(m.id);
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMessages((prev) => prev.filter((x) => x.id !== m.id));
    setMsg(t('মেসেজটি মুছে ফেলা হয়েছে।'));
    loadClasses();
  };

  const timeStr = (iso: string) => (iso ? iso.slice(0, 10) + ' ' + iso.slice(11, 16) : '');

  return (
    <div>
      <h1 style={{ fontSize: 20, margin: '0 0 4px' }}>{t('ছাত্র চ্যাট')}</h1>
      <p className="muted">
        {t('প্রতিটি শ্রেণির গ্রুপ চ্যাট — শুধু ওই শ্রেণির ছাত্ররাই লিখতে পারে। আপত্তিকর মেসেজ মুছে ফেলুন।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}

      {classes.length === 0 ? (
        <p className="muted">{t('কোনো শ্রেণি পাওয়া যায়নি।')}</p>
      ) : (
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>{t('শ্রেণি')}</th>
                <th>{t('মেসেজ')}</th>
                <th>{t('সর্বশেষ মেসেজ')}</th>
                <th>{t('সময়')}</th>
                <th>{t('কাজ')}</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.classKey} style={selected === c.classKey ? { background: '#eef4ff' } : undefined}>
                  <td>
                    <b>{fmt.classLabel(c.classKey, c.labelBn)}</b>
                  </td>
                  <td>{fmt.num(c.messageCount)}</td>
                  <td>
                    {c.latestText ? (
                      <>
                        {c.latestSenderName}: {c.latestText.length > 60 ? c.latestText.slice(0, 60) + '…' : c.latestText}
                      </>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>{timeStr(c.latestCreatedAt)}</td>
                  <td>
                    <button type="button" className="btn small" onClick={() => openClass(c.classKey)}>
                      {t('দেখুন')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="panel">
          <h2>
            {fmt.classLabel(selected, classes.find((c) => c.classKey === selected)?.labelBn)} {t('শ্রেণির চ্যাট')}
          </h2>
          {hasMore && (
            <div style={{ textAlign: 'center', marginBottom: 10 }}>
              <button type="button" className="btn small secondary" disabled={loadingOlder} onClick={loadOlder}>
                {loadingOlder ? t('লোড হচ্ছে…') : t('আরও পুরনো মেসেজ দেখুন')}
              </button>
            </div>
          )}
          {messages.length === 0 ? (
            <p className="muted">{t('এই শ্রেণিতে এখনো কোনো মেসেজ নেই।')}</p>
          ) : (
            <div className="chat-list" style={{ maxHeight: '55vh' }}>
              {messages.map((m) => (
                <div key={m.id} className="chat-msg">
                  <span className="chat-sender">
                    {m.senderName} ({m.senderUniqueId})
                  </span>
                  <span className="chat-text">{m.text}</span>
                  {/* Voice notes: native player — works for short notes
                      (data URL) and long notes (streaming URL, the admin
                      session cookie is sent same-origin). */}
                  {m.kind === 'AUDIO' && m.mediaUrl ? (
                    <audio
                      controls
                      preload="metadata"
                      src={m.mediaUrl}
                      style={{ display: 'block', maxWidth: '100%', marginTop: 6 }}
                    />
                  ) : null}
                  <span className="chat-time">{timeStr(m.createdAt)}</span>
                  <span style={{ display: 'block', marginTop: 6 }}>
                    <button type="button" className="btn small secondary" disabled={busy} onClick={() => del(m)}>
                      {t('মুছুন')}
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
