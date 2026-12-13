'use client';

import { BD_DISTRICTS, upazilasOf } from '@/lib/bd-districts';
import { useLang } from '@/lib/i18n';

// Cascading জেলা → উপজেলা/থানা dropdowns (user, 2026-12-07). Used by the
// online admission form and the admin add/edit-student form. Picking a
// জেলা resets the উপজেলা; the উপজেলা list shows only that district's
// upazilas/thanas. A saved value that is not in the list (old free-text
// data) is kept as an extra option so editing never loses the stored value.
interface DistrictUpazilaFieldsProps {
  district: string;
  upazila: string;
  onDistrict: (district: string) => void;
  onUpazila: (upazila: string) => void;
  districtLabel: string;
  upazilaLabel: string;
  districtPlaceholder?: string;
  upazilaPlaceholder?: string;
  disabled?: boolean; // same-address checkbox: present address mirrors permanent
}

export function DistrictUpazilaFields({
  district,
  upazila,
  onDistrict,
  onUpazila,
  districtLabel,
  upazilaLabel,
  districtPlaceholder = '— জেলা নির্বাচন করুন —',
  upazilaPlaceholder = '— উপজেলা / থানা নির্বাচন করুন —',
  disabled = false,
}: DistrictUpazilaFieldsProps) {
  const { t } = useLang();
  const upazilas = upazilasOf(district);
  const districtOptions =
    district && !BD_DISTRICTS.includes(district) ? [...BD_DISTRICTS, district] : BD_DISTRICTS;
  const upazilaOptions =
    upazila && !upazilas.includes(upazila) ? [...upazilas, upazila] : upazilas;
  return (
    <>
      <div>
        <label>{districtLabel}</label>
        <select value={district} disabled={disabled} onChange={(e) => onDistrict(e.target.value)}>
          <option value="">{t(districtPlaceholder)}</option>
          {districtOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label>{upazilaLabel}</label>
        <select
          value={upazila}
          onChange={(e) => onUpazila(e.target.value)}
          disabled={disabled || !district}
        >
          <option value="">{district ? t(upazilaPlaceholder) : t('আগে জেলা নির্বাচন করুন')}</option>
          {upazilaOptions.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
