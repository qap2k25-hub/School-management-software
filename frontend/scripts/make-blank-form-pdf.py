#!/usr/bin/env python3
"""REAL blank paper admission form (খালি ফরম) — 2-page printable PDF.

LOCAL-ONLY generator. It does NOT run at build time: Vercel's build
Python is PEP 668 externally-managed, so a build-time `pip install`
of PyMuPDF fails and breaks the whole frontend build (seen 2026-12-08).
Instead the finished PDF is committed as base64 text and decoded by a
pure-Node prebuild step (no pip, no network):

  1. Regenerate the PDF locally (this script):
       python3 frontend/scripts/make-blank-form-pdf.py --out /tmp/blank-form-final.pdf
  2. Re-encode it into the committed base64 source:
       python3 -c "import base64; open('frontend/scripts/admission-blank-form.pdf.b64','w').write(base64.b64encode(open('/tmp/blank-form-final.pdf','rb').read()).decode())"
  3. Commit the updated .b64 file (text — push-files handles it).
  The frontend `prebuild` (node scripts/decode-blank-form-pdf.mjs)
  decodes it into frontend/public/admission-blank-form.pdf at build time.

Layout mirrors the approved demo (media/blank-form-new-demo.png, p1/p2):
  p1 = header + class/division boxes + 1. শিক্ষার্থীর তথ্য
       + 2. পিতা-মাতা ও অভিভাবক (items ২-৩)
  p2 = ৪। অভিভাবক (top of page 2) + 3. আচরণ ও দক্ষতা
       + 4. ঠিকানা ও কাগজপত্র + অঙ্গীকার + signatures
       + (অফিস কর্তৃক পূরণীয়)
  NO payment section, NO mobile-number table (removed 2026-12-08,
  user order). NO "শাখা : ☐ মাদরাসা ☐ স্কুল" line in section ১
  (removed 2026-12-08, user red-mark — blank form ONLY; the online
  form keeps its শাখা radio). Signatures side by side: অভিভাবকের
  স্বাক্ষর left, শিক্ষার্থীর স্বাক্ষর right. Header address:
  "শিবপুর, আটঘরিয়া, পাবনা" (no গুরুবাসী). B&W-safe: black text/lines
  + light gray fills only (the user prints in black and white).

Rendering: PyMuPDF Story + Nikosh via HarfBuzz — the ONLY way Bengali
conjuncts shape correctly (see ~/AGENTS.md: insert_text breaks them).
Story quirks found by probing (2026-12-08) — read before touching layout:
  - border-radius is NOT honoured (pill renders as a black rectangle —
    accepted, still reads as a title badge).
  - inline `style="width:…"` is IGNORED; widths must come from
    stylesheet classes (generated here as .wNNN rules).
  - an inline-block <span> with a width wraps to its own line, so
    dotted write-in lines are TABLE cells, never spans.
  - a table cell with no explicit width collapses, so EVERY dots cell
    gets an explicit width class; widths are computed from TRUE label
    widths measured by rendering the labels in a throwaway Story and
    reading the span bboxes (Font.text_length does NOT shape Bengali
    and overestimates by up to 80pt — never use it).
  - NEVER table-layout: fixed (collapses the first column).
Each page is rendered as its own one-page Story; the script FAILS
loudly if either page overflows to 2 pages. A faded QAP logo
watermark (13%, like the demo) is stamped UNDER the text of each page.
Legal size (612x1008pt) — same as the old paper form and the demo.

Deps (bootstrapped below if missing): pymupdf, pillow.
Font: Nikosh, embedded as base64 in nikosh_b64.py (same directory).
Logo: frontend/public/qap-logo.png (in the repo).
"""
import os
import subprocess
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.dirname(SCRIPT_DIR)


