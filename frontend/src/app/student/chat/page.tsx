'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ChatMessage, type Student } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { classBn, toBn } from '@/lib/utils';
import { disablePush, enablePush, getPushState, type PushState } from '@/lib/push';
import styles from './chat.module.css';

// Class chat — WhatsApp-style (2026-12-07, user-approved mockup).
// Green header (#075E54) with the class avatar + online count, chat
// background #ECE5DD, white bubbles for classmates (name in a stable
// colour per student), green #DCF8C6 bubbles for my own messages with
// read ticks (✓ sending, ✓✓ gray delivered, ✓✓ blue #53bdeb once at
// least one classmate has read it), date chips (আজ / গতকাল / date),
// typing indicator, and a WhatsApp-like input bar (+ for photos —
// coming soon, mic when empty — voice coming soon).
// Refresh is 3-second polling, ONLY while this view is open AND the tab
// is visible (visibilitychange pauses it — Vercel Hobby allows 1M
// function invocations/month, so idle polling must not burn the quota).
const POLL_MS = 3000;
const NOTE_MS = 3500;

// Bengali first letter of the class name, for the header avatar.
const CLASS_INITIAL: Record<string, string> = {
  Five: 'প',
  Six: 'ষ',
  Seven: 'স',
  Eight: 'অ',
  Nine: 'ন',
  Ten: 'দ',
};
const classInitial = (classKey: string): string =>
  CLASS_INITIAL[classKey] || (classBn(classKey) || classKey).charAt(0);

// One stable name colour per student (hashed by sender id — the same
// student always gets the same colour, like WhatsApp group chats).
const SENDER_COLORS = ['#0277bd', '#008069', '#e65100', '#c2185b', '#6a1b9a', '#00838f', '#558b2f', '#d81b60'];
const senderColor = (senderId: number): string =>
  SENDER_COLORS[Math.abs(senderId) % SENDER_COLORS.length];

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

// Dhaka calendar day key (YYYY-MM-DD) for grouping messages by day.
function dayKey(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  } catch {
    return '';
  }
}

function dayLabel(iso: string, todayKey: string, yesterdayKey: string): string {
  const k = dayKey(iso);
  if (k === todayKey) return 'আজ';
  if (k === yesterdayKey) return 'গতকাল';
  try {
    return new Date(iso).toLocaleDateString('bn-BD', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Dhaka',
    });
  } catch {
    return '';
  }
}

