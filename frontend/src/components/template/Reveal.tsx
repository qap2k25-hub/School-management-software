'use client';

// Scroll-reveal animation for the green-gold template (2026-12-15):
// every section fades/slides up as it enters the screen while
// scrolling. Light by design — one IntersectionObserver, CSS
// transform/opacity only, no library — so cheap phones stay smooth.
//
// Safety: sections are hidden ONLY by the class this component adds
// after it runs. No JS, no IntersectionObserver, or a failed observer
// means content simply shows as before; nothing can stay stuck
// invisible. prefers-reduced-motion turns the effect off entirely
// (here and in CSS). Sections that arrive later (async DB data) are
// picked up by a MutationObserver.
import { useEffect } from 'react';

// NOTE: .nt-visitor is deliberately NOT in this list (2026-12-15):
// the badge arrives async at the very page bottom, and the reveal
// opacity:0 could leave it invisible — the user reported "Live
// visitor তো নাই" on live. The badge must always show.
const SELECTOR = '.nt-page section, .nt-page main, .nt-page .nt-banner, .nt-page .nt-footer';

export default function Reveal() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('nt-revealed');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
    );

    const watch = (root: ParentNode) => {
      root.querySelectorAll(SELECTOR).forEach((el) => {
        if (!el.classList.contains('nt-reveal')) {
          el.classList.add('nt-reveal');
          io.observe(el);
        }
      });
    };
    watch(document);

    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node instanceof Element) {
            if (node.matches(SELECTOR) && !node.classList.contains('nt-reveal')) {
              node.classList.add('nt-reveal');
              io.observe(node);
            }
            watch(node);
          }
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}
