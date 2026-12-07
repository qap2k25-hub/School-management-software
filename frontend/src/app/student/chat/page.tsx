'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ChatMessage, type Student } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { classBn } from '@/lib/utils';
import { disablePush, enablePush, getPushState, type PushState } from '@/lib/push';

// Class chat — the logged-in student talks with their own class only.
// Refresh is 3-second polling, ONLY while this view is open AND the tab
// is visible (visibilitychange pauses it — Vercel Hobby allows 1M
// function invocations/month, so idle polling must not burn the quota).
const POLL_MS = 3000;

function chatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('bn-BD', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Dhaka',
    });
  } catch {
    return '';
  }
}

export default function StudentChatPage() {
  const router = useRouter();
  const { t } = useLang();
  const [student, setStudent] = useState<Student | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [err, setErr] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState('');
  const [pushState, setPushState] = useState<PushState>('off');
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState('');

  const listRef = useRef<HTMLDivElement | null>(null);
  const maxIdRef = useRef(0);
  const markedRef = useRef(0);
  const nearBottomRef = useRef(true);
  const mountedRef = useRef(true);

  const markRead = useCallback((maxId: number) => {
    if (maxId <= 0 || maxId <= markedRef.current) return;
    markedRef.current = maxId;
    // Best-effort — the unread badge clears even if this one call fails.
    api.chatRead(maxId).catch(() => {});
  }, []);

  const scrollToBottom = useCallback(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  const fetchLatest = useCallback(async () => {
    const r = await api.chatMessages();
    if (!mountedRef.current) return;
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    const wasEmpty = maxIdRef.current === 0;
    setMessages((prev) => {
      const known = new Set(prev.map((m) => m.id));
      const fresh = r.data.messages.filter((m) => !known.has(m.id));
      if (!fresh.length) return prev;
      return [...prev, ...fresh].sort((a, b) => a.id - b.id);
    });
    setHasMore(r.data.hasMore);
    const latest = r.data.messages.length ? r.data.messages[r.data.messages.length - 1].id : 0;
    if (latest > maxIdRef.current) {
      maxIdRef.current = latest;
      markRead(latest);
      // Scroll only if the reader is already near the bottom — never yank
      // them away from older messages they are reading.
      if (wasEmpty || nearBottomRef.current) setTimeout(scrollToBottom, 0);
    }
  }, [markRead, scrollToBottom]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Load the student, then the first messages; a missing session goes to login.
  useEffect(() => {
    let alive = true;
    (async () => {
      const me = await api.studentMe();
      if (!alive) return;
      if (!me.ok) {
        router.replace('/student/login');
        return;
      }
      setStudent(me.data.student);
      await fetchLatest();
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [router, fetchLatest]);

  // 3s polling — only while the tab is visible; pause on hidden, resume
  // (with an immediate fetch) on visible.
  useEffect(() => {
    if (loading) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer) return;
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') fetchLatest();
      }, POLL_MS);
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        fetchLatest();
        start();
      } else {
        stop();
      }
    };
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loading, fetchLatest]);

  // Push-notification state (does this browser have it on?).
  useEffect(() => {
    getPushState().then((s) => {
      if (mountedRef.current) setPushState(s);
    });
  }, []);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
  };

  const loadOlder = async () => {
    if (!messages.length || loadingOlder) return;
    setLoadingOlder(true);
    const r = await api.chatMessages(messages[0].id);
    setLoadingOlder(false);
    if (!mountedRef.current) return;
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

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    setSendErr('');
    const r = await api.chatSend(value);
    setSending(false);
    if (!mountedRef.current) return;
    if (!r.ok) {
      setSendErr(r.error);
      return;
    }
    setText('');
    setMessages((prev) =>
      prev.some((m) => m.id === r.data.message.id) ? prev : [...prev, r.data.message],
    );
    if (r.data.message.id > maxIdRef.current) {
      maxIdRef.current = r.data.message.id;
      markRead(r.data.message.id);
    }
    nearBottomRef.current = true;
    setTimeout(scrollToBottom, 0);
  };

  const togglePush = async () => {
    setPushBusy(true);
    setPushMsg('');
    if (pushState === 'on') {
      const r = await disablePush();
      setPushBusy(false);
      if (r.ok) {
        setPushState('off');
        setPushMsg(t('নোটিফিকেশন বন্ধ হয়েছে।'));
      } else {
        setPushMsg(r.error || '');
      }
    } else {
      const r = await enablePush();
      setPushBusy(false);
      if (r.ok) {
        setPushState('on');
        setPushMsg(t('নোটিফিকেশন চালু হয়েছে — নতুন মেসেজ এলে ফোনের উপরে জানানো হবে।'));
      } else {
        setPushMsg(r.error || '');
        getPushState().then((s) => {
          if (mountedRef.current) setPushState(s);
        });
      }
    }
  };

  if (loading || !student) {
    return (
      <div className="student-wrap">
        <p className="muted">{t('লোড হচ্ছে…')}</p>
      </div>
    );
  }

  return (
    <div className="student-wrap">
      <header className="student-topbar">
        <Link className="student-brand" href="/student">
          <img src="/qap-logo.webp" alt="QAP logo" />
          <span>
            <b>{t('অনুসন্ধানী শিক্ষালয় পাবনা')}</b>
            <small>{t('আদর্শ কোচিং বিভাগ')}</small>
          </span>
        </Link>
        <div className="student-top-actions">
          <span className="muted">{student.name}</span>
          <Link className="btn small secondary" href="/student">
            {t('ড্যাশবোর্ড')}
          </Link>
        </div>
      </header>

      <h1 style={{ fontSize: 20, margin: '0 0 4px' }}>
        {classBn(student.className)} {t('শ্রেণির চ্যাট')}
      </h1>
      <p className="muted">
        {t('শুধু তোমার ক্লাসের সবাই এই চ্যাট দেখতে ও লিখতে পারবে। ভদ্রভাবে কথা বলো — শিক্ষক ও পরিচালক সব মেসেজ দেখতে পারেন।')}
      </p>

      {err && <div className="err">{err}</div>}

      <section className="panel">
        {hasMore && (
          <div style={{ textAlign: 'center', marginBottom: 10 }}>
            <button type="button" className="btn small secondary" disabled={loadingOlder} onClick={loadOlder}>
              {loadingOlder ? t('লোড হচ্ছে…') : t('আরও পুরনো মেসেজ দেখুন')}
            </button>
          </div>
        )}
        <div className="chat-list" ref={listRef} onScroll={onScroll}>
          {messages.length === 0 ? (
            <p className="muted">{t('এখনো কোনো মেসেজ নেই — প্রথম মেসেজটি লিখুন।')}</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`chat-msg${m.mine ? ' mine' : ''}`}>
                {!m.mine && <span className="chat-sender">{m.senderName}</span>}
                <span className="chat-text">{m.text}</span>
                <span className="chat-time">{chatTime(m.createdAt)}</span>
              </div>
            ))
          )}
        </div>
        <form className="chat-input-row" onSubmit={send}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            placeholder={t('মেসেজ লিখুন…')}
            autoComplete="off"
            aria-label={t('মেসেজ লিখুন')}
          />
          <button className="btn" type="submit" disabled={sending || !text.trim()}>
            {sending ? t('পাঠানো হচ্ছে…') : t('পাঠান')}
          </button>
        </form>
        {sendErr && <div className="err">{sendErr}</div>}
        <p className="muted" style={{ fontSize: 12, margin: '8px 0 0' }}>
          {t('নতুন মেসেজ ৩ সেকেন্ড পর পর আসে। চ্যাট খোলা থাকলেই আপডেট হবে।')}
        </p>
      </section>

      {/* Push notifications */}
      <section className="panel">
        <h2>{t('নোটিফিকেশন')}</h2>
        {pushState === 'unsupported' ? (
          <p className="muted">{t('এই ব্রাউজারে নোটিফিকেশন চালু করা যাবে না।')}</p>
        ) : pushState === 'denied' ? (
          <p className="muted">
            {t('নোটিফিকেশনের অনুমতি বন্ধ আছে — ব্রাউজারের সাইট সেটিংস থেকে অনুমতি দিলে আবার চেষ্টা করুন।')}
          </p>
        ) : (
          <>
            <p className="muted">
              {pushState === 'on'
                ? t('নোটিফিকেশন চালু আছে — নতুন মেসেজ এলে চ্যাট বন্ধ থাকলেও ফোনের উপরে জানানো হবে।')
                : t('চালু করলে চ্যাট বন্ধ থাকলেও নতুন মেসেজ এলে ফোনের উপরে নোটিফিকেশন আসবে।')}
            </p>
            <button className="btn" disabled={pushBusy} onClick={togglePush}>
              {pushBusy ? t('অপেক্ষা করুন…') : pushState === 'on' ? t('নোটিফিকেশন বন্ধ করুন') : t('নোটিফিকেশন চালু করুন')}
            </button>
            <p className="muted" style={{ fontSize: 12, margin: '8px 0 0' }}>
              {t('আইফোনে নোটিফিকেশন পেতে ওয়েবসাইটটি হোম স্ক্রিনে যোগ করতে হয়।')}
            </p>
          </>
        )}
        {pushMsg && <div className="msg-ok">{pushMsg}</div>}
      </section>

      <p style={{ textAlign: 'center' }}>
        <Link href="/student">{t('← ড্যাশবোর্ডে ফিরুন')}</Link>
      </p>
    </div>
  );
}