def _ensure_deps():
    try:
        import pymupdf  # noqa: F401
        import PIL  # noqa: F401
        return
    except ImportError:
        # Vercel's build Python is PEP 668 externally-managed, so a plain
        # `pip install` fails with "externally-managed-environment" and
        # breaks the whole frontend build (seen 2026-12-08, preview
        # dpl_DyXaRsu3PAiquwkk5yGbZBhSAqjo). --break-system-packages is
        # the documented override for a build-time venv-less install.
        subprocess.check_call(
            [sys.executable, "-m", "pip", "install", "--break-system-packages",
             "-q", "pymupdf", "pillow"])
        import pymupdf  # noqa: F401
        import PIL  # noqa: F401


_ensure_deps()

import base64
import tempfile

import pymupdf
from PIL import Image

sys.path.insert(0, SCRIPT_DIR)
from nikosh_b64 import NIKOSH_B64_PARTS  # noqa: E402

LOGO_SRC = os.path.join(FRONTEND_DIR, "public", "qap-logo.png")
OUT_DEFAULT = os.path.join(FRONTEND_DIR, "public", "admission-blank-form.pdf")

PAGE_W, PAGE_H = 612, 1008  # legal
MX = 31  # side margins (pt) — content width 550pt, like the demo
TOP, BOTTOM = 28, 28
CW = PAGE_W - 2 * MX

BODY = 13
LAB_PAD = 6  # padding-right (pt) after each label cell

CSS_BASE = """
@font-face { font-family: Nikosh; src: url(Nikosh.ttf); }
body { font-family: Nikosh; font-size: 13pt; color: #000; line-height: 1.3; }
p { margin: 0; }
.fl { margin: 0 0 11pt; }
.band { background: #eee; border: 1pt solid #bbb; text-align: center;
        padding: 5pt 0; font-size: 15pt; font-weight: bold; margin: 0 0 11pt; }
.secttl { font-weight: bold; margin: 0 0 11pt; }
table { border-collapse: collapse; }
td { vertical-align: top; }
.ctr { text-align: center; }
.rgt { text-align: right; }
.gry { color: #666; }
.lab { white-space: nowrap; padding-right: 6pt; }
.labcell { white-space: nowrap; padding: 0; }
.dots { border-bottom: 1pt dotted #000; }
.pillcell { background: #000; color: #fff; font-weight: bold; font-size: 14pt;
            text-align: center; padding: 6pt 10pt; }
.datecell { border: 1pt solid #000; text-align: center; padding: 5pt 2pt; font-size: 12pt; }
.boxcell { border: 1pt solid #000; padding: 6pt; font-size: 12pt; }
.sigcell { border-top: 1.5pt solid #000; text-align: center; padding-top: 4pt; font-size: 12pt; }
"""

# ---------------------------------------------------------------- helpers
_ARCH = None


def archive():
    """Temp dir holding Nikosh.ttf + the logo, for Story resource lookup."""
    global _ARCH
    if _ARCH is not None:
        return _ARCH
    tmp = tempfile.mkdtemp(prefix="qap-blank-form-")
    with open(os.path.join(tmp, "Nikosh.ttf"), "wb") as f:
        f.write(base64.b64decode("".join(NIKOSH_B64_PARTS)))
    import shutil
    shutil.copy(LOGO_SRC, os.path.join(tmp, "qap-logo.png"))
    _ARCH = pymupdf.Archive(tmp)
    return _ARCH


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;")
             .replace(">", "&gt;"))


def measure_labels(labels):
    """TRUE (HarfBuzz-shaped) widths in pt for a list of label strings.

    Renders each label alone in a throwaway one-page Story and reads the
    line's span bboxes. One story per label (a shared story miscounts
    lines when fallback glyphs split a paragraph)."""
    css = ("@font-face { font-family: Nikosh; src: url(Nikosh.ttf); } "
           "body { font-family: Nikosh; font-size: 13pt; }")
    out = {}
    for s in labels:
        html = f"<html><body><p>{esc(s)}</p></body></html>"
        story = pymupdf.Story(html, css, archive=archive())
        writer = pymupdf.DocumentWriter("/tmp/_measure.pdf")

        def rectfn(_rn, _filled):
            return (pymupdf.Rect(0, 0, 612, 200),
                    pymupdf.Rect(0, 0, 2000, 200),
                    pymupdf.Matrix(1, 1))

        story.write(writer, rectfn)
        writer.close()
        d = pymupdf.open("/tmp/_measure.pdf")
        dd = d[0].get_text("dict")
        spans = [sp for b in dd["blocks"]
                 for line in b.get("lines", []) for sp in line["spans"]]
        if not spans:
            raise SystemExit(f"measure: no spans for label {s!r}")
        x0 = min(sp["bbox"][0] for sp in spans)
        x1 = max(sp["bbox"][2] for sp in spans)
        d.close()
        out[s] = x1 - x0
    return out


