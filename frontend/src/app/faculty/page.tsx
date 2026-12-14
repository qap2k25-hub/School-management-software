'use client';

// Public teachers page (শিক্ষকবৃন্দ) in the new green-gold template
// design (preview v76): one card per teacher from the DB
// (publicInfo.teachers), circular photo on the left (initial-letter
// fallback), name + role pill and two information lines visible
// (department/subject, designation); tapping a card expands the rest,
// including শিক্ষাগত যোগ্যতা and the mobile with a WhatsApp link.
// Shown in the new design regardless of the homepage template — it is
// a new route with no classic counterpart.
import { useState } from 'react';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { phoneDisplayBn, waHref } from '@/lib/utils';
import NewHeader, { NewFooter, useOnDivisions } from '@/components/template/NewHeader';

export default function FacultyPage() {
  const info = usePublicInfo();
  const { multi } = useOnDivisions();
  const [open, setOpen] = useState<number | null>(null);
  const teachers = info?.teachers || [];

  return (
    <div className="nt-page">
      <NewHeader active="faculty" />
      <main className="nt-sec">
        <div className="nt-eyebrow">শিক্ষকবৃন্দ</div>
        <h3 className="nt-sec-title">আমাদের শিক্ষকবৃন্দ</h3>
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
              return (
                <article
                  key={i}
                  className={'nt-tcard' + (isOpen ? ' open' : '')}
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                >
                  {t.photo ? (
                    <img src={t.photo} alt={t.name} className="nt-tphoto" />
                  ) : (
                    <span className="nt-tphoto nt-avatar-fallback" aria-hidden="true">
                      {t.name.trim().charAt(0)}
                    </span>
                  )}
                  <div className="nt-tinfo">
                    <h4>{t.name}</h4>
                    {t.designation ? <span className="nt-trole">{t.designation}</span> : null}
                    {dept ? (
                      <p className="nt-tsub">
                        <b>বিষয় / দায়িত্ব:</b> {dept}
                      </p>
                    ) : null}
                    {t.designation ? (
                      <p className="nt-tsub">
                        <b>পদবি:</b> {t.designation}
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
      <NewFooter />
    </div>
  );
}
