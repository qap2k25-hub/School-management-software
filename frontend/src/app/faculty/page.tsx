'use client';

// Public teachers page (শিক্ষকবৃন্দ) in the new green-gold template
// design (preview v76): one card per teacher from the DB
// (publicInfo.teachers), circular photo on the left (initial-letter
// fallback), name + role pill and two information lines visible
// (department/subject, designation); tapping a card expands the rest,
// including শিক্ষাগত যোগ্যতা and the mobile with a WhatsApp link.
// Shown in the new design regardless of the homepage template — it is
// a new route with no classic counterpart.
import { useEffect, useState } from 'react';
import { api, type PublicDirector } from '@/lib/api';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { phoneDisplayBn, waHref } from '@/lib/utils';
import NewHeader, { NewFooter, useOnDivisions } from '@/components/template/NewHeader';
import Reveal from '@/components/template/Reveal';
import { LocationSection, StudentsSection } from '@/components/SharedHomeSections';

export default function FacultyPage() {
  const info = usePublicInfo();
  const { multi } = useOnDivisions();
  const [open, setOpen] = useState<number | null>(null);
  const [directors, setDirectors] = useState<PublicDirector[]>([]);
  useEffect(() => {
    let cancelled = false;
    api.publicDirectors().then((r) => {
      if (!cancelled && r.ok) setDirectors(r.data);
    });
    return () => { cancelled = true; };
  }, []);
  // Directors first (v76 list starts with the founder), then teachers;
  // a person in both lists appears once, with merged information.
  const rawTeachers = info?.teachers || [];
  const teachers = [
    ...directors.map((d) => {
      const match = rawTeachers.find((t) => t.name.trim() === d.name.trim() || (t.nameBn || '').trim() === d.name.trim());
      return {
        name: d.name,
        nameBn: match?.nameBn || '',
        classes: match?.classes || [],
        designation: d.role,
        department: match?.department || '',
        photo: d.photo || match?.photo || '',
        qualifications: d.qualifications || match?.qualifications || '',
        mobile: d.mobile || match?.mobile || '',
      };
    }),
    ...rawTeachers
      .filter((t) => !directors.some((d) => d.name.trim() === t.name.trim() || d.name.trim() === (t.nameBn || '').trim()))
      .map((t) => ({ ...t, designation: t.designation || 'শিক্ষক' })),
  ];

  return (
    <div className="nt-page">
      <Reveal />
      <NewHeader active="faculty" />
      <main className="nt-sec">
        <div className="nt-eyebrow">শিক্ষকবৃন্দ</div>
        <h3 className="nt-sec-title">আমাদের শিক্ষকবৃন্দ</h3>
        <p className="nt-detail-lead">অভিজ্ঞ ও যত্নশীল শিক্ষকমণ্ডলী শিক্ষার্থীদের পাঠদান করেন।</p>
        {info === null ? (
          <p className="nt-muted" aria-busy="true">লোড হচ্ছে…</p>
        ) : teachers.length === 0 ? (
          <p className="nt-muted">শিক্ষকদের তথ্য শীঘ্রই যোগ করা হবে।</p>
        ) : (
          <div className="nt-tcards">
            {teachers.map((t, i) => {
              const isOpen = open === i;
              const wa = waHref(t.mobile);
              // Two visible info lines: department/subject + designation.
              // Single-division sites never show the word বিভাগ.
              const dept = multi
                ? t.department
                : (t.department || '').replace(/\s*বিভাগ\s*/g, ' ').trim();
              const displayName = (t.nameBn || '').trim() || t.name;
              const CLASS_BN: Record<string, string> = {
                Play: 'প্লে', Nursery: 'নার্সারি', One: 'প্রথম শ্রেণি', Two: 'দ্বিতীয় শ্রেণি',
                Three: 'তৃতীয় শ্রেণি', Four: 'চতুর্থ শ্রেণি', Five: 'পঞ্চম শ্রেণি',
                Six: 'ষষ্ঠ শ্রেণি', Seven: 'সপ্তম শ্রেণি', Eight: 'অষ্টম শ্রেণি',
                Nine: 'নবম শ্রেণি', Ten: 'দশম শ্রেণি',
              };
              const classLine = (t.classes || []).map((c) => CLASS_BN[c] || c).join(', ');
              return (
                <article
                  key={i}
                  className={'nt-tcard' + (isOpen ? ' open' : '')}
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                >
                  {t.photo ? (
                    <img src={t.photo} alt={displayName} className="nt-tphoto" />
                  ) : (
                    <span className="nt-tphoto nt-avatar-fallback" aria-hidden="true">
                      {displayName.trim().charAt(0)}
                    </span>
                  )}
                  <div className="nt-tinfo">
                    <h4>{displayName}</h4>
                    {t.designation ? <span className="nt-trole">{t.designation}</span> : null}
                    {dept ? (
                      <p className="nt-tsub">
                        <b>বিষয়:</b> {dept}
                      </p>
                    ) : null}
                    {classLine ? (
                      <p className="nt-tsub">
                        <b>শ্রেণি:</b> {classLine}
                      </p>
                    ) : null}

                    {isOpen && (
                      <div className="nt-tdetails">
                        {t.qualifications ? (
                          <p>
                            <b>শিক্ষাগত যোগ্যতা:</b>
                            {t.qualifications.split(/\n+/).map((line, j) => (
                              <span key={j} className="nt-tqual-line">{line}</span>
                            ))}
                          </p>
                        ) : null}
                        {t.mobile ? (
                          <p>
                            <b>মোবাইল:</b>{' '}
                            {wa ? (
                              <a
                                href={wa}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {phoneDisplayBn(t.mobile)} (WhatsApp)
                              </a>
                            ) : (
                              phoneDisplayBn(t.mobile)
                            )}
                          </p>
                        ) : null}
                        {!t.qualifications && !t.mobile ? (
                          <p className="nt-muted">আরও তথ্য শীঘ্রই যোগ করা হবে।</p>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <span className="nt-tchev" aria-hidden="true">▾</span>
                </article>
              );
            })}
          </div>
        )}
      </main>
      {/* Page end (2026-12-22): students' words, then location
          last — the homepage's same sections/data. Each hides
          itself when its DB data is empty. */}
      <StudentsSection />
      <LocationSection />
      <NewFooter />
    </div>
  );
}
