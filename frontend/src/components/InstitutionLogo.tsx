'use client';

// Institution logo <img> (2026-12-19) — replaces every hardcoded
// /qap-logo.webp so a customer institution's domain shows ITS logo
// (admin Settings upload, via /api/public/info), a neutral initial
// placeholder while it has none, and QAP's domain keeps QAP's logo.
// While the info is still loading a plain neutral circle shows, so
// QAP's logo never flashes on a customer domain. Renders a plain
// <img> so all existing logo CSS (.nt-logo, .pub-brand img, …)
// applies unchanged.
import { usePublicInfo } from '@/lib/usePublicInfo';
import { initialLogoDataUri, resolveLogoSrc } from '@/lib/institutionLogo';

export default function InstitutionLogo({
  className,
  alt,
}: {
  className?: string;
  alt?: string;
}) {
  const info = usePublicInfo();
  const src = info
    ? resolveLogoSrc({
        logoImage: info.logoImage,
        isCustomer: !!info.isCustomerDomain,
        nameEn: info.instituteNameEn,
        nameBn: info.instituteName,
      })
    : initialLogoDataUri();
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt ?? (info?.instituteName ? `${info.instituteName} লোগো` : '')}
      className={className}
    />
  );
}
