'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ChatMessage, type Student } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { classBn, toBn } from '@/lib/utils';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';
import { resolveLogoSrc } from '@/lib/institutionLogo';
import styles from './chat.module.css';

// Class chat — WhatsApp-style (2026-12-07, user-approved mockup).
// Fixed full-screen layout: the header, the message list and the input
// bar always fill exactly one screen — the page itself never scrolls,
// the list scrolls internally, and when the on-screen keyboard opens
// the input bar rises above it (visualViewport resize keeps the latest
// message visible). Nothing sits below the chat: the notification
// controls live on the student dashboard instead.
// Green header (#075E54) with the class avatar + online count, chat
// background #ECE5DD with a faint centred QAP logo watermark (original
// colours, mockup #5), white bubbles for classmates (name in a stable
// colour per student), green #DCF8C6 bubbles for my own messages with
// read ticks (✓ sending, ✓✓ gray delivered, ✓✓ blue #53bdeb once at
// least one classmate has read it), date chips (আজ / গতকাল / date),
// typing indicator, and a WhatsApp-like input bar (+ opens the photo
// picker — camera/gallery, client-compressed; mic records a voice note
// up to 30 min — hold to record, quick tap locks it, long notes upload
// in chunks). Photo bubbles show the image (tap for full size) with an
// optional caption; voice bubbles have a custom player (play/pause,
// waveform, progress bar, current/total time).
// Refresh is 3-second polling, ONLY while this view is open AND the tab
// is visible (visibilitychange pauses it — Vercel Hobby allows 1M
// function invocations/month, so idle polling must not burn the quota).
// Jump to first unread (2026-12-09): opening the chat used to show the
// very top (oldest) message, so the reader had to scroll all the way
// down. Now it opens at the first message the reader has not seen yet
// (seen messages above, unseen in front — WhatsApp-style), with a thin
// "নতুন মেসেজ" divider at that point; when everything is already read
// it opens at the bottom (latest message). The read position comes from
// the existing ChatRead row: the unread count (GET /api/student/chat/unread,
// already used by the dashboard bell) locates the first unread message
// in the loaded window, loading older batches (max 3) only if the
// boundary is above it. Read position is advanced only for messages
// actually visible in the viewport — never for messages below the fold
// the reader has not scrolled to — so the next visit jumps correctly.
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
// sync the reply quote the same way, then append genuinely new
// messages, oldest first.
function mergeMessages(prev: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(incoming.map((m) => [m.id, m]));
  let changed = false;
  const next = prev.map((m) => {
    const inc = byId.get(m.id);
    if (!inc) return m;
    let out = m;
    if (inc.readBy !== undefined && inc.readBy !== m.readBy) {
      out = { ...out, readBy: inc.readBy };
      changed = true;
    }
    // The quote can only change if the quoted message was deleted
    // (server then sends null) — sync it so a stale quote disappears.
    if (JSON.stringify(inc.replyTo ?? null) !== JSON.stringify(m.replyTo ?? null)) {
      out = { ...out, replyTo: inc.replyTo ?? null };
      changed = true;
    }
    return out;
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

// ---- Chat media (mockup #5) ----

// Voice duration as "০:১২" (Bengali digits, m:ss).
function formatVoiceTime(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return toBn(`${m}:${r < 10 ? '0' : ''}${r}`);
}

// Swipe-to-reply (2026-12-09): the one-line preview of a message used
// in the quote block and the reply bar — same wording as the server's
// quote summary (text truncated, "📷 ছবি" for a photo, "🎙️ ভয়েস
// মেসেজ" for voice), so an optimistic reply shows the same quote the
// server will confirm.
function replyPreview(m: ChatMessage): string {
  if (m.kind === 'IMAGE') {
    const cap = (m.caption || '').trim();
    return cap ? `📷 ${cap.length > 100 ? cap.slice(0, 100) + '…' : cap}` : '📷 ছবি';
  }
  if (m.kind === 'AUDIO') return '🎙️ ভয়েস মেসেজ';
  const t = m.text || '';
  return t.length > 120 ? t.slice(0, 120) + '…' : t;
}

// The quote summary for a message being replied to, built client-side
// for optimistic bubbles (the server sends the same shape).
function replySummary(m: ChatMessage): NonNullable<ChatMessage['replyTo']> {
  return {
    id: m.id,
    senderId: m.senderId,
    senderName: m.senderName,
    kind: m.kind,
    preview: replyPreview(m),
  };
}

// Fixed waveform bar heights (decorative — the progress bar below the
// waveform is what tracks playback).
const WAVE_BARS = [8, 16, 11, 20, 13, 22, 9, 17, 12, 19, 7, 14, 18, 10, 21, 15, 8, 13, 20, 11];

// Voice-note player bubble: play/pause, waveform bars (played part in
// solid green), a progress bar that fills while playing, and
// current/total time. The <audio> element itself is hidden.
function VoicePlayer({ src, duration, mine }: { src: string; duration: number; mine: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const total = duration > 0 ? duration : 0;
  const progress = total > 0 ? Math.min(100, (current / total) * 100) : 0;
  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) a.pause();
    else void a.play().catch(() => {});
  };
  return (
    <div className={styles.voice}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onTimeUpdate={() => {
          const a = audioRef.current;
          if (a) setCurrent(a.currentTime);
        }}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className={styles.voiceRow}>
        <button
          type="button"
          className={mine ? styles.voicePlay : styles.voicePlayOther}
          onClick={toggle}
          aria-label={playing ? 'থামান' : 'শুনুন'}
        >
          {playing ? (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
            </svg>
          ) : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M6 3l16 9-16 9z" />
            </svg>
          )}
        </button>
        <span className={styles.wave} aria-hidden="true">
          {WAVE_BARS.map((h, i) => {
            const played = (i / WAVE_BARS.length) * 100 <= progress;
            return (
              <i
                key={i}
                style={{
                  height: `${h}px`,
                  background: mine
                    ? played
                      ? '#075e54'
                      : 'rgba(7, 94, 84, 0.3)'
                    : played
                      ? '#00a884'
                      : 'rgba(0, 168, 132, 0.3)',
                }}
              />
            );
          })}
        </span>
      </div>
      <div className={styles.voiceProgress} aria-hidden="true">
        <i style={{ width: `${progress}%` }} />
      </div>
      <div className={styles.voiceTime}>
        {formatVoiceTime(current)}
        {total > 0 ? ` / ${formatVoiceTime(total)}` : ''}
      </div>
    </div>
  );
}

// Pick the best MediaRecorder mime type: iOS Safari records audio/mp4,
// Android Chrome records audio/webm. Falls back to the browser default.
function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  for (const t of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']) {
    try {
      if (MediaRecorder.isTypeSupported(t)) return t;
    } catch {
      /* try the next one */
    }
  }
  return undefined;
}