# Width classes: every explicit width goes through the stylesheet
# (inline style widths are ignored by Story).
_WIDTHS = set()


def wcls(w):
    """Stylesheet class for an explicit width (pt, rounded)."""
    n = max(8, int(round(w)))
    _WIDTHS.add(n)
    return f"w{n}"


def css():
    rules = [f".w{n} {{ width: {n}pt; }}" for n in sorted(_WIDTHS)]
    return CSS_BASE + "\n" + "\n".join(rules) + "\n"


def fline(items, total=CW, widths=None):
    """One dotted write-in line as a 100%-width borderless table.
    items: [(label, dots_width_pt or None for fill-to-end)].
    Label widths come from the measured global W (measure_labels); the
    fill shares the remaining width minus a 6pt safety margin. Returns
    table HTML."""
    if widths is None:
        widths = W
    cells = []
    fixed = sum(w for _, w in items if w is not None)
    nfill = sum(1 for _, w in items if w is None)
    lab_total = sum(widths[lab] + LAB_PAD for lab, _ in items)
    # 16pt safety: the first cell in a Story table renders ~13-14pt
    # wider than its width class (probe4, 2026-12-08), which otherwise
    # pushes the fill dots ~10pt past the right margin.
    rest = total - lab_total - fixed - 16
    fill = max(rest // nfill, 18) if nfill else 0
    for lab, dw in items:
        # Label cells get an EXPLICIT measured width (text width + 6pt
        # gap): a width-less label cell absorbs the table's slack and
        # balloons (the "বয়স :" cell grew to 204pt), pushing the dots
        # far right. Only the fill-dots cell is width-less.
        cells.append(
            f'<td class="labcell {wcls(widths[lab] + LAB_PAD)}">'
            f'{esc(lab)}</td>')
        if dw == 0:
            continue  # no dots after this label (e.g. ":-" before "(অংকে)")
        w = fill if dw is None else dw
        cells.append(f'<td class="dots {wcls(w)}">&nbsp;</td>')
    return ('<table class="fl" style="width:100%;"><tr>'
            + "".join(cells) + "</tr></table>")


def cbox(label):
    """☐ + label, kept together with a non-breaking space."""
    return f"☐&nbsp;{esc(label)}"


def band(num, title):
    return f'<div class="band">{esc(num)}। {esc(title)}</div>'


def gap(h):
    """Vertical spacer (a zero-width block with a bottom margin)."""
    return f'<div style="margin: 0 0 {h}pt;"></div>'


def render_one_page(html, path, css_text):
    """Render html as exactly ONE legal page; fail loudly on overflow."""
    story = pymupdf.Story(html, css_text, archive=archive())
    writer = pymupdf.DocumentWriter(path)

    def rectfn(_rect_num, _filled):
        return (pymupdf.Rect(0, 0, PAGE_W, PAGE_H),
                pymupdf.Rect(MX, TOP, PAGE_W - MX, PAGE_H - BOTTOM),
                pymupdf.Matrix(1, 1))

    story.write(writer, rectfn)
    writer.close()
    d = pymupdf.open(path)
    n = d.page_count
    d.close()
    if n != 1:
        raise SystemExit(f"blank form page overflowed to {n} pages: {path}")
    return path


def faded_logo(path):
    """QAP logo faded to 13% (like the demo watermark), as a PNG path."""
    logo = Image.open(LOGO_SRC).convert("L")
    wm = logo.point(lambda g: int(255 - (255 - g) * 0.13)).convert("RGB")
    wm.save(path)
    return path


# ---------------------------------------------------------------- labels
# Every label that appears in an fline() call, for width measurement.
LABELS = [
    "⊙ বাংলায় *:", "⊙ ইংরেজীতে * (বড় হাতের অক্ষরে) :", "⊙ আরবীতে :",
    "জন্ম তারিখ (জন্মসনদ অনুযায়ী):-", "(অংকে)", "(কথায়)",
    "বয়স :", "লিঙ্গ :", "বর্তমান প্রতিষ্ঠানের নাম :",
    "রক্তের গ্রুপ :", "জাতীয়তা :", "ধর্ম :",
    "পেশা :", "মোবাইল* :", "হোয়াটসঅ্যাপ :", "মোবাইল :",
    "নাম (বাংলা) :", "সম্পর্ক :",
    "স্থায়ী ঠিকানা :", "গ্রাম/এলাকা", "পোস্ট কোড",
    "উপজেলা/থানা", "জেলা",
    "SL No",
    "ফরম জমা নেওয়ার তারিখ :", "/", "/ ২০", "ঈসায়ী",
]

W = None  # label widths, filled in build()


# ---------------------------------------------------------------- page 1
def header_html():
    return f"""
<table style="width:100%;"><tr>
<td style="width:72pt;"><img src="qap-logo.png" style="width:72pt;"></td>
<td class="ctr">
<p style="font-size:21pt; font-weight:bold;">Quest Academy, Pabna (QAP)</p>
<p style="font-size:20pt; font-weight:bold;">অনুসন্ধানী শিক্ষালয়, পাবনা</p>
<p style="font-size:14pt;">শিবপুর, আটঘরিয়া, পাবনা</p>
<p style="font-size:14pt;">স্থাপিত : ২০২৫ ঈসায়ী</p>
</td>
<td style="width:82pt;">
<table style="width:82pt;"><tr><td class="boxcell ctr" style="height:96pt;">
<p style="font-size:14pt; font-weight:bold; margin-top:26pt;">ছবি</p>
<p style="font-size:11pt;">(পাসপোর্ট সাইজ)</p>
</td></tr></table>
</td>
</tr></table>
<table style="width:100%; margin: 8pt 0 4pt;"><tr>
<td class="{wcls(550 - (W['SL No'] + LAB_PAD) - 90 - 17)}">&nbsp;</td>
<td class="labcell {wcls(W['SL No'] + LAB_PAD)}">SL No</td>
<td class="dots {wcls(90)}">&nbsp;</td>
</tr></table>
<div style="border-top:1.5pt solid #000; margin: 0 0 10pt;"></div>
<table style="width:100%;"><tr>
<td class="pillcell">ভর্তির আবেদন ফরম</td>
<td class="{wcls(10)}">&nbsp;</td>
<td class="datecell {wcls(64)}" style="font-weight:bold;">তারিখ:</td>
<td class="datecell gry {wcls(56)}">দিন</td>
<td class="datecell gry {wcls(56)}">মাস</td>
<td class="datecell gry {wcls(60)}">বছর</td>
<td class="datecell gry {wcls(72)}">ঈসায়ী</td>
</tr></table>
"""


def top_row_html():
    return f"""
<table style="width:100%; margin: 12pt 0 4pt;"><tr>
<td><b>যে শ্রেণিতে ভর্তি হতে ইচ্ছুক :</b></td>
<td class="rgt"><b>যে বিভাগে ভর্তি হতে ইচ্ছুক :</b></td>
</tr></table>
<table style="width:100%;"><tr>
<td class="boxcell {wcls(182)}">
<table><tr>
<td class="gry {wcls(44)}" style="text-align:center;">শ্রেণি</td>
<td>☐&nbsp;মাদরাসা&nbsp;&nbsp;☐&nbsp;বিজ্ঞান<br>☐&nbsp;জেনারেল&nbsp;&nbsp;☐&nbsp;সাধারণ</td>
</tr></table>
</td>
<td class="{wcls(10)}">&nbsp;</td>
<td class="boxcell {wcls(106)}">
<p>ভর্তির ক্রমিক নং :</p>
<div class="dots {wcls(96)}" style="height:12pt; margin-top:12pt;">&nbsp;</div>
</td>
<td class="{wcls(10)}">&nbsp;</td>
<td class="boxcell">
☐&nbsp;আধুনিক মাদরাসা&nbsp;&nbsp;☐&nbsp;আদর্শ কোচিং<br>
☐&nbsp;কুরআন প্রশিক্ষণ&nbsp;&nbsp;☐&nbsp;কম্পিউটার প্রশিক্ষণ
</td>
</tr></table>
"""


def name_lines():
    out = []
    for lab in ["⊙ বাংলায় *:", "⊙ ইংরেজীতে * (বড় হাতের অক্ষরে) :",
                "⊙ আরবীতে :"]:
        out.append(fline([(lab, None)]))
    return "".join(out)


def section1_html():
    h = [band("১", "শিক্ষার্থীর তথ্য"), gap(4)]
    h.append('<p class="secttl">১। ছাত্র/ছাত্রীর পূর্ণাঙ্গ নাম (স্পষ্টাক্ষরে)-</p>')
    h.append(name_lines())
    h.append(fline([("জন্ম তারিখ (জন্মসনদ অনুযায়ী):-", 0),
                    ("(অংকে)", 88), ("(কথায়)", None)]))
    h.append(
        '<table class="fl" style="width:100%;"><tr>'
        f'<td class="labcell {wcls(W["বয়স :"] + LAB_PAD)}">বয়স :</td>'
        f'<td class="dots {wcls(84)}">&nbsp;</td>'
        f'<td class="labcell {wcls(W["লিঙ্গ :"] + LAB_PAD)}">লিঙ্গ :</td>'
        f'<td class="{wcls(550 - (W["বয়স :"] + LAB_PAD) - 84 - (W["লিঙ্গ :"] + LAB_PAD) - 2)}">'
        f'{cbox("ছেলে")}&nbsp;&nbsp;&nbsp;{cbox("মেয়ে")}</td>'
        "</tr></table>")
    # NO শাখা line here (removed 2026-12-08, user red-mark — blank form only).
    h.append(fline([("বর্তমান প্রতিষ্ঠানের নাম :", None)]))
    h.append(fline([("রক্তের গ্রুপ :", 70), ("জাতীয়তা :", 100),
                    ("ধর্ম :", None)]))
    return "".join(h)


def name_block(title):
    h = [f'<p class="secttl">{esc(title)}</p>']
    h.append(name_lines())
    return "".join(h)


def section2_html():
    h = [band("২", "পিতা-মাতা ও অভিভাবক"), gap(4)]
    h.append(name_block("২। পিতার নাম (স্পষ্টাক্ষরে)-"))
    h.append(fline([("পেশা :", 95), ("মোবাইল* :", 105),
                    ("হোয়াটসঅ্যাপ :", None)]))
    h.append(name_block("৩। মাতার নাম (স্পষ্টাক্ষরে)-"))
    h.append(fline([("পেশা :", 120), ("মোবাইল :", None)]))
    return "".join(h)


def page1_html():
    return ("<html><body>"
            + header_html() + gap(10) + top_row_html() + gap(16)
            + section1_html() + gap(16) + section2_html()
            + "</body></html>")


# ---------------------------------------------------------------- page 2
BEHAVIOR = [
    ("১। দৈনিক কত সময় মোবাইল ব্যবহার করে?", ["কম", "মাঝারি", "খুব বেশি"]),
    ("২। সাধারণ আচরণ কেমন?", ["অনেক ভালো", "মোটামুটি", "ভালো নয়"]),
    ("৩। পিতা-মাতার কথা শোনে?", ["সবসময়", "মাঝে মাঝে", "শোনে না"]),
    ("৪। পড়ালেখায় আগ্রহ আছে?", ["খুব আগ্রহী", "মোটামুটি", "কম আগ্রহী"]),
    ("৫। ধর্মীয় আগ্রহ আছে?", ["খুব আগ্রহী", "মোটামুটি", "কম আগ্রহী"]),
]


def guardian_html():
    h = ['<p class="secttl">৪। অভিভাবক (যদি প্রয়োজন) :</p>']
    h.append(fline([("নাম (বাংলা) :", 140), ("সম্পর্ক :", 80),
                    ("মোবাইল :", None)]))
    return "".join(h)


def section3_html():
    h = [band("৩", "আচরণ ও দক্ষতা"), gap(2)]
    for q, opts in BEHAVIOR:
        opt_html = "&nbsp;&nbsp;&nbsp;".join(cbox(o) for o in opts)
        h.append(f'<p class="fl">{esc(q)}&nbsp;&nbsp;{opt_html}</p>')
    return "".join(h)


def section4_html():
    h = [band("৪", "ঠিকানা ও কাগজপত্র"), gap(2)]
    h.append(fline([("স্থায়ী ঠিকানা :", 0), ("গ্রাম/এলাকা", None),
                    ("পোস্ট কোড", None)]))
    h.append(fline([("উপজেলা/থানা", None), ("জেলা", None)]))
    h.append(
        '<p class="fl"><b>বর্তমান ঠিকানা :</b>&nbsp;&nbsp;'
        + cbox("স্থায়ী ঠিকানার মতোই") + "</p>")
    h.append(fline([("গ্রাম/এলাকা", None), ("পোস্ট কোড", None)]))
    h.append(fline([("উপজেলা/থানা", None), ("জেলা", None)]))
    h.append(
        '<p class="fl"><b>কাগজপত্র :</b>&nbsp;&nbsp;'
        + cbox("জন্মনিবন্ধন সনদের ফটোকপি")
        + "&nbsp;&nbsp;&nbsp;&nbsp;" + cbox("শিক্ষার্থীর পাসপোর্ট সাইজ ছবি")
        + "</p>")
    return "".join(h)


ANGIKAR = ("আমি এই মর্মে অঙ্গীকার করিতেছি যে, আবেদন পত্রে উল্লিখিত সমস্ত বিবরণ সত্য এবং "
           "আরও ঘোষণা করিতেছি যে, এই প্রতিষ্ঠানে অধ্যয়নকালে আমি প্রতিষ্ঠানের সমস্ত আইন কানুন "
           "মানিয়া চলিব। QAP বা রাষ্ট্রীয় স্বার্থ বিরোধী কোন কার্যকলাপে অংশগ্রহণ করিব না। "
           "আমার প্রদত্ত তথ্য অসত্য প্রমাণিত হইলে কর্তৃপক্ষের যে কোন সিদ্ধান্ত মানিয়া লইতে "
           "বাধ্য থাকিব।")


def angikar_html():
    return f"""
<table style="width:100%;"><tr>
<td class="{wcls(86)}" style="vertical-align:top;">
<table><tr><td class="pillcell" style="font-size:12pt;">অঙ্গীকার:</td></tr></table>
</td>
<td class="{wcls(10)}">&nbsp;</td>
<td style="font-size:12pt; line-height:1.5;">{esc(ANGIKAR)}</td>
</tr></table>
"""


def signatures_html():
    return f"""
<p class="rgt" style="margin: 14pt 0 26pt;"><b>বিনীত নিবেদক-</b></p>
<table style="width:100%;"><tr>
<td class="sigcell {wcls(140)}">অভিভাবকের স্বাক্ষর</td>
<td>&nbsp;</td>
<td class="sigcell {wcls(140)}">শিক্ষার্থীর স্বাক্ষর</td>
</tr></table>
"""


def office_html():
    return f"""
<div style="border-top:1.5pt solid #000; margin: 22pt 0 8pt;"></div>
<p class="ctr" style="font-weight:bold; font-size:15pt; margin: 0 0 12pt;">(অফিস কর্তৃক পূরণীয়)</p>
<p class="fl"><b>সংযুক্ত কাগজপত্র :</b>&nbsp;&nbsp;☐&nbsp;পাসপোর্ট সাইজের ছবি ২ কপি
&nbsp;&nbsp;&nbsp;&nbsp;☐&nbsp;জন্মসনদ</p>
<table style="width:100%;"><tr>
<td class="{wcls(550 - (W['ফরম জমা নেওয়ার তারিখ :'] + LAB_PAD) - 52 - (W['/'] + LAB_PAD) - 52 - (W['/ ২০'] + LAB_PAD) - 52 - (W['ঈসায়ী'] + LAB_PAD) - 17)}">&nbsp;</td>
<td class="labcell {wcls(W['ফরম জমা নেওয়ার তারিখ :'] + LAB_PAD)}">ফরম জমা নেওয়ার তারিখ :</td>
<td class="dots {wcls(52)}">&nbsp;</td><td class="labcell {wcls(W['/'] + LAB_PAD)}">/</td>
<td class="dots {wcls(52)}">&nbsp;</td><td class="labcell {wcls(W['/ ২০'] + LAB_PAD)}">/ ২০</td>
<td class="dots {wcls(52)}">&nbsp;</td><td class="labcell {wcls(W['ঈসায়ী'] + LAB_PAD)}">ঈসায়ী</td>
</tr></table>
<table style="width:100%; margin-top:26pt;"><tr>
<td class="sigcell {wcls(130)}">আবেদনকারীর স্বাক্ষর</td>
<td>&nbsp;</td>
<td class="sigcell {wcls(140)}">মহা-পরিচালকের স্বাক্ষর</td>
</tr></table>
"""


def page2_html():
    return ("<html><body>"
            + guardian_html() + gap(14)
            + section3_html() + gap(14)
            + section4_html() + gap(14)
            + angikar_html() + gap(10)
            + signatures_html() + gap(6)
            + office_html()
            + "</body></html>")


# ---------------------------------------------------------------- build
def build(out_path):
    global W
    W = measure_labels(LABELS)
    # Build both pages' HTML first (collects every .wNNN class), then
    # render with the complete stylesheet.
    html1 = page1_html()
    html2 = page2_html()
    css_text = css()
    print(f"label widths measured ({len(W)}), "
          f"width classes: {len(_WIDTHS)}")

    tmp = tempfile.mkdtemp(prefix="qap-blank-form-")
    p1 = render_one_page(html1, os.path.join(tmp, "p1.pdf"), css_text)
    p2 = render_one_page(html2, os.path.join(tmp, "p2.pdf"), css_text)
    wm = faded_logo(os.path.join(tmp, "watermark.png"))

    final = pymupdf.open()
    wm_side = 346  # 720px @150dpi, like the demo
    wx = (PAGE_W - wm_side) / 2
    wy = (PAGE_H - wm_side) / 2
    for src_path in (p1, p2):
        src = pymupdf.open(src_path)
        pg = final.new_page(width=PAGE_W, height=PAGE_H)
        # Watermark FIRST, then the page content on top (like the demo).
        pg.insert_image(pymupdf.Rect(wx, wy, wx + wm_side, wy + wm_side),
                        filename=wm)
        pg.show_pdf_page(pg.rect, src, 0)
        src.close()
    # Subset the embedded Nikosh font to the glyphs actually used: the
    # font is embedded once per page (via show_pdf_page), so without
    # this the file is ~2MB; subsetting brings it to a few hundred KB
    # (students download this on cheap phones). Safe to skip if the
    # installed PyMuPDF lacks the call.
    try:
        final.subset_fonts()
    except Exception:
        pass
    final.save(out_path, garbage=3, deflate=True)
    print(f"saved {out_path} ({final.page_count} pages, "
          f"{os.path.getsize(out_path)} bytes)")


if __name__ == "__main__":
    out = OUT_DEFAULT
    if "--out" in sys.argv:
        out = sys.argv[sys.argv.index("--out") + 1]
    os.makedirs(os.path.dirname(out), exist_ok=True)
    build(out)
