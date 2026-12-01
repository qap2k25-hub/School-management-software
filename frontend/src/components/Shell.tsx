'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useBootstrap } from '@/components/BootstrapProvider';
import { MONTHS_BN, toBn } from '@/lib/utils';

export const NAV: [string, string][] = [
  ['/', 'ড্যাশবোর্ড'],
  ['/students', 'ছাত্রছাত্রী'],
  ['/collect', 'ফি আদায়'],
  ['/dues', 'বকেয়া তালিকা'],
  ['/payments', 'আদায়ের ইতিহাস'],
  ['/expenses', 'ব্যয়ের হিসাব'],
  ['/teachers', 'শিক্ষক'],
  ['/routine', 'রুটিন'],
  ['/subjects', 'বিষয় ও শ্রেণি'],
  ['/reports', 'রিপোর্ট'],
  ['/settings', 'সেটিংস'],
];

export const TITLES: Record<string, string> = {
  '/': 'ড্যাশবোর্ড',
  '/students': 'ছাত্রছাত্রী',
  '/collect': 'ফি আদায়',
  '/dues': 'বকেয়া তালিকা',
  '/payments': 'আদায়ের ইতিহাস',
  '/receipt': 'ফি রশিদ',
  '/expenses': 'ব্যয়ের হিসাব',
  '/teachers': 'শিক্ষক',
  '/routine': 'রুটিন',
  '/subjects': 'বিষয় ও শ্রেণি',
  '/reports': 'রিপোর্ট',
  '/settings': 'সেটিংস',
};

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { bootstrap } = useBootstrap();
  const today = new Date();
  const dateBn = toBn(today.getDate()) + ' ' + MONTHS_BN[today.getMonth()] + ' ' + toBn(today.getFullYear());

  const titleKey = Object.keys(TITLES)
    .filter((k) => k !== '/')
    .find((k) => pathname === k || pathname.startsWith(k + '/'));
  const title = titleKey ? TITLES[titleKey] : TITLES['/'];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '/students') return pathname === '/students' || pathname.startsWith('/students/');
    if (href === '/collect') return pathname === '/collect';
    return pathname === href || pathname.startsWith(href + '/');
  };

  return (
    <div className="layout">
      <aside className="sidebar no-print">
        <div className="brand">
          <img src="/qap-logo.png" alt="QAP logo" />
          <div>
            <b>{bootstrap?.settings?.instituteName || 'অনুসন্ধানী শিক্ষালয় পাবনা'}</b>
            <small>
              আদর্শ কোচিং বিভাগ
              <br />
              শিবপুর বাজার, আটঘরিয়া, পাবনা
            </small>
          </div>
        </div>
        <nav className="nav">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className={isActive(href) ? 'active' : ''}>
              {label}
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: 20, fontSize: 12, color: '#9fb0c8' }}>
          স্কুল ম্যানেজমেন্ট সফটওয়্যার
          <br />
          Quest Academy Pabna (QAP)
        </div>
      </aside>
      <div className="main">
        <header className="topbar no-print">
          <h1>{title}</h1>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span>{dateBn}</span>
            {bootstrap && <span className="badge">● {bootstrap.mode === 'postgres' ? 'PostgreSQL' : bootstrap.mode}</span>}
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
