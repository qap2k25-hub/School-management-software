'use client';

// Shared bits of the owner panel's special dark-premium design.
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { toBn } from '@/lib/utils';
import {
  DIVISION_SHORT_BN, type DivisionKey, type OwnerInstitution,
} from '@/lib/ownerApi';

export function CrownIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3 8.5 7.2 12 12 5.5 16.8 12 21 8.5 19.6 17.5H4.4L3 8.5Zm1.8 11h14.4v1.8H4.8v-1.8Z" />
    </svg>
  );
}

export function OwnerHeader({ title, subtitle, backHref, nav }: {
  title: string;
  subtitle?: string;
  backHref?: string;
  nav?: ReactNode;
}) {
  return (
    <header className="own-head">
      {backHref ? (
        <a className="own-back" href={backHref} aria-label="ফিরে যান">‹</a>
      ) : (
        <span className="own-crown"><CrownIcon /></span>
      )}
      <div>
        <h1 className="own-title">{title}</h1>
        {subtitle ? <p className="own-subtitle">{subtitle}</p> : null}
      </div>
      {nav}
      <span className="own-badge"><CrownIcon size={16} /> মালিক</span>
    </header>
  );
}

export function Switch({ on, disabled, onToggle, label }: {
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <>
      <span className={`own-switch-state${on ? '' : ' off'}`}>{on ? 'অন' : 'অফ'}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        className={`own-switch${on ? ' on' : ''}`}
        disabled={disabled}
        onClick={onToggle}
      />
    </>
  );
}

export function PaymentBadge({ inst }: { inst: OwnerInstitution }) {
  if (inst.isOwn) return <span className="own-pill own">নিজের প্রতিষ্ঠান</span>;
  if (inst.status === 'suspended') return <span className="own-pill suspended">বন্ধ আছে</span>;
  if (inst.payment?.paid) return <span className="own-pill paid">✓ পরিশোধিত</span>;
  return <span className="own-pill due">বাকি</span>;
}

export function DivisionPills({ inst }: { inst: OwnerInstitution }) {
  const keys = Object.keys(DIVISION_SHORT_BN) as DivisionKey[];
  // The core division pill shows the institution's core name type
  // (মাদ্রাসা/স্কুল/কিন্ডারগার্টেন) in place of the madrasa slot.
  const coreLabel = inst.coreDivision === 'school'
    ? 'স্কুল'
    : inst.coreDivision === 'kindergarten'
      ? 'কিন্ডারগার্টেন'
      : 'মাদ্রাসা';
  return (
    <div className="own-div-pills">
      {keys.map((k) => (
        <span key={k} className={`own-div-pill${inst.divisions[k] ? ' on' : ''}`}>
          {k === 'madrasa' ? coreLabel : DIVISION_SHORT_BN[k]}
        </span>
      ))}
      {inst.isOwn ? (
        <span className="own-rent" style={{ color: 'var(--own-green)' }}>সক্রিয়</span>
      ) : (
        <span className="own-rent">ভাড়া ৳{toBn(inst.monthlyRent.toLocaleString('en-US'))}/মাস</span>
      )}
    </div>
  );
}

export function OwnerError({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="own-card own-mb" role="alert">
      <div className="own-error" style={{ marginBottom: onRetry ? 14 : 0 }}>
        মালিক প্যানেলের তথ্য এখন আনা যাচ্ছে না। {error}
      </div>
      {onRetry ? (
        <button type="button" className="own-btn ghost" onClick={onRetry}>আবার চেষ্টা করুন</button>
      ) : null}
    </div>
  );
}

export function initialOf(name: string): string {
  const clean = name.trim();
  return clean ? clean.slice(0, 2) : 'প্র';
}

const TOP_NAV = [
  { href: '/owner', label: 'সারসংক্ষেপ' },
  { href: '/owner/institutions', label: 'প্রতিষ্ঠান' },
  { href: '/owner/payments', label: 'পেমেন্ট' },
  { href: '/owner/settings', label: 'সেটিংস' },
];

export function OwnerTopNav() {
  const pathname = usePathname() || '/owner';
  const active = (href: string) =>
    href === '/owner' ? pathname === '/owner' : pathname === href || pathname.startsWith(href + '/');
  return (
    <nav className="own-topnav" aria-label="মালিক প্যানেল">
      {TOP_NAV.map((n) => (
        <Link key={n.href} href={n.href} className={active(n.href) ? 'active' : ''}>
          {n.label}
        </Link>
      ))}
    </nav>
  );
}