// Merge a poll response into the list: update readBy on messages we
// already have (so blue ticks appear without a new message arriving),
// then append genuinely new messages, oldest first.
function mergeMessages(prev: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(incoming.map((m) => [m.id, m]));
  let changed = false;
  const next = prev.map((m) => {
    const inc = byId.get(m.id);
    if (inc && inc.readBy !== undefined && inc.readBy !== m.readBy) {
      changed = true;
      return { ...m, readBy: inc.readBy };
    }
    return m;
  });
  const known = new Set(prev.map((m) => m.id));
  const fresh = incoming.filter((m) => !known.has(m.id));
  if (fresh.length) {
    changed = true;
    next.push(...fresh);
    next.sort((a, b) => a.id - b.id);
  }
  return changed ? next : prev;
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
  const [memberCount, setMemberCount] = useState(0);
  const [onlineCount, setOnlineCount] = useState(0);
  const [typingNames, setTypingNames] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [note, setNote] = useState('');

  const listRef = useRef<HTMLDivElement | null>(null);
  const notifyRef = useRef<HTMLElement | null>(null);
  const maxIdRef = useRef(0);
  const markedRef = useRef(0);
  const nearBottomRef = useRef(true);
  const mountedRef = useRef(true);
  const typingRef = useRef(false);
  const lastTypingAtRef = useRef(0);
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Tell the server I stopped typing (on send, on hide, on unmount).
  const stopTyping = useCallback(() => {
    if (typingRef.current) {
      typingRef.current = false;
      api.chatTyping(false).catch(() => {});
    }
  }, []);

  const showNote = useCallback((msg: string) => {
    setNote(msg);
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    noteTimerRef.current = setTimeout(() => setNote(''), NOTE_MS);
  }, []);

  const applyMeta = useCallback((d: { memberCount?: number; onlineCount?: number; typingNames?: string[] }) => {
    if (d.memberCount !== undefined) setMemberCount(d.memberCount);
    if (d.onlineCount !== undefined) setOnlineCount(d.onlineCount);
    if (d.typingNames) setTypingNames(d.typingNames);
  }, []);

  const fetchLatest = useCallback(async () => {
    const r = await api.chatMessages();
    if (!mountedRef.current) return;
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    const wasEmpty = maxIdRef.current === 0;
    setMessages((prev) => mergeMessages(prev, r.data.messages));
    setHasMore(r.data.hasMore);
    applyMeta(r.data);
    const latest = r.data.messages.length ? r.data.messages[r.data.messages.length - 1].id : 0;
    if (latest > maxIdRef.current) {
      maxIdRef.current = latest;
      markRead(latest);
      // Scroll only if the reader is already near the bottom — never yank
      // them away from older messages they are reading.
      if (wasEmpty || nearBottomRef.current) setTimeout(scrollToBottom, 0);
    }
  }, [markRead, scrollToBottom, applyMeta]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    };
  }, []);

  // Stop the typing flag when leaving the page.
  useEffect(() => stopTyping, [stopTyping]);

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
  // (with an immediate fetch) on visible. Hiding also clears my typing flag.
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
        stopTyping();
      }
    };
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loading, fetchLatest, stopTyping]);

  // Push-notification state (does this browser have it on?).
  useEffect(() => {
    getPushState().then((s) => {
      if (mountedRef.current) setPushState(s);
    });
  }, []);

  // Keep the view pinned to the bottom while classmates type, if the
  // reader is already near the bottom.
  useEffect(() => {
    if (typingNames.length > 0 && nearBottomRef.current) {
      const id = setTimeout(scrollToBottom, 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [typingNames, scrollToBottom]);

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
    setMessages((prev) => mergeMessages(prev, r.data.messages));
    setHasMore(r.data.hasMore);
    applyMeta(r.data);
  };

  // Typing indicator: send "typing" at most once per 2s while typing,
  // and "not typing" the moment the box is emptied.
  const onTextChange = (value: string) => {
    setText(value);
    const now = Date.now();
    if (value.trim()) {
      if (!typingRef.current || now - lastTypingAtRef.current > 2000) {
        typingRef.current = true;
        lastTypingAtRef.current = now;
        api.chatTyping(true).catch(() => {});
      }
    } else if (typingRef.current) {
      typingRef.current = false;
      api.chatTyping(false).catch(() => {});
    }
  };

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value || sending || !student) return;
    stopTyping();
    setSending(true);
    setSendErr('');
    // Optimistic message — shows immediately with a single gray tick
    // until the server confirms it (then ✓✓, then blue once read).
    const tempId = -Date.now();
    const temp: ChatMessage = {
      id: tempId,
      classKey: student.className,
      senderId: student.row,
      senderName: student.name,
      senderUniqueId: student.uniqueId,
      mine: true,
      text: value,
      createdAt: new Date().toISOString(),
      readBy: 0,
      status: 'sending',
    };
    setMessages((prev) => [...prev, temp]);
    setText('');
    nearBottomRef.current = true;
    setTimeout(scrollToBottom, 0);
    const r = await api.chatSend(value);
    setSending(false);
    if (!mountedRef.current) return;
    if (!r.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setSendErr(r.error);
      return;
    }
    setMessages((prev) => {
      const withoutTemp = prev.filter((m) => m.id !== tempId);
      if (withoutTemp.some((m) => m.id === r.data.message.id)) return withoutTemp;
      return [...withoutTemp, r.data.message].sort((a, b) => a.id - b.id);
    });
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
      <div style={{ maxWidth: 760, margin: '0 auto', padding: 24, textAlign: 'center', color: '#667781' }}>
        {t('লোড হচ্ছে…')}
      </div>
    );
  }

  const now = new Date();
  const todayKey = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  const yesterdayKey = new Date(now.getTime() - 24 * 60 * 60 * 1000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Dhaka',
  });
  const typingText =
    typingNames.length === 1
      ? `${typingNames[0]} ${t('টাইপ করছে')}`
      : typingNames.length === 2
        ? `${typingNames[0]} ${t('ও')} ${typingNames[1]} ${t('টাইপ করছে')}`
        : `${toBn(typingNames.length)} ${t('জন টাইপ করছে')}`;

  // Group the bubbles by day, with a date chip at each day boundary.
  const listRows: React.ReactNode[] = [];
  let lastDay = '';
  messages.forEach((m) => {
    const k = dayKey(m.createdAt);
    if (k && k !== lastDay) {
      lastDay = k;
      listRows.push(
        <div key={`d-${k}`} className={styles.dateChip}>
          {dayLabel(m.createdAt, todayKey, yesterdayKey)}
        </div>,
      );
    }
    const read = (m.readBy ?? 0) >= 1;
    listRows.push(
      <div key={m.id} className={`${styles.msg}${m.mine ? ` ${styles.mine}` : ''}`}>
        <div className={styles.bubble}>
          {!m.mine && (
            <div className={styles.sender} style={{ color: senderColor(m.senderId) }}>
              {m.senderName}
            </div>
          )}
          <div className={styles.text}>{m.text}</div>
          <div className={styles.meta}>
            <span>{chatTime(m.createdAt)}</span>
            {m.mine && (
              <span
                className={`${styles.ticks} ${m.status === 'sending' || !read ? styles.ticksSent : styles.ticksRead}`}
                title={m.status === 'sending' ? t('পাঠানো হচ্ছে…') : read ? t('পড়া হয়েছে') : t('পাঠানো হয়েছে')}
              >
                {m.status === 'sending' ? '✓' : '✓✓'}
              </span>
            )}
          </div>
        </div>
      </div>,
    );
  });

  return (
    <div className={styles.page}>
      <div className={styles.chatCard}>
        <header className={styles.header}>
          <Link className={styles.backBtn} href="/student" aria-label={t('ড্যাশবোর্ডে ফিরুন')}>
            ←
          </Link>
          <div className={styles.avatar} aria-hidden="true">
            {classInitial(student.className)}
          </div>
          <div className={styles.headerInfo}>
            <div className={styles.className}>
              {classBn(student.className)} {t('শ্রেণি')}
            </div>
            <div className={styles.sub}>
              {memberCount > 0
                ? `${toBn(memberCount)} ${t('জন সদস্য')} • ${t('অনলাইনে')} ${toBn(onlineCount)} ${t('জন')}`
                : t('লোড হচ্ছে…')}
            </div>
          </div>
          <div className={styles.menuWrap}>
            <button
              type="button"
              className={styles.menuBtn}
              aria-label={t('মেনু')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              ⋮
            </button>
            {menuOpen && (
              <>
                <button
                  type="button"
                  className={styles.menuBackdrop}
                  aria-label={t('বন্ধ করুন')}
                  onClick={() => setMenuOpen(false)}
                />
                <div className={styles.menu}>
                  <Link className={styles.menuItem} href="/student" onClick={() => setMenuOpen(false)}>
                    {t('ড্যাশবোর্ডে ফিরুন')}
                  </Link>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      setMenuOpen(false);
                      notifyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  >
                    {t('নোটিফিকেশন সেটিংস')}
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        <div className={styles.list} ref={listRef} onScroll={onScroll}>
          <div className={styles.sysNote}>
            {t('শুধু তোমার ক্লাসের সবাই এই চ্যাট দেখতে ও লিখতে পারবে। ভদ্রভাবে কথা বলো — শিক্ষক ও পরিচালক সব মেসেজ দেখতে পারেন।')}
          </div>
          {hasMore && (
            <button type="button" className={styles.loadOlder} disabled={loadingOlder} onClick={loadOlder}>
              {loadingOlder ? t('লোড হচ্ছে…') : t('আরও পুরনো মেসেজ দেখুন')}
            </button>
          )}
          {messages.length === 0 ? (
            <p className={styles.empty}>{t('এখনো কোনো মেসেজ নেই — প্রথম মেসেজটি লিখুন।')}</p>
          ) : (
            listRows
          )}
          {typingNames.length > 0 && (
            <div className={styles.typing}>
              {typingText}{' '}
              <span className={styles.typingDots}>
                <span>•</span>
                <span>•</span>
                <span>•</span>
              </span>
            </div>
          )}
        </div>

        {err && <div className={styles.err}>{err}</div>}
        {sendErr && <div className={styles.err}>{sendErr}</div>}
        {note && <div className={styles.note}>{note}</div>}

        <form className={styles.inputBar} onSubmit={send}>
          <button
            type="button"
            className={styles.plusBtn}
            aria-label={t('ছবি পাঠান')}
            onClick={() => showNote(t('ছবি পাঠানো শীঘ্রই আসছে।'))}
          >
            ＋
          </button>
          <input
            className={styles.input}
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            maxLength={1000}
            placeholder={t('মেসেজ লিখুন…')}
            autoComplete="off"
            aria-label={t('মেসেজ লিখুন')}
          />
          {text.trim() ? (
            <button type="submit" className={styles.roundBtn} disabled={sending} aria-label={t('পাঠান')}>
              ➤
            </button>
          ) : (
            <button
              type="button"
              className={styles.roundBtn}
              aria-label={t('ভয়েস মেসেজ')}
              onClick={() => showNote(t('ভয়েস মেসেজ শীঘ্রই আসছে।'))}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15zm6-3.5a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.94V22h2v-2.06a8 8 0 0 0 7-7.94h-2z" />
              </svg>
            </button>
          )}
        </form>
      </div>

      {/* Push notifications — unchanged behaviour, WhatsApp-green styling */}
      <section className={styles.panel} ref={notifyRef}>
        <h2>{t('নোটিফিকেশন')}</h2>
        {pushState === 'unsupported' ? (
          <p className={styles.mutedText}>{t('এই ব্রাউজারে নোটিফিকেশন চালু করা যাবে না।')}</p>
        ) : pushState === 'denied' ? (
          <p className={styles.mutedText}>
            {t('নোটিফিকেশনের অনুমতি বন্ধ আছে — ব্রাউজারের সাইট সেটিংস থেকে অনুমতি দিলে আবার চেষ্টা করুন।')}
          </p>
        ) : (
          <>
            <p className={styles.mutedText}>
              {pushState === 'on'
                ? t('নোটিফিকেশন চালু আছে — নতুন মেসেজ এলে চ্যাট বন্ধ থাকলেও ফোনের উপরে জানানো হবে।')
                : t('চালু করলে চ্যাট বন্ধ থাকলেও নতুন মেসেজ এলে ফোনের উপরে নোটিফিকেশন আসবে।')}
            </p>
            <button className={styles.btn} disabled={pushBusy} onClick={togglePush}>
              {pushBusy ? t('অপেক্ষা করুন…') : pushState === 'on' ? t('নোটিফিকেশন বন্ধ করুন') : t('নোটিফিকেশন চালু করুন')}
            </button>
            <p className={styles.mutedText} style={{ fontSize: 12, margin: '8px 0 0' }}>
              {t('আইফোনে নোটিফিকেশন পেতে ওয়েবসাইটটি হোম স্ক্রিনে যোগ করতে হয়।')}
            </p>
          </>
        )}
        {pushMsg && <div className={styles.okMsg}>{pushMsg}</div>}
      </section>

      <p className={styles.backLink}>
        <Link href="/student">{t('← ড্যাশবোর্ডে ফিরুন')}</Link>
      </p>
    </div>
  );
}
