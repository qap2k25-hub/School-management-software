// Decode the designed principal card image into public/.
//
// The card picture (900x711 JPEG from the approved v76 homepage
// preview — headline, photo, name plate and slogan badge baked in)
// is committed as base64 text in scripts/principal-card.jpg.b64,
// because the GitHub push path is text-only and a binary JPEG cannot
// be pushed through it (same pattern as decode-blank-form-pdf.mjs).
// This script runs in the frontend `prebuild` step and decodes it
// into public/principal-card.jpg, which the DB setting
// 'প্রতিষ্ঠান প্রধানের কার্ড ছবি' points at ('/principal-card.jpg')
// for Quest Academy Pabna. Other institutions upload their own card
// picture from admin Settings instead (stored as a data URL).
//
// Pure Node.js built-ins only (fs) — NO network at build time.
// Usage: node scripts/decode-principal-card.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const b64Path = join(here, 'principal-card.jpg.b64');
const outPath = join(here, '..', 'public', 'principal-card.jpg');

const b64 = readFileSync(b64Path, 'utf8').replace(/\s+/g, '');
const jpg = Buffer.from(b64, 'base64');
// JPEG magic bytes FF D8 FF.
if (jpg.length < 1000 || jpg[0] !== 0xff || jpg[1] !== 0xd8 || jpg[2] !== 0xff) {
  throw new Error('decode-principal-card: decoded bytes are not a JPEG (bad base64 source?)');
}
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, jpg);
console.log(`decode-principal-card: wrote ${outPath} (${jpg.length} bytes)`);
