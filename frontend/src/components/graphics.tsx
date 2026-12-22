// Shared professional graphics: sidebar navigation icons, empty-state
// illustrations, and the dashboard hero decoration.
//
// All inline SVG line art (no external assets, nothing to download), drawn in
// the QAP navy palette and theme-aware via currentColor + CSS classes, so the
// same graphics look right in light and dark mode. No data or behaviour here.

import type { ReactNode } from 'react';

function Svg({ children, viewBox = '0 0 24 24' }: { children: ReactNode; viewBox?: string }) {
  return (
    <svg
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

// Polished line icons for the sidebar navigation, one per route.
export const NavIcons: Record<string, ReactNode> = {
  '/': (
    <Svg>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </Svg>
  ),
  '/homepage-customize': (
    <Svg>
      <path d="M4 11.5 12 4l8 7.5" />
      <path d="M6 10v9.5h12V10" />
      <path d="M10 19.5v-5h4v5" />
    </Svg>
  ),
  '/video-gallery': (
    <Svg>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M10.5 9.5v5l4.5-2.5-4.5-2.5z" />
    </Svg>
  ),
  '/students': (
    <Svg>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
      <circle cx="17" cy="9" r="2.8" />
      <path d="M15.8 14.3c2.2.4 3.8 1.9 4.2 4.7" />
    </Svg>
  ),
  '/students/add': (
    <Svg>
      <circle cx="10" cy="8" r="3.5" />
      <path d="M4.5 19c.6-3.2 2.8-5 5.5-5 1.4 0 2.6.5 3.5 1.4" />
      <path d="M18.5 14v6M15.5 17h6" />
    </Svg>
  ),
  '/collect': (
    <Svg>
      <rect x="2.5" y="7" width="19" height="10" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.6h.01M18 14.4h.01" />
    </Svg>
  ),
  '/dues': (
    <Svg>
      <path d="M12 4 2.8 19.5h18.4L12 4z" />
      <path d="M12 10v4" />
      <path d="M12 17.2h.01" />
    </Svg>
  ),
  '/payments': (
    <Svg>
      <path d="M3.5 12a8.5 8.5 0 1 1 2.6-6.1" />
      <path d="M3.5 3.5v5h5" />
      <path d="M12 7.5V12l3 2" />
    </Svg>
  ),
  '/fee-discounts': (
    <Svg>
      <circle cx="7.5" cy="7.5" r="2.5" />
      <circle cx="16.5" cy="16.5" r="2.5" />
      <path d="M18.5 5.5l-13 13" />
    </Svg>
  ),
  '/expenses': (
    <Svg>
      <path d="M6 3.5h12V20l-2-1.4-2 1.4-2-1.4L10 20l-2-1.4L6 20V3.5z" />
      <path d="M9.5 8h5M9.5 11.5h5M9.5 15h3" />
    </Svg>
  ),
  '/teachers': (
    <Svg>
      <path d="M12 4 2.5 9 12 14l9.5-5L12 4z" />
      <path d="M6.5 11.5V16c0 1.5 2.5 2.5 5.5 2.5s5.5-1 5.5-2.5v-4.5" />
      <path d="M21 9v5" />
    </Svg>
  ),
  '/routine': (
    <Svg>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <path d="M7.5 13.5h.01M11 13.5h.01M14.5 13.5h.01M7.5 17h.01M11 17h.01" />
    </Svg>
  ),
  '/subjects': (
    <Svg>
      <path d="M12 6.5C10.5 4.8 8 4 4.5 4v13c3.5 0 6 .8 7.5 2.5C13.5 17.8 16 17 19.5 17V4c-3.5 0-6 .8-7.5 2.5z" />
      <path d="M12 6.5v13" />
    </Svg>
  ),
  '/notices': (
    <Svg>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 9h10M7 13h6" />
    </Svg>
  ),
  '/reports': (
    <Svg>
      <path d="M4 4v15.5h16" />
      <path d="M8.5 16v-5M12.5 16V8M16.5 16v-3" />
    </Svg>
  ),
  '/settings': (
    <Svg>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.89a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87c.26.6.86 1 1.55 1H21a2 2 0 1 1 0 4h-.09c-.69 0-1.29.4-1.51 1z" />
    </Svg>
  ),
};

// ---- Empty-state illustrations (one line-art motif per list) ----
export type EmptyKind = 'students' | 'payments' | 'dues' | 'expenses' | 'subjects' | 'teachers' | 'generic';

const EMPTY_ART: Record<EmptyKind, ReactNode> = {
  students: (
    <>
      <circle cx="36" cy="36" r="11" />
      <path d="M16 74c2-12 10-18 20-18s18 6 20 18" />
      <circle cx="66" cy="38" r="9" />
      <path d="M60 60c8 1 14 6 16 14" />
    </>
  ),
  payments: (
    <>
      <rect x="14" y="32" width="68" height="34" rx="5" />
      <circle cx="48" cy="49" r="9" />
      <path d="M24 40h.01M72 58h.01" />
    </>
  ),
  dues: (
    <>
      <circle cx="48" cy="48" r="26" />
      <path d="M36 49l9 9 17-19" />
    </>
  ),
  expenses: (
    <>
      <path d="M32 16h32v56l-6-4-5 4-5-4-5 4-5-4-6 4V16z" />
      <path d="M40 32h16M40 42h16M40 52h10" />
    </>
  ),
  subjects: (
    <>
      <path d="M48 26C42 19 32 17 20 17v52c12 0 22 2 28 9 6-7 16-9 28-9V17c-12 0-22 2-28 9z" />
      <path d="M48 26v52" />
    </>
  ),
  teachers: (
    <>
      <path d="M48 24 14 38l34 14 34-14-34-14z" />
      <path d="M30 46v14c0 5 8 8 18 8s18-3 18-8V46" />
      <path d="M82 38v16" />
    </>
  ),
  generic: (
    <>
      <path d="M30 14h24l12 12v44H30V14z" />
      <path d="M54 14v12h12" />
      <circle cx="44" cy="46" r="9" />
      <path d="M51 53l8 8" />
    </>
  ),
};

/** Centred illustration + message for an empty list, so empty pages do not look blank. */
export function EmptyState({ kind = 'generic', children }: { kind?: EmptyKind; children: ReactNode }) {
  return (
    <div className="empty-state">
      <svg
        viewBox="0 0 96 96"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="empty-art"
      >
        <circle cx="48" cy="48" r="45" fill="currentColor" fillOpacity="0.08" stroke="none" />
        {EMPTY_ART[kind]}
      </svg>
      <p>{children}</p>
    </div>
  );
}

// ---- Dashboard hero decoration ----
// Graduation cap, open book and pencil in white line art, drawn faintly behind
// the hero's right side. Pure decoration — no text, no data.
export function HeroDecor() {
  return (
    <svg
      viewBox="0 0 220 84"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M110 12 66 30l44 18 44-18-44-18z" />
      <path d="M84 40v14c0 6 11 9 26 9s26-3 26-9V40" />
      <path d="M154 30v18" />
      <path d="M52 60c-7-4-15-5-24-5v16c9 0 17 1 24 5 7-4 15-5 24-5V55c-9 0-17 1-24 5z" />
      <path d="M52 60v16" />
      <path d="M176 72l16-16 8 8-16 16h-8v-8z" />
      <path d="M192 56l8 8" />
      <circle cx="30" cy="24" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="192" cy="20" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="204" cy="42" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}
