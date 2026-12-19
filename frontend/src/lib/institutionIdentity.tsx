'use client';

// Per-institution identity, known from the FIRST render (2026-12-19).
// The root layout resolves this domain's institution server-side
// (fetchSeoIdentity, host header) and seeds this provider, so client
// components never have to guess while /api/public/info is loading.
// Before this, every `info?.isCustomerDomain` check treated "still
// loading" as "QAP's own domain" — a customer domain flashed (or, if
// the fetch failed, kept) QAP-only text like "QAP অ্যাপ ইন্সটল করুন",
// "আদর্শ কোচিং বিভাগ", "(QAP)" suffixes and the notice signature.
// Once the public info arrives it wins (it carries the freshest
// settings); the server seed only covers the gap. QAP's own domain
// and unmatched hosts (previews, localhost) keep the old behaviour.
import { createContext, useContext, type ReactNode } from 'react';
import { usePublicInfo } from '@/lib/usePublicInfo';

export interface InstitutionIdentity {
  isCustomer: boolean;
  // True once the identity is actually known (server seed matched a
  // customer, or the public info has loaded). While false, callers
  // must show neutral text — never QAP's name on a maybe-customer
  // domain.
  known: boolean;
  nameEn: string;
  nameBn: string;
  idPrefix: string;
}

const IdentityContext = createContext<InstitutionIdentity | null>(null);

export function InstitutionIdentityProvider({
  identity,
  children,
}: {
  identity: InstitutionIdentity;
  children: ReactNode;
}) {
  return <IdentityContext.Provider value={identity}>{children}</IdentityContext.Provider>;
}

export function useInstitutionIdentity(): InstitutionIdentity {
  const seed = useContext(IdentityContext);
  const info = usePublicInfo();
  if (info) {
    return {
      isCustomer: !!info.isCustomerDomain,
      known: true,
      nameEn: info.instituteNameEn || seed?.nameEn || '',
      nameBn: info.instituteName || seed?.nameBn || '',
      idPrefix: info.idPrefix || seed?.idPrefix || '',
    };
  }
  if (seed) return seed;
  return { isCustomer: false, known: false, nameEn: '', nameBn: '', idPrefix: '' };
}