const MAX_PHOTO_PX = 1024;
// Voice notes: one long bubble up to 30 min (user chose this over
// 2-minute splits, 2026-12-07). <=120s sends directly as a data URL;
// longer recordings upload in ~1MB chunks and finalize into one message.
const MAX_VOICE_SECONDS = 1800; // 30 min
const DIRECT_VOICE_SECONDS = 120;
const VOICE_BITRATE = 32000; // 32kbps — fine for voice, halves storage
const VOICE_CHUNK_BYTES = 1024 * 1024; // 1MB binary per upload chunk

// Compress a picked photo client-side (max 1024px on the long side,
// JPEG 0.8) so the upload stays well under the ~1MB server cap.
async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ছবিটি খোলা যায়নি।'));
      el.src = url;
    });
    const scale = Math.min(1, MAX_PHOTO_PX / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('ছবি প্রসেস করা যায়নি।');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Base64-encode one upload chunk (a ~1MB Blob slice) — the raw base64
// without the "data:..." prefix, so the server can decode and append it.
async function blobToBase64(blob: Blob): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : '';
}

export default function StudentChatPage() {
  const info = usePublicInfo();
  const identity = useInstitutionIdentity();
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
  // Whether the on-screen keyboard is open (the message input is
  // focused). While typing, the input bar drops its home-indicator
  // safe-area padding so it sits directly above the keyboard with no
  // empty strip — the marked gap the user reported (2026-12-07).
  const [kbOpen, setKbOpen] = useState(false);
  const [memberCount, setMemberCount] = useState(0);
  const [onlineCount, setOnlineCount] = useState(0);
  const [typingNames, setTypingNames] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [note, setNote] = useState('');
  // Chat media (mockup #5): picked-photo preview (data URL + caption)
  // and the full-size image overlay; recording state for voice notes.
  const [photoPreview, setPhotoPreview] = useState<{ dataUrl: string; caption: string } | null>(null);
  const [fullImage, setFullImage] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  // Long-voice upload progress ({done, total} chunks) — shown as a bar
  // above the input bar while a >120s note uploads.
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  // Swipe-to-reply (2026-12-09): the message the next send replies to
  // (null = plain message). Shown as a quote bar above the input until
  // sent or cancelled.
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  // Swipe tracking (touch/pen only — a mouse drag selects text, never
  // replies). The row's transform is set directly on the DOM node during
  // the drag (no React re-render per move, so cheap phones stay smooth);
  // vertical scrolling is never prevented — the browser owns it.
  const swipeRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    el: HTMLDivElement | null;
  } | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const maxIdRef = useRef(0);
  const markedRef = useRef(0);
  // Mirror of the message list for callbacks that cannot close over
  // current state (long-voice finalize reads the quoted message by id).
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  // Jump to first unread (2026-12-09): one element ref per message id
  // (for the jump target + the visible-read scan), the first-unread id
  // for the divider, and the one-time jump target (-1 = bottom).
  const msgElRef = useRef(new Map<number, HTMLDivElement>());
  const jumpDoneRef = useRef(false);
  const markVisibleRafRef = useRef(0);
  const [firstUnreadId, setFirstUnreadId] = useState<number | null>(null);
  const [jumpTargetId, setJumpTargetId] = useState<number | null>(null);
  const nearBottomRef = useRef(true);
  const mountedRef = useRef(true);
  const typingRef = useRef(false);
  const lastTypingAtRef = useRef(0);
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recRef = useRef<{
    recorder: MediaRecorder;
    stream: MediaStream;
    chunks: Blob[];
    timer: ReturnType<typeof setInterval> | null;
    secs: number;
  } | null>(null);
  // Hold-to-record press state: pointerdown starts recording; pointerup
  // decides — quick tap (<0.6s) locks the recording, a real hold
  // auto-sends. Tracked in a ref (not state) because the release is
  // handled on window — the mic button unmounts once the recording bar
  // appears. suppressMicClick ignores the click that follows a
  // pointerdown start (keyboard activation still works via click).
  const micPressRef = useRef<{ downAt: number; released: boolean; heldMs: number | null } | null>(null);
  const suppressMicClickRef = useRef(false);

  const markRead = useCallback((maxId: number) => {
    if (maxId <= 0 || maxId <= markedRef.current) return;
    markedRef.current = maxId;
    // Best-effort — the unread badge clears even if this one call fails.
    api.chatRead(maxId).catch(() => {});
  }, []);

  // Mark read only what the reader can actually see: the last message
  // with any part inside the visible list area. Messages below the fold
  // stay unread, so the next visit jumps to them instead of the bottom.
  // Cheap on a low-end phone — one rAF-throttled scan, breaking as soon
  // as messages pass below the viewport.
  const markVisibleRead = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const listRect = el.getBoundingClientRect();
    let lastSeen = 0;
    const ids = [...msgElRef.current.keys()].filter((id) => id > 0).sort((a, b) => a - b);
    for (const id of ids) {
      const node = msgElRef.current.get(id);
      if (!node) continue;
      const r = node.getBoundingClientRect();
      if (r.top >= listRect.bottom) break;
      if (r.bottom > listRect.top) lastSeen = id;
    }
    if (lastSeen > 0) markRead(lastSeen);
  }, [markRead]);

  const scheduleMarkVisible = useCallback(() => {
    if (markVisibleRafRef.current) return;
    markVisibleRafRef.current = requestAnimationFrame(() => {
      markVisibleRafRef.current = 0;
      markVisibleRead();
    });
  }, [markVisibleRead]);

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
    // First load: fetch the unread count alongside the messages — the
    // count locates the first unread message (see the jump below).
    const firstLoad = !jumpDoneRef.current;
    if (firstLoad) jumpDoneRef.current = true;
    const [r, unreadR] = firstLoad
      ? await Promise.all([api.chatMessages(), api.chatUnread()])
      : [await api.chatMessages(), null];
    if (!mountedRef.current) return;
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    let incoming = r.data.messages;
    let hasMoreBatch = r.data.hasMore;
    if (firstLoad) {
      // Decide the jump exactly once per mount, BEFORE anything marks
      // messages read — the read position captured here is the one the
      // reader left behind on their previous visit.
      const unread = unreadR && unreadR.ok ? unreadR.data.unread : 0;
      if (unread > 0) {
        // The unread messages are the last `unread` non-mine messages in
        // the room. If the loaded window holds fewer, the boundary is
        // above it — pull older batches (max 3) until it is in view.
        const nonMineCount = (list: ChatMessage[]) => list.filter((m) => !m.mine).length;
        let guard = 0;
        while (unread > nonMineCount(incoming) && hasMoreBatch && incoming.length > 0 && guard < 3) {
          guard += 1;
          const older = await api.chatMessages(incoming[0].id);
          if (!mountedRef.current) return;
          if (!older.ok) break;
          incoming = mergeMessages(incoming, older.data.messages);
          hasMoreBatch = older.data.hasMore;
        }
        const nonMine = incoming.filter((m) => !m.mine);
        const target = nonMine.length >= unread ? nonMine[nonMine.length - unread] : nonMine[0];
        if (target) {
          setFirstUnreadId(target.id);
          setJumpTargetId(target.id);
        } else {
          setJumpTargetId(-1);
        }
      } else {
        // Nothing unread — open at the bottom (latest message).
        setJumpTargetId(-1);
      }
    }
    setMessages((prev) => mergeMessages(prev, incoming));
    setHasMore(hasMoreBatch);
    applyMeta(r.data);
    const latest = incoming.length ? incoming[incoming.length - 1].id : 0;
    if (latest > maxIdRef.current) {
      maxIdRef.current = latest;
      if (!firstLoad) {
        // Scroll only if the reader is already near the bottom — never
        // yank them away from older messages they are reading. Read
        // position follows what is actually visible, not the latest id.
        if (nearBottomRef.current) setTimeout(scrollToBottom, 0);
        setTimeout(() => scheduleMarkVisible(), 0);
      }
      // First load: the jump effect scrolls, then marks what is visible.
    }
  }, [scrollToBottom, applyMeta, scheduleMarkVisible]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
      if (markVisibleRafRef.current) cancelAnimationFrame(markVisibleRafRef.current);
      // Never leave the mic running if the page unmounts mid-recording.
      const rec = recRef.current;
      if (rec) {
        if (rec.timer) clearInterval(rec.timer);
        rec.stream.getTracks().forEach((tr) => tr.stop());
        recRef.current = null;
      }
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

  // Keep the view pinned to the bottom while classmates type, if the
  // reader is already near the bottom.
  useEffect(() => {
    if (typingNames.length > 0 && nearBottomRef.current) {
      const id = setTimeout(scrollToBottom, 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [typingNames, scrollToBottom]);

  // Jump to first unread (2026-12-09): once, right after the first load
  // renders — the first unread message at the top of the view (or the
  // bottom when everything is already read). Re-runs only if the target
  // element was not in the DOM yet.
  useEffect(() => {
    if (jumpTargetId === null) return;
    if (jumpTargetId === -1) {
      scrollToBottom();
      setJumpTargetId(null);
      scheduleMarkVisible();
      return;
    }
    const node = msgElRef.current.get(jumpTargetId);
    if (node) {
      node.scrollIntoView({ block: 'start' });
      setJumpTargetId(null);
      scheduleMarkVisible();
    }
  }, [jumpTargetId, messages, scrollToBottom, scheduleMarkVisible]);

  // Keyboard (WhatsApp-like): when the on-screen keyboard opens, the
  // visual viewport shrinks and the layout resizes — keep the view
  // pinned to the latest message if the reader was already at the bottom,
  // so the input bar rises above the keyboard and the newest message
  // stays visible instead of sliding underneath it.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      if (nearBottomRef.current) scrollToBottom();
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, [scrollToBottom]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
    // Advancing the read position follows what the reader actually sees.
    scheduleMarkVisible();
  };

  // Swipe-to-reply (2026-12-09, WhatsApp-style): a predominantly
  // horizontal finger swipe on a bubble starts a reply to that message.
  // Thresholds: >60px horizontal AND clearly more horizontal than
  // vertical — a normal vertical scroll (or a tap) never triggers it.
  // The bubble follows the finger up to 56px (direct DOM style, no
  // re-render per move, so cheap phones stay smooth); on release it
  // either opens the reply bar or springs back. Touch/pen only — a
  // mouse drag selects text and must never reply.
  const onSwipeStart = useCallback((e: React.PointerEvent<HTMLDivElement>, m: ChatMessage) => {
    if (e.pointerType === 'mouse') return;
    const el = e.currentTarget;
    el.style.transition = 'none';
    swipeRef.current = { id: m.id, startX: e.clientX, startY: e.clientY, el };
  }, []);

  const onSwipeMove = useCallback((e: React.PointerEvent<HTMLDivElement>, m: ChatMessage) => {
    const sw = swipeRef.current;
    if (!sw || sw.id !== m.id || !sw.el) return;
    const dx = e.clientX - sw.startX;
    const dy = e.clientY - sw.startY;
    // Vertical movement wins — let the list scroll, drop the slide.
    if (Math.abs(dy) > Math.abs(dx)) {
      sw.el.style.transform = '';
      return;
    }
    const clamped = Math.max(-56, Math.min(56, dx));
    sw.el.style.transform = `translateX(${clamped}px)`;
  }, []);

  const onSwipeEnd = useCallback((e: React.PointerEvent<HTMLDivElement>, m: ChatMessage) => {
    const sw = swipeRef.current;
    swipeRef.current = null;
    if (!sw || sw.id !== m.id || !sw.el) return;
    sw.el.style.transition = '';
    sw.el.style.transform = '';
    const dx = e.clientX - sw.startX;
    const dy = e.clientY - sw.startY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      setReplyTo(m);
    }
  }, []);

  const onSwipeCancel = useCallback(() => {
    const sw = swipeRef.current;
    swipeRef.current = null;
    if (sw?.el) {
      sw.el.style.transition = '';
      sw.el.style.transform = '';
    }
  }, []);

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
    setTimeout(() => scheduleMarkVisible(), 0);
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
    // A reply keeps its quote on the optimistic bubble too.
    const tempId = -Date.now();
    const temp: ChatMessage = {
      id: tempId,
      classKey: student.className,
      senderId: student.row,
      senderName: student.name,
      senderUniqueId: student.uniqueId,
      mine: true,
      text: value,
      kind: 'TEXT',
      createdAt: new Date().toISOString(),
      readBy: 0,
      replyTo: replyTo ? replySummary(replyTo) : null,
      status: 'sending',
    };
    setMessages((prev) => [...prev, temp]);
    setText('');
    nearBottomRef.current = true;
    setTimeout(scrollToBottom, 0);
    const r = await api.chatSend(value, replyTo?.id);
    setSending(false);
    if (!mountedRef.current) return;
    if (!r.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setSendErr(r.error);
      return;
    }
    // Sent — the reply bar closes. (On failure it stays open so the
    // user can retry the same reply.)
    setReplyTo(null);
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

  // Send a photo or voice note — same optimistic flow as text: show the
  // bubble immediately with a gray tick, replace it on confirm, remove
  // it on failure.
  const sendMedia = async (
    kind: 'IMAGE' | 'AUDIO',
    mediaUrl: string,
    caption?: string,
    audioDuration?: number,
    replyToId?: number,
  ) => {
    if (sending || !student) return;
    stopTyping();
    setSending(true);
    setSendErr('');
    const tempId = -Date.now();
    const temp: ChatMessage = {
      id: tempId,
      classKey: student.className,
      senderId: student.row,
      senderName: student.name,
      senderUniqueId: student.uniqueId,
      mine: true,
      text: '',
      kind,
      mediaUrl,
      caption,
      audioDuration,
      createdAt: new Date().toISOString(),
      readBy: 0,
      // A reply keeps its quote on the optimistic bubble too.
      replyTo: replyToId && replyTo ? replySummary(replyTo) : null,
      status: 'sending',
    };
    setMessages((prev) => [...prev, temp]);
    nearBottomRef.current = true;
    setTimeout(scrollToBottom, 0);
    const r = await api.chatSendMedia(kind, mediaUrl, caption, audioDuration, replyToId);
    setSending(false);
    if (!mountedRef.current) return;
    if (!r.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setSendErr(r.error);
      return;
    }
    // Sent — the reply bar closes. (On failure it stays open.)
    setReplyTo(null);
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

  // Long voice note (>120s, up to 30 min): upload the recording in ~1MB
  // pieces, then finalize into ONE voice bubble. Same optimistic flow
  // as sendMedia — the temporary bubble plays the local recording
  // (blob: URL) with a gray tick until the server confirms. Shows an
  // upload progress bar; one automatic retry per chunk; failure removes
  // the temporary bubble and shows a short error — never a crash.
  const sendLongVoice = useCallback(
    async (blob: Blob, mimeType: string, secs: number, replyToId?: number) => {
      if (sending || !student) return;
      stopTyping();
      setSending(true);
      setSendErr('');
      const uploadId =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const totalChunks = Math.max(1, Math.ceil(blob.size / VOICE_CHUNK_BYTES));
      const localUrl = URL.createObjectURL(blob);
      const tempId = -Date.now();
      const temp: ChatMessage = {
        id: tempId,
        classKey: student.className,
        senderId: student.row,
        senderName: student.name,
        senderUniqueId: student.uniqueId,
        mine: true,
        text: '',
        kind: 'AUDIO',
        mediaUrl: localUrl,
        caption: undefined,
        audioDuration: secs,
        createdAt: new Date().toISOString(),
        readBy: 0,
        // A reply keeps its quote on the optimistic bubble too. The
        // quoted message is looked up from the list by id (this
        // callback does not close over the reply state).
        replyTo: replyToId
          ? (() => {
              const q = messagesRef.current.find((m) => m.id === replyToId);
              return q ? replySummary(q) : null;
            })()
          : null,
        status: 'sending',
      };
      setMessages((prev) => [...prev, temp]);
      nearBottomRef.current = true;
      setTimeout(scrollToBottom, 0);
      setUploading({ done: 0, total: totalChunks });
      const fail = (msg: string) => {
        URL.revokeObjectURL(localUrl);
        setUploading(null);
        setSending(false);
        if (!mountedRef.current) return;
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setSendErr(msg);
      };
      try {
        for (let i = 0; i < totalChunks; i += 1) {
          const piece = blob.slice(i * VOICE_CHUNK_BYTES, (i + 1) * VOICE_CHUNK_BYTES);
          const b64 = await blobToBase64(piece);
          let r = await api.chatVoiceChunk(uploadId, i, b64);
          if (!r.ok) r = await api.chatVoiceChunk(uploadId, i, b64); // one retry
          if (!r.ok) {
            fail(t('ভয়েস মেসেজ পাঠানো যায়নি — আবার চেষ্টা করুন।'));
            return;
          }
          if (mountedRef.current) setUploading({ done: i + 1, total: totalChunks });
        }
        const fin = await api.chatVoiceFinish(uploadId, secs, mimeType, replyToId);
        URL.revokeObjectURL(localUrl);
        setUploading(null);
        setSending(false);
        if (!mountedRef.current) return;
        if (!fin.ok) {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          setSendErr(fin.error);
          return;
        }
        // Sent — the reply bar closes. (On failure it stays open.)
        setReplyTo(null);
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => m.id !== tempId);
          if (withoutTemp.some((m) => m.id === fin.data.message.id)) return withoutTemp;
          return [...withoutTemp, fin.data.message].sort((a, b) => a.id - b.id);
        });
        if (fin.data.message.id > maxIdRef.current) {
          maxIdRef.current = fin.data.message.id;
          markRead(fin.data.message.id);
        }
        nearBottomRef.current = true;
        setTimeout(scrollToBottom, 0);
      } catch {
        fail(t('ভয়েস মেসেজ পাঠানো যায়নি — আবার চেষ্টা করুন।'));
      }
    },
    [sending, student, stopTyping, markRead, t],
  );

  // Photo picker: compress the picked image, then show the preview bar
  // (thumbnail + optional caption + Send/Cancel).
  const onPhotoPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showNote(t('শুধু ছবি পাঠানো যায়।'));
      return;
    }
    try {
      const dataUrl = await compressImage(file);
      setPhotoPreview({ dataUrl, caption: '' });
    } catch {
      showNote(t('ছবিটি প্রসেস করা যায়নি — আবার চেষ্টা করুন।'));
    }
  };

  const sendPhotoPreview = () => {
    if (!photoPreview || sending) return;
    const { dataUrl, caption } = photoPreview;
    setPhotoPreview(null);
    void sendMedia('IMAGE', dataUrl, caption.trim() || undefined, undefined, replyTo?.id);
  };

  // Voice recording: request the mic, record with MediaRecorder, stop
  // with Send (or Cancel to discard). Auto-stops at 30 min and sends.
  // <=120s sends directly as a data URL; longer recordings upload in
  // ~1MB chunks and finalize into ONE voice bubble (sendLongVoice).
  const stopRecording = useCallback(
    (sendIt: boolean) => {
      const rec = recRef.current;
      if (!rec) return;
      recRef.current = null;
      if (rec.timer) clearInterval(rec.timer);
      setRecording(false);
      // Stop the mic tracks at once so the mic indicator turns off.
      rec.stream.getTracks().forEach((tr) => tr.stop());
      rec.recorder.onstop = () => {
        if (!sendIt) return;
        // A recording under 1 second is an accidental tap — discard it
        // with a short note instead of sending a near-empty clip.
        if (rec.secs < 1) {
          showNote(t('ভয়েসটি খুব ছোট — আরেকটু লম্বা করে বলুন।'));
          return;
        }
        const secs = Math.max(1, rec.secs);
        // Normalize the mime type (strip ";codecs=..." — the server only
        // accepts the plain type, and the data-URL regex needs it too).
        const mimeType = (rec.recorder.mimeType || '').split(';')[0].trim() || 'audio/webm';
        const blob = new Blob(rec.chunks, { type: mimeType });
        if (blob.size === 0) return;
        if (secs > DIRECT_VOICE_SECONDS) {
          void sendLongVoice(blob, mimeType, secs, replyTo?.id);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (dataUrl) void sendMedia('AUDIO', dataUrl, undefined, secs, replyTo?.id);
        };
        reader.readAsDataURL(blob);
      };
      try {
        rec.recorder.stop();
      } catch {
        /* already stopped */
      }
    },
    [sendMedia, sendLongVoice, showNote, t, replyTo],
  );

  const startRecording = async () => {
    if (recording || sending) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      showNote(t('এই ব্রাউজারে ভয়েস রেকর্ড করা যাবে না।'));
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      // Permission denied (or no mic): a short note, never a crash.
      showNote(t('মাইক্রোফোনের অনুমতি পাওয়া যায়নি — ফোনের সেটিংস থেকে অনুমতি দিন।'));
      return;
    }
    const mimeType = pickMimeType();
    let recorder: MediaRecorder;
    try {
      // 32kbps is fine for voice and halves storage — without it, a full
      // 2-min iOS recording at Safari's default AAC bitrate already
      // exceeded the old 1.5MB server cap (the "অনেক বড়" failure).
      const options: MediaRecorderOptions = { audioBitsPerSecond: VOICE_BITRATE };
      if (mimeType) options.mimeType = mimeType;
      recorder = new MediaRecorder(stream, options);
    } catch {
      stream.getTracks().forEach((tr) => tr.stop());
      showNote(t('ভয়েস রেকর্ড শুরু করা যায়নি।'));
      return;
    }
    const rec = {
      recorder,
      stream,
      chunks: [] as Blob[],
      timer: null as ReturnType<typeof setInterval> | null,
      secs: 0,
    };
    recorder.ondataavailable = (ev: BlobEvent) => {
      if (ev.data && ev.data.size > 0) rec.chunks.push(ev.data);
    };
    recRef.current = rec;
    setRecSecs(0);
    setRecording(true);
    try {
      recorder.start(250);
    } catch {
      stopRecording(false);
      return;
    }
    // Hold-to-record: if the finger already lifted while the mic
    // permission was pending, apply the release now — a real hold
    // auto-sends (with the <1s discard in stopRecording); a quick tap
    // stays locked and keeps recording.
    const press = micPressRef.current;
    if (press && press.released && press.heldMs !== null && press.heldMs >= 600) {
      stopRecording(true);
      return;
    }
    rec.timer = setInterval(() => {
      rec.secs += 1;
      setRecSecs(rec.secs);
      if (rec.secs >= MAX_VOICE_SECONDS) stopRecording(true);
    }, 1000);
  };

  // Hold-to-record (WhatsApp-style): pointerdown starts recording
  // immediately; pointerup decides. A quick tap (<0.6s) locks the
  // recording — it keeps going with the bar's Cancel + Send buttons, so
  // a 20-30 min recording never needs the button held. A real hold
  // (>=0.6s) auto-sends on release. The release is tracked on window
  // because the mic button unmounts once the recording bar appears;
  // pointerleave on the button covers a slide-off while the mic
  // permission is still pending.
  const endMicPress = useCallback(() => {
    const press = micPressRef.current;
    if (!press || press.released) return;
    press.released = true;
    press.heldMs = Date.now() - press.downAt;
    // A quick tap locks the recording — keep going. A real hold
    // auto-sends. If the recorder hasn't started yet (mic permission
    // pending), the pending check in startRecording applies this
    // release as soon as it starts.
    if (press.heldMs < 600) return;
    if (recRef.current) stopRecording(true);
  }, [stopRecording]);

  const onMicPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    // Suppress the click this press produces (cleared after 700ms so a
    // later keyboard activation still works).
    suppressMicClickRef.current = true;
    window.setTimeout(() => {
      suppressMicClickRef.current = false;
    }, 700);
    if (recording || sending) return;
    if (micPressRef.current && !micPressRef.current.released) return;
    micPressRef.current = { downAt: Date.now(), released: false, heldMs: null };
    window.addEventListener('pointerup', endMicPress, { once: true });
    window.addEventListener('pointercancel', endMicPress, { once: true });
    void startRecording();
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
    // Jump to first unread (2026-12-09): a thin divider above the first
    // message the reader had not seen when they opened the chat.
    if (m.id === firstUnreadId) {
      listRows.push(
        <div key={`unread-${m.id}`} className={styles.unreadDivider}>
          <span>{t('নতুন মেসেজ')}</span>
        </div>,
      );
    }
    listRows.push(
      <div
        key={m.id}
        ref={(el) => {
          if (el) msgElRef.current.set(m.id, el);
          else msgElRef.current.delete(m.id);
        }}
        className={`${styles.msg}${m.mine ? ` ${styles.mine}` : ''}`}
        onPointerDown={(e) => onSwipeStart(e, m)}
        onPointerMove={(e) => onSwipeMove(e, m)}
        onPointerUp={(e) => onSwipeEnd(e, m)}
        onPointerCancel={onSwipeCancel}
      >
        <div className={`${styles.bubble}${m.kind === 'IMAGE' ? ` ${styles.bubblePhoto}` : ''}`}>
          {!m.mine && (
            <div className={styles.sender} style={{ color: senderColor(m.senderId) }}>
              {m.senderName}
            </div>
          )}
          {m.replyTo && (
            <div className={styles.quote}>
              <div
                className={styles.quoteName}
                style={{
                  color: m.replyTo.senderId === student?.row ? '#075e54' : senderColor(m.replyTo.senderId),
                }}
              >
                {m.replyTo.senderId === student?.row ? t('আপনি') : m.replyTo.senderName}
              </div>
              <div className={styles.quoteText}>{m.replyTo.preview}</div>
            </div>
          )}
          {m.kind === 'IMAGE' && m.mediaUrl ? (
            <>
              <img
                className={styles.photoImg}
                src={m.mediaUrl}
                alt={t('ছবি মেসেজ')}
                onClick={() => setFullImage(m.mediaUrl || null)}
              />
              {m.caption ? <div className={styles.photoCap}>{m.caption}</div> : null}
            </>
          ) : m.kind === 'AUDIO' && m.mediaUrl ? (
            <VoicePlayer src={m.mediaUrl} duration={m.audioDuration || 0} mine={m.mine} />
          ) : (
            <div className={styles.text}>{m.text}</div>
          )}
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
    <div className={`${styles.page}${kbOpen ? ` ${styles.kbOpen}` : ''}`}>
      <div
        className={styles.chatCard}
        style={
          identity.known
            ? ({
                '--chat-watermark': `url(${JSON.stringify(
                  identity.isCustomer
                    ? resolveLogoSrc({ logoImage: info?.logoImage, isCustomer: true, nameEn: info?.instituteNameEn || identity.nameEn, nameBn: info?.instituteName || identity.nameBn })
                    : info?.logoImage?.trim() || '/qap-logo-watermark.png',
                )})`,
              } as React.CSSProperties)
            : undefined
        }
      >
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
                  <Link className={styles.menuItem} href="/student#notifications" onClick={() => setMenuOpen(false)}>
                    {t('নোটিফিকেশন')}
                  </Link>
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

        {/* Long-voice upload progress: fills while a >120s note uploads
            in chunks (one bubble when it finishes). */}
        {uploading && (
          <div className={styles.uploadBar}>
            <div className={styles.uploadTrack} aria-hidden="true">
              <i
                className={styles.uploadFill}
                style={{ width: `${Math.round((uploading.done / uploading.total) * 100)}%` }}
              />
            </div>
            <span className={styles.uploadText}>
              {t('আপলোড হচ্ছে…')} {toBn(Math.round((uploading.done / uploading.total) * 100))}%
            </span>
          </div>
        )}

        {/* Photo preview (mockup #5): thumbnail + optional caption +
            Send/Cancel, shown above the input bar until sent/discarded. */}
        {photoPreview && (
          <div className={styles.preview}>
            <img className={styles.previewThumb} src={photoPreview.dataUrl} alt={t('ছবির প্রিভিউ')} />
            <input
              className={styles.previewCaption}
              value={photoPreview.caption}
              onChange={(e) => setPhotoPreview({ ...photoPreview, caption: e.target.value })}
              maxLength={500}
              placeholder={t('ক্যাপশন লিখুন… (ঐচ্ছিক)')}
              aria-label={t('ক্যাপশন')}
            />
            <button
              type="button"
              className={styles.previewCancel}
              onClick={() => setPhotoPreview(null)}
              aria-label={t('বাতিল')}
            >
              ✕
            </button>
            <button
              type="button"
              className={styles.roundBtn}
              disabled={sending}
              onClick={sendPhotoPreview}
              aria-label={t('পাঠান')}
            >
              ➤
            </button>
          </div>
        )}

        {/* Swipe-to-reply (2026-12-09): the quote bar above the input —
            who said it + a short preview, with ✕ to cancel. It stays
            while the user types, picks a photo, or records a voice note;
            whatever is sent next carries this reply. */}
        {replyTo && (
          <div className={styles.replyBar}>
            <div className={styles.replyBarBody}>
              <div
                className={styles.replyBarName}
                style={{ color: replyTo.mine ? '#075e54' : senderColor(replyTo.senderId) }}
              >
                {replyTo.mine ? t('আপনি') : replyTo.senderName}
              </div>
              <div className={styles.replyBarText}>{replyPreview(replyTo)}</div>
            </div>
            <button
              type="button"
              className={styles.replyBarCancel}
              onClick={() => setReplyTo(null)}
              aria-label={t('উত্তর বাতিল')}
            >
              ✕
            </button>
          </div>
        )}

        {/* Hidden photo picker: accept="image/*" offers camera + gallery
            on iOS. The + button opens it. */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={onPhotoPicked}
          aria-hidden="true"
          tabIndex={-1}
        />

        {recording ? (
          <div className={styles.recBar}>
            <span className={styles.recDot} aria-hidden="true" />
            <span className={styles.recTime}>{formatVoiceTime(recSecs)}</span>
            <span className={styles.recHint}>{t('রেকর্ড হচ্ছে…')}</span>
            <button type="button" className={styles.recCancel} onClick={() => stopRecording(false)}>
              {t('বাতিল')}
            </button>
            <button
              type="button"
              className={styles.roundBtn}
              onClick={() => stopRecording(true)}
              aria-label={t('পাঠান')}
            >
              ➤
            </button>
          </div>
        ) : (
          <form className={styles.inputBar} onSubmit={send}>
            <button
              type="button"
              className={styles.plusBtn}
              aria-label={t('ছবি পাঠান')}
              onClick={() => fileInputRef.current?.click()}
            >
              ＋
            </button>
            <input
              className={styles.input}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onFocus={() => setKbOpen(true)}
              onBlur={() => setKbOpen(false)}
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
                className={`${styles.roundBtn} ${styles.micBtn}`}
                aria-label={t('ভয়েস মেসেজ')}
                onPointerDown={onMicPointerDown}
                onPointerLeave={() => endMicPress()}
                onClick={() => {
                  // A click right after pointerdown is the same press —
                  // ignore it. A click with no pointerdown (keyboard)
                  // starts a locked recording.
                  if (suppressMicClickRef.current) {
                    suppressMicClickRef.current = false;
                    return;
                  }
                  void startRecording();
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15zm6-3.5a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.94V22h2v-2.06a8 8 0 0 0 7-7.94h-2z" />
                </svg>
              </button>
            )}
          </form>
        )}
      </div>

      {/* Full-size photo overlay: tap anywhere (or ✕) to close. */}
      {fullImage && (
        <div className={styles.overlay} onClick={() => setFullImage(null)} role="dialog" aria-label={t('ছবি')}>
          <img className={styles.overlayImg} src={fullImage} alt={t('ছবি')} />
          <button
            type="button"
            className={styles.overlayClose}
            onClick={() => setFullImage(null)}
            aria-label={t('বন্ধ করুন')}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
