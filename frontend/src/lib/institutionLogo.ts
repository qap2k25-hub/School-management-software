// Per-institution logo (2026-12-19). The logo lives in the Setting
// table ('প্রতিষ্ঠানের লোগো', admin Settings upload — a path or a
// data URL) and reaches the frontend through /api/public/info.
// Resolution order:
//   1. the institution's own uploaded logo, if set;
//   2. on a customer institution's domain with no logo yet: a neutral
//      initial-letter placeholder — NEVER QAP's logo;
//   3. on QAP's own domain / unmatched hosts (previews, localhost):
//      QAP's logo file, exactly as before.
// Pure helpers (no hooks) so the server layout (favicon) and the
// client InstitutionLogo component share one rule.

export const OWN_LOGO_SRC = '/qap-logo.webp';

export function initialLogoDataUri(nameEn?: string, nameBn?: string): string {
  const en = (nameEn || '').trim();
  const bn = (nameBn || '').trim();
  const letter = en ? en.charAt(0).toUpperCase() : bn ? Array.from(bn)[0] : '';
  const text = letter
    ? `<text x="50" y="50" dy=".36em" text-anchor="middle" font-family="sans-serif" font-size="52" font-weight="700" fill="#f5c542">${letter
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')}</text>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#14532d"/><circle cx="50" cy="50" r="44" fill="none" stroke="#f5c542" stroke-width="2"/>${text}</svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

export function resolveLogoSrc(opts: {
  logoImage?: string;
  isCustomer?: boolean;
  nameEn?: string;
  nameBn?: string;
}): string {
  const own = (opts.logoImage || '').trim();
  if (own) return own;
  if (opts.isCustomer) return initialLogoDataUri(opts.nameEn, opts.nameBn);
  return OWN_LOGO_SRC;
}
