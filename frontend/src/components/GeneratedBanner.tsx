'use client';

import type { GeneratedBannerData } from '@/lib/api';

// Generated ribbon banner (ব্যানার জেনারেটর) — the six approved designs
// (media/banner-designs-content.html) as a reusable component. Used by the
// public site top strip and by the admin generator's live preview /
// template picker / saved list. All text comes from the DB row; the design
// (colours, blob, rings, sparkles, glossy shine) is structural CSS in
// globals.css (.gen-banner*). Ribbon height: desktop ~106px, mobile 74px
// with smaller text; every line stays visible on mobile and Bengali matra
// never clips (title line-height 1.38, eyebrow 1.7).

export const GEN_TEMPLATES = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'] as const;

// b3/b5 show the three items as outline pills; the rest as icon + text.
const CHIP_TEMPLATES = new Set(['b3', 'b5']);

export default function GeneratedBanner({
  data,
  onClose,
  closeLabel,
}: {
  data: GeneratedBannerData;
  onClose?: () => void;
  closeLabel?: string;
}) {
  const template = GEN_TEMPLATES.includes(data.template as (typeof GEN_TEMPLATES)[number])
    ? data.template
    : 'b1';
  const chips = CHIP_TEMPLATES.has(template);
  const items = (data.items || []).filter((it) => it.icon || it.text);
  const noteLines = (data.note || '').split('\n').filter(Boolean);

  const inner = (
    <>
      {data.logoIcon && <span className="gen-logo" aria-hidden="true">{data.logoIcon}</span>}
      <div className="gen-text">
        {data.eyebrow && <div className="gen-eyebrow">{data.eyebrow}</div>}
        <div className="gen-title">
          {data.titleMain}
          {data.titleMain && data.titleAccent ? ' ' : ''}
          {data.titleAccent && (
            <span className={template === 'b5' ? 'gen-hl' : template === 'b4' ? 'gen-acc' : 'gen-it'}>
              {data.titleAccent}
            </span>
          )}
          {data.titleSuffix ? ` ${data.titleSuffix}` : ''}
        </div>
        {items.length > 0 &&
          (chips ? (
            <div className="gen-chips">
              {items.map((it, i) => (
                <span className="gen-chip" key={i}>
                  {it.icon ? `${it.icon} ` : ''}
                  {it.text}
                </span>
              ))}
            </div>
          ) : (
            <div className="gen-items">
              {items.map((it, i) => (
                <span key={i}>
                  {it.icon && <b aria-hidden="true">{it.icon}</b>} {it.text}
                </span>
              ))}
            </div>
          ))}
      </div>
      {noteLines.length > 0 && (
        <div className="gen-note" aria-hidden="true">
          {noteLines.map((line, i) => (
            <span key={i}>
              {line}
              {i < noteLines.length - 1 && <br />}
            </span>
          ))}
          {' ↷'}
        </div>
      )}
      {data.buttonText && <span className="gen-phone">{data.buttonText}</span>}
      <div className="gen-gfx" aria-hidden="true">
        <span className="gen-blob" />
        <span className="gen-ring" />
        <span className="gen-ring gen-ring2" />
        <span className="gen-sp" style={{ left: 6, top: 8 }}>✦</span>
        <span className="gen-sp" style={{ right: 10, bottom: 8 }}>✦</span>
        <span className="gen-sp" style={{ left: 16, bottom: 12, fontSize: 11 }}>✦</span>
        {data.icon && <span className="gen-icon">{data.icon}</span>}
      </div>
    </>
  );

  const className = `gen-banner gen-${template}`;
  const label = [data.titleMain, data.titleAccent, data.titleSuffix].filter(Boolean).join(' ');
  const external = /^https?:\/\//i.test(data.linkUrl || '');

  return (
    <div className="gen-banner-wrap">
      {data.linkUrl ? (
        <a
          className={className}
          href={data.linkUrl}
          {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
          aria-label={label}
        >
          {inner}
        </a>
      ) : (
        <div className={className} role="region" aria-label={label}>
          {inner}
        </div>
      )}
      {onClose && (
        <button
          type="button"
          className="gen-close"
          aria-label={closeLabel || 'বন্ধ করুন'}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }}
        >
          ✕
        </button>
      )}
    </div>
  );
}
