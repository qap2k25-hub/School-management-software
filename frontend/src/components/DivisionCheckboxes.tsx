'use client';

// Division checkboxes for teacher/staff forms (Rakibul, 2026-12-13):
// only divisions switched ON in the owner panel are offered — an
// institution with one active division sees one checkbox. Fail-open:
// useDivisionSwitches reports all ON until the fetch succeeds (and
// forever if it fails), so the form never loses its choices.
//
// Edit safety: a division that is now OFF but already assigned to the
// person being edited still shows, marked "বন্ধ বিভাগ", so the
// assignment is never silently dropped on save and can be removed
// deliberately by unticking it.
import { ADMIN_DIVISIONS } from '@/lib/divisions';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { useLang } from '@/lib/i18n';

export function DivisionCheckboxes({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const { t } = useLang();
  const { switches } = useDivisionSwitches();
  const shown = ADMIN_DIVISIONS.filter((d) => switches[d.key] || value.includes(d.key));
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', paddingTop: 8 }}>
      {shown.map((d) => (
        <label
          key={d.key}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 400, margin: 0, minHeight: 32 }}
        >
          <input
            type="checkbox"
            style={{ width: 18, height: 18, minHeight: 0, flex: 'none', margin: 0, padding: 0 }}
            checked={value.includes(d.key)}
            onChange={(e) =>
              onChange(
                e.target.checked ? [...value, d.key] : value.filter((k) => k !== d.key),
              )
            }
          />
          <span>
            {t(d.label)}
            {!switches[d.key] ? <span className="muted"> ({t('বন্ধ বিভাগ')})</span> : null}
          </span>
        </label>
      ))}
    </div>
  );
}
