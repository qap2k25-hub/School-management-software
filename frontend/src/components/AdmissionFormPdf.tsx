'use client';

// Blank admission-form PDF download (approved Design 3 — navy-teal
// modern, admission-form-premium-3-navy-teal-modern-v6, 2026-12-22):
// a button plus a hidden A4 form (794×1123) rendered off-screen;
// tapping the button rasterises the form with html2canvas and saves
// it as a one-page A4 PDF via jsPDF (both loaded on demand). Every
// institution value comes from props (the DB publicInfo row) — name,
// slogan, address, phone, logo (header + faint watermark), session —
// so each institution's form carries only its own identity. The
// class/division lines can be pre-filled from the page the guardian
// is on; everything else stays blank for hand-writing.
import { useRef, useState } from 'react';
import type { PublicInfo } from '@/lib/api';
import { toBn } from '@/lib/utils';
import './batch10.css';

export interface AdmissionFormPdfProps {
  /** DB institution row; individual props below override it. */
  info?: PublicInfo | null;
  instituteName?: string;
  slogan?: string;
  address?: string;
  phone?: string;
  logoImage?: string;
  session?: string;
  /** Pre-filled on the "যে শ্রেণিতে ভর্তি হতে ইচ্ছুক" line. */
  className?: string;
  /** Division checkbox labels (default: the two madrasa divisions). */
  divisions?: string[];
  buttonLabel?: string;
  buttonClassName?: string;
  fileName?: string;
}

const DEFAULT_DIVISIONS = ['একাডেমিক/কিতাব', 'নাজেরা ও হিফজ'];

function Cb() {
  return <span className="afp-cb" aria-hidden="true" />;
}

function Line({ flex, value }: { flex?: number; value?: string }) {
  return (
    <span className="afp-f" style={flex ? { flex } : undefined}>
      <span className="afp-line">{value || ''}</span>
    </span>
  );
}

