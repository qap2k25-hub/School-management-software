'use client';

// Event photo swipe-card stack for the green-gold homepage
// (2026-12-17, from the user-approved demo
// card-swipe-event-v15.html). Only the top card moves with the
// finger; the cards behind stay in place with their corners peeking
// out (tilt -7deg / +6deg), the next card straightens as the top
// one leaves, and the swiped card loops underneath and re-enters at
// the back of the stack — no jerk, one spring loop drives every
// card from the same numbers. Photos/titles come from the DB events
// (আমাদের ইভেন্টসমূহ) via the parent; nothing is hardcoded here.
import { useEffect, useRef, useState } from 'react';
import type { PublicEvent } from '@/lib/api';
import { fmtDateBn } from '@/lib/utils';

// Corner tilt per depth: top straight, behind cards peek out.
const TILT = [0, -7, 6, 6, 6];

export default function EventSwipeCards({
  events,
  onOpen,
}: {
  events: PublicEvent[];
  onOpen: (e: PublicEvent) => void;
}) {
  const cards = events.slice(0, 8);
  // order[0] = top card (indexes into `cards`).
  const [order, setOrder] = useState<number[]>(() => cards.map((_, i) => i));
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const anim = useRef({
    x: 0,
    vx: 0,
    target: null as number | null,
    drag: false,
    sx: 0,
    dx: 0,
    pts: [] as { x: number; t: number }[],
    flyDir: 0,
    backX: 0,
    backV: 0,
    returning: false,
    moved: 0,
  });
  const orderRef = useRef(order);
  orderRef.current = order;

  // Keep the stack in sync if the event list arrives/changes.
  const idsKey = cards.map((c) => c.id).join(',');
  useEffect(() => {
    setOrder(cards.map((_, i) => i));
    const a = anim.current;
    a.x = 0; a.vx = 0; a.target = null; a.flyDir = 0;
    a.backX = 0; a.backV = 0; a.returning = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  useEffect(() => {
    let raf = 0;
    const a = anim.current;
    const render = () => {
      const ord = orderRef.current;
      const p = Math.min(Math.abs(a.x) / 200, 1);
      ord.forEach((cardIdx, d) => {
        const el = cardRefs.current[cardIdx];
        if (!el) return;
        el.style.zIndex = String(ord.length - d);
        if (d === 0) {
          el.style.transform = `translateX(${a.x}px) rotate(${a.x / 18}deg)`;
        } else if (a.returning && d === ord.length - 1) {
          el.style.transform = `translate(${a.backX}px,${Math.abs(a.backX) * 0.18}px) rotate(${a.backX / 20 - 3}deg) scale(.98)`;
        } else {
          const from = TILT[Math.min(d, 4)];
          const to = TILT[Math.min(d - 1, 4)];
          const tilt = from + (to - from) * p;
          const sc = d === 1 ? 0.97 + 0.03 * p : 1;
          el.style.transform = `rotate(${tilt}deg) scale(${sc})`;
        }
      });
    };
    const loop = () => {
      const wrap = wrapRef.current;
      if (!a.drag && a.target !== null && wrap) {
        // Spring: reaches the target smoothly, carrying velocity.
        const k = 0.16;
        const damp = 0.78;
        a.vx += (a.target - a.x) * k;
        a.vx *= damp;
        a.x += a.vx;
        if (a.flyDir !== 0 && Math.abs(a.x) > wrap.clientWidth * 0.62) {
          // The card slips underneath and re-enters at the back.
          const ord = orderRef.current;
          if (ord.length > 1) {
            const next = [...ord.slice(1), ord[0]];
            orderRef.current = next;
            setOrder(next);
            a.backX = a.x * 0.85;
            a.backV = a.vx * 0.4;
            a.returning = true;
          }
          a.x = 0; a.vx = 0; a.flyDir = 0; a.target = null;
        } else if (Math.abs(a.target - a.x) < 0.6 && Math.abs(a.vx) < 0.6) {
          a.x = a.target;
          a.target = null;
        }
      }
      if (a.returning) {
        a.backV += (0 - a.backX) * 0.1;
        a.backV *= 0.8;
        a.backX += a.backV;
        if (Math.abs(a.backX) < 0.6 && Math.abs(a.backV) < 0.6) {
          a.backX = 0;
          a.returning = false;
        }
      }
      render();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (cards.length === 0) return null;

  const a = anim.current;
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    a.drag = true;
    a.target = null;
    a.flyDir = 0;
    a.sx = e.clientX;
    a.dx = 0;
    a.moved = 0;
    a.vx = 0;
    a.pts = [{ x: e.clientX, t: performance.now() }];
    wrapRef.current?.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!a.drag) return;
    a.dx = e.clientX - a.sx;
    a.moved = Math.max(a.moved, Math.abs(a.dx));
    a.x = a.dx;
    a.pts.push({ x: e.clientX, t: performance.now() });
    if (a.pts.length > 6) a.pts.shift();
  };
  const end = () => {
    if (!a.drag) return;
    a.drag = false;
    const now = performance.now();
    const old = a.pts.find((p) => now - p.t > 60) || a.pts[0];
    const last = a.pts[a.pts.length - 1];
    const vel = old && last ? ((last.x - old.x) / Math.max(now - old.t, 1)) * 16 : 0; // px/frame
    const wrap = wrapRef.current;
    if (cards.length > 1 && (Math.abs(a.dx) > 70 || Math.abs(vel) > 7)) {
      a.flyDir = (Math.abs(vel) > 7 ? Math.sign(vel) : Math.sign(a.dx)) || 1;
      a.vx = vel;
      a.target = a.flyDir * ((wrap?.clientWidth || 350) + 260);
    } else {
      a.vx = vel;
      a.target = 0;
    }
  };

  return (
    <div className="nt-swipe-block">
      <div
        ref={wrapRef}
        className="nt-swipe-wrap"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        role="group"
        aria-label="ইভেন্টের ছবি — ডানে বা বামে টান দিন"
      >
        {cards.map((e, i) => (
          <div
            key={e.id}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            className="nt-swipe-card"
            onClick={() => {
              // A tap (not a swipe) on the top card opens the photo.
              if (orderRef.current[0] === i && a.moved < 6) onOpen(e);
            }}
          >
            <img src={e.image} alt={e.title || ''} draggable={false} loading="lazy" />
            <div className="nt-swipe-shade" aria-hidden="true" />
            <div className="nt-swipe-glow" aria-hidden="true" />
            <div className="nt-swipe-in">
              <span className="nt-swipe-badge">📸 ইভেন্ট</span>
              <div className="nt-swipe-bottom">
                {e.title ? <h4 className="nt-swipe-title">{e.title}</h4> : null}
                {e.description ? <p className="nt-swipe-desc">{e.description}</p> : null}
                <div className="nt-swipe-foot">
                  <span>{e.eventDate ? fmtDateBn(e.eventDate) : ''}</span>
                  <span className="nt-swipe-btn">দেখুন →</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      {cards.length > 1 && <div className="nt-swipe-hint">কার্ডটা ডানে বা বামে টান দিন 👈 👉</div>}
    </div>
  );
}