export default function AdmissionFormPdf({
  info,
  instituteName,
  slogan,
  address,
  phone,
  logoImage,
  session,
  className,
  divisions,
  buttonLabel,
  buttonClassName,
  fileName,
}: AdmissionFormPdfProps) {
  const formRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const name = (instituteName || info?.instituteName || '').trim();
  const sloganText = (slogan ?? info?.slogan ?? '').trim();
  const addressText = (address || info?.address || '').trim();
  const phoneText = (phone || info?.phone || '').trim();
  const logo = (logoImage ?? info?.logoImage ?? '').trim();
  const sessionText = (session || info?.session || '').trim();
  const divisionLabels =
    divisions && divisions.length ? divisions : DEFAULT_DIVISIONS;
  const initial = name ? name.charAt(0) : 'ق';

  const download = async () => {
    const el = formRef.current;
    if (!el || busy) return;
    setBusy(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');
      // Bengali webfont + logo must be painted before rasterising.
      try {
        await document.fonts.ready;
      } catch {
        /* older browser — proceed anyway */
      }
      await Promise.all(
        Array.from(el.querySelectorAll('img')).map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              }),
        ),
      );
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#fbfefe',
        logging: false,
        width: 794,
        height: 1123,
        windowWidth: 1200,
      });
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297);
      pdf.save(fileName || 'admission-form.pdf');
    } catch {
      // Generation failed (very old browser / blocked canvas): the
      // online admission form remains the fallback path.
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={buttonClassName || 'afp-btn'}
        onClick={download}
        disabled={busy}
      >
        {busy ? 'PDF তৈরি হচ্ছে…' : buttonLabel || 'PDF ডাউনলোড করুন'}
      </button>

      {/* Hidden A4 form — off-screen, never display:none (html2canvas
          needs it laid out at full 794×1123). */}
      <div className="afp-hidden" aria-hidden="true">
        <div className="afp-page" ref={formRef}>
          <div className="afp-wm">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" />
            ) : (
              <span className="afp-wm-initial">{initial}</span>
            )}
          </div>
          <div className="afp-frame">
            <span className="afp-corner afp-c1" />
            <span className="afp-corner afp-c2" />
            <span className="afp-corner afp-c3" />
            <span className="afp-corner afp-c4" />

            <div className="afp-header">
              <div className="afp-leftbox">
                <div className="afp-formno">ফরম নং: ................</div>
                {sessionText ? (
                  <div className="afp-session">সেশন: {toBn(sessionText)}</div>
                ) : null}
              </div>
              <div className="afp-headmid">
                <div className="afp-bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>
                <div className="afp-logo">
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt="" />
                  ) : (
                    <span className="afp-logo-initial">{initial}</span>
                  )}
                </div>
                <h1 className="afp-h1">{name}</h1>
                {sloganText ? <div className="afp-slogan">{sloganText}</div> : null}
                <div className="afp-addr">
                  {addressText}
                  {phoneText ? (
                    <>
                      <br />
                      মোবাইল: {phoneText}
                    </>
                  ) : null}
                </div>
              </div>
              <div className="afp-photo">
                শিক্ষার্থীর
                <br />
                পাসপোর্ট সাইজ
                <br />
                ছবি
              </div>
            </div>

            <div className="afp-titlebar">ভর্তি ফরম</div>

            <div className="afp-sec">
              <h2>১। ভর্তির তথ্য</h2>
              <div className="afp-row">
                <span className="afp-f">
                  বিভাগ:
                  {divisionLabels.map((d) => (
                    <span key={d} className="afp-opt">
                      <Cb />
                      {d}
                    </span>
                  ))}
                </span>
                <span className="afp-f" style={{ flex: 0.7 }}>
                  যে শ্রেণিতে ভর্তি হতে ইচ্ছুক:
                  <span className="afp-line">{className || ''}</span>
                </span>
              </div>
              <div className="afp-row">
                <span className="afp-f">
                  আবাসিকের ধরন:
                  <span className="afp-opt"><Cb />আবাসিক</span>
                  <span className="afp-opt"><Cb />অনাবাসিক</span>
                  <span className="afp-opt"><Cb />ডে-কেয়ার</span>
                </span>
                <span className="afp-f" style={{ flex: 0.7 }}>
                  ভর্তির তারিখ:
                  <span className="afp-line" />
                </span>
              </div>
            </div>

            <div className="afp-sec">
              <h2>২। শিক্ষার্থীর তথ্য</h2>
              <div className="afp-row">
                <span className="afp-f">নাম (বাংলা):</span>
                <Line />
              </div>
              <div className="afp-row">
                <span className="afp-f">নাম (ইংরেজি, বড় হাতের):</span>
                <Line />
                <span className="afp-f">নাম (আরবি):</span>
                <Line flex={0.8} />
              </div>
              <div className="afp-row">
                <span className="afp-f">জন্ম তারিখ:</span>
                <Line />
                <span className="afp-f">বয়স:</span>
                <Line flex={0.5} />
                <span className="afp-f">
                  লিঙ্গ:
                  <span className="afp-opt"><Cb />ছেলে</span>
                  <span className="afp-opt"><Cb />মেয়ে</span>
                </span>
                <span className="afp-f">রক্তের গ্রুপ:</span>
                <Line flex={0.6} />
              </div>
              <div className="afp-row">
                <span className="afp-f">জন্ম নিবন্ধন নং:</span>
                <Line />
                <span className="afp-f">জাতীয়তা:</span>
                <Line flex={0.6} />
                <span className="afp-f">ধর্ম:</span>
                <Line flex={0.5} />
              </div>
              <div className="afp-row">
                <span className="afp-f">পূর্বে অধ্যয়নরত প্রতিষ্ঠানের নাম:</span>
                <Line />
                <span className="afp-f">শ্রেণি:</span>
                <Line flex={0.5} />
              </div>
            </div>

            <div className="afp-sec">
              <h2>৩। পিতা-মাতা ও অভিভাবকের তথ্য</h2>
              <div className="afp-row">
                <span className="afp-f">পিতার নাম:</span>
                <Line />
                <span className="afp-f">পেশা:</span>
                <Line flex={0.7} />
                <span className="afp-f">মোবাইল:</span>
                <Line flex={0.8} />
              </div>
              <div className="afp-row">
                <span className="afp-f">পিতার এনআইডি নম্বর:</span>
                <Line />
              </div>
              <div className="afp-row">
                <span className="afp-f">মাতার নাম:</span>
                <Line />
                <span className="afp-f">পেশা:</span>
                <Line flex={0.7} />
                <span className="afp-f">মোবাইল:</span>
                <Line flex={0.8} />
              </div>
              <div className="afp-row">
                <span className="afp-f">অভিভাবকের নাম:</span>
                <Line />
                <span className="afp-f">সম্পর্ক:</span>
                <Line flex={0.7} />
                <span className="afp-f">মোবাইল (WhatsApp):</span>
                <Line flex={0.8} />
              </div>
            </div>

            <div className="afp-sec">
              <h2>৪। ঠিকানা</h2>
              <div className="afp-row">
                <span className="afp-f">স্থায়ী ঠিকানা: গ্রাম/মহল্লা:</span>
                <Line />
                <span className="afp-f">ডাকঘর:</span>
                <Line flex={0.7} />
                <span className="afp-f">উপজেলা:</span>
                <Line flex={0.7} />
                <span className="afp-f">জেলা:</span>
                <Line flex={0.7} />
              </div>
              <div className="afp-row">
                <span className="afp-f">অস্থায়ী ঠিকানা: গ্রাম/মহল্লা:</span>
                <Line />
                <span className="afp-f">ডাকঘর:</span>
                <Line flex={0.7} />
                <span className="afp-f">উপজেলা:</span>
                <Line flex={0.7} />
                <span className="afp-f">জেলা:</span>
                <Line flex={0.7} />
              </div>
            </div>

            <div className="afp-sec">
              <h2>৫। সংযুক্ত কাগজপত্র</h2>
              <div className="afp-docs">
                <span className="afp-opt"><Cb />জন্ম সনদের ফটোকপি</span>
                <span className="afp-opt"><Cb />পাসপোর্ট সাইজ ছবি (২ কপি)</span>
                <span className="afp-opt"><Cb />পিতা-মাতার জাতীয় পরিচয়পত্রের ফটোকপি</span>
                <span className="afp-opt"><Cb />পূর্ববর্তী প্রতিষ্ঠানের ছাড়পত্র</span>
              </div>
            </div>

            <div className="afp-sec">
              <h2>অঙ্গীকারনামা</h2>
              <p className="afp-decl">
                আমি অঙ্গীকার করছি যে, উপরে প্রদত্ত সকল তথ্য সঠিক। আমার সন্তান
                প্রতিষ্ঠানের সকল নিয়ম-কানুন মেনে চলবে এবং নির্ধারিত সময়ে মাসিক
                বেতন ও অন্যান্য ফি পরিশোধ করব ইনশাআল্লাহ। কোনো তথ্য ভুল প্রমাণিত
                হলে প্রতিষ্ঠান কর্তৃপক্ষের সিদ্ধান্তই চূড়ান্ত বলে গণ্য হবে।
              </p>
              <div className="afp-sign">
                <div>অভিভাবকের স্বাক্ষর</div>
                <div>শিক্ষার্থীর স্বাক্ষর</div>
                <div>তারিখ</div>
              </div>
            </div>

            <div className="afp-office">
              <h2>অফিসের জন্য (শুধুমাত্র কর্তৃপক্ষ পূরণ করবেন)</h2>
              <div className="afp-row">
                <span className="afp-f">ফরম জমার তারিখ:</span>
                <Line />
                <span className="afp-f">ভর্তি ফি:</span>
                <Line />
                <span className="afp-f">মাসিক বেতন:</span>
                <Line />
                <span className="afp-f">রশিদ নং:</span>
                <Line />
              </div>
              <div className="afp-row">
                <span className="afp-f">ভর্তি পরীক্ষায় প্রাপ্ত নম্বর:</span>
                <Line />
                <span className="afp-f">যে শ্রেণিতে ভর্তি করা হলো:</span>
                <Line />
              </div>
              <div className="afp-row afp-row-sign">
                <span className="afp-f">গ্রহণকারীর স্বাক্ষর:</span>
                <Line />
                <span className="afp-f">প্রিন্সিপালের স্বাক্ষর ও সিল:</span>
                <Line />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
