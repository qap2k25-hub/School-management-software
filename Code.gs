/**
 * QAP — স্কুল ম্যানেজমেন্ট সফটওয়্যার (ব্রাউজার সংস্করণ)
 * Quest Academy Pabna (অনুসন্ধানী শিক্ষালয় পাবনা), আদর্শ কোচিং বিভাগ
 * Google Apps Script সার্ভার। একমাত্র ডেটা স্টোর: Google Sheet
 * "QAP বেতন ব্যবস্থাপনা" (SHEET_ID)। অন্য কোনো ডেটাবেস নেই।
 *
 * সম্মতি / নিরাপত্তা:
 * - অ্যাপটি সবার জন্য উন্মুক্ত — কোনো ইমেইল allowlist নেই; যেকোনো ডিভাইস /
 *   ব্রাউজার / গুগল অ্যাকাউন্ট (বা অ্যাকাউন্ট ছাড়াই) থেকে খোলা যায়।
 * - PIN লক চালু থাকলে সব api* ফাংশন (পড়া ও লেখা — apiBootstrap ও
 *   apiVerifyPin ছাড়া) বৈধ PIN সেশন টোকেন চায়; PIN ছাড়া apiBootstrap
 *   শুধু প্রতিষ্ঠানের সাধারণ তথ্য ফেরে, কোনো ডেটা ফেরে না। টোকেন / PIN /
 *   হ্যাশ কখনো লগ বা রিটার্ন করা হয় না।
 * - কোনো টোকেন / PIN / হ্যাশ কোডে hardcode করা নেই।
 * - সব লেখা (write) LockService.getScriptLock() এর ভেতরে হয় — ফোন + ২টি
 *   অফিস কম্পিউটার থেকে একসাথে লেখা এলেও রসিদ নম্বর, ছাত্র আইডি বা
 *   রুটিনের মতো read-modify-write কাজে সংঘর্ষ হয় না। লক না পেলে
 *   'আবার চেষ্টা করুন — আরেকজন এখন লিখছেন' ত্রুটি ফেরে। UrlFetchApp
 *   (SMS) কখনো লকের ভেতরে চালানো হয় না — SMS লক ছাড়ার পরে পাঠানো হয়।
 * - শিক্ষক ট্যাবের টোকেন কলাম কখনো পড়া / দেখানো / ব্যবহার করা হয় না।
 * - সময় অঞ্চল সর্বত্র Asia/Dhaka; Sheet-এ তারিখ YYYY-MM-DD / YYYY-MM-DD HH:mm।
 */

// ============================ 0. ধ্রুবক ============================
var SHEET_ID = '1NICflajObB4dXWEQ68RO5gFDEsp44jVBsp-DWx0rAlU';
var CLASS_ORDER = ['Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
var DEFAULT_FEES = { Five: 500, Six: 600, Seven: 700, Eight: 800, Nine: 1000, Ten: 1000 };
var GLOBAL_PERIOD_TIMES = [
  { period: 1, start: '07:10', end: '07:50' },
  { period: 2, start: '07:51', end: '08:30' },
  { period: 3, start: '08:31', end: '09:10' }
];
var TUITION_HEAD = 'Tuition Fee';
var DAY_NAMES = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার'];
var WEEKDAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
var MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
var LOGO_FILE_ID = '';
var OFFICE_PHONE = '০১৭৭৬-৯৯৭৬৮৮';
var INSTITUTE_EMAIL = 'qap2k25@gmail.com';
var SESSION_YEAR = '2026';
var TZ = 'Asia/Dhaka';
var CACHE_KEY = 'QAP_BOOTSTRAP_V1';
var CACHE_TTL = 300; // ৫ মিনিট
var LOCK_WAIT_MS = 10000;
var LOCK_BUSY_ERROR = 'আবার চেষ্টা করুন — আরেকজন এখন লিখছেন';
var SMS_SEND_URL = 'https://api.greenweb.com.bd/api.php?json';
var SMS_BALANCE_URL = 'https://api.greenweb.com.bd/g_api.php';

// ============================ সাধারণ সহায়ক ============================
function ok(data) { return { ok: true, data: data }; }
function fail(msg) { return { ok: false, error: msg || 'একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।' }; }
function s(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function num(v) { var n = parseFloat(String(v === null || v === undefined ? '' : v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? 0 : n; }
function intNum(v) { return Math.round(num(v)); }
function pad2(n) { n = parseInt(n, 10); return (n < 10 ? '0' : '') + n; }
function pad4(n) { n = parseInt(n, 10); var t = String(n); while (t.length < 4) t = '0' + t; return t; }
function toBn(n) {
  if (n === null || n === undefined || n === '') return '';
  var map = { '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯', '.': '.', ',': ',', '-': '-' };
  return String(n).split('').map(function (c) { return map[c] !== undefined ? map[c] : c; }).join('');
}
function todayDhaka() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function nowDhaka() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function timeDhaka() { return Utilities.formatDate(new Date(), TZ, 'HH:mm'); }
function currentMonthStr() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM'); }
function currentYearStr() { return Utilities.formatDate(new Date(), TZ, 'yyyy'); }
function monthLabelBn(ym) {
  if (!ym) return '';
  var p = String(ym).split('-'); if (p.length < 2) return String(ym);
  return MONTHS_BN[parseInt(p[1], 10) - 1] + ' ' + toBn(p[0]);
}
function monthLabelEn(ym) {
  if (!ym) return '';
  var p = String(ym).split('-'); if (p.length < 2) return String(ym);
  return MONTHS_EN[parseInt(p[1], 10) - 1] + ' ' + p[0];
}
function dateLabelBn(ymd) {
  if (!ymd) return '';
  try {
    var d = new Date(String(ymd).substring(0, 10) + 'T00:00:00+06:00');
    return WEEKDAYS_BN[d.getDay()] + ', ' + toBn(parseInt(String(ymd).substring(8, 10), 10)) + ' ' + MONTHS_BN[parseInt(String(ymd).substring(5, 7), 10) - 1] + ' ' + toBn(String(ymd).substring(0, 4));
  } catch (e) { return String(ymd); }
}
function dayIndexFromDate(ymd) {
  // ফেরত: 0=শনিবার … 6=শুক্রবার (DAY_NAMES অনুযায়ী)
  try {
    var d = new Date(String(ymd).substring(0, 10) + 'T00:00:00+06:00');
    return (d.getDay() + 1) % 7;
  } catch (e) { return 0; }
}
function dayNameFromIndex(i) { return DAY_NAMES[((parseInt(i, 10) % 7) + 7) % 7]; }
function dayIndexFromName(name) { var i = DAY_NAMES.indexOf(s(name)); return i < 0 ? -1 : i; }
function addDaysStr(ymd, n) {
  var d = new Date(String(ymd).substring(0, 10) + 'T00:00:00+06:00');
  d.setDate(d.getDate() + n);
  return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
}
function classLabelBn(cls) {
  var m = { Five: 'পঞ্চম', Six: 'ষষ্ঠ', Seven: 'সপ্তম', Eight: 'অষ্টম', Nine: 'নবম', Ten: 'দশম' };
  return m[cls] || cls;
}
function normalizeClass(cls) {
  var c = s(cls);
  var map = { '9': 'Nine', '10': 'Ten', '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', 'নবম': 'Nine', 'দশম': 'Ten', 'পঞ্চম': 'Five', 'ষষ্ঠ': 'Six', 'সপ্তম': 'Seven', 'অষ্টম': 'Eight' };
  return map[c] || c;
}
function isTuitionHead(head) { var h = s(head); return h === TUITION_HEAD || h === 'বেতন'; }
function methodEn(m) {
  var map = { 'নগদ': 'Cash', 'বিকাশ': 'bKash', 'নগদ ': 'Nagad', 'ব্যাংক': 'Bank', 'Cash': 'Cash', 'bKash': 'bKash', 'Nagad': 'Nagad', 'Bank': 'Bank' };
  return map[s(m)] || s(m) || 'Cash';
}
function methodBn(m) {
  var map = { 'Cash': 'নগদ', 'bKash': 'বিকাশ', 'Nagad': 'নগদ', 'Bank': 'ব্যাংক' };
  return map[s(m)] || s(m) || 'নগদ';
}

// ---- Sheet অ্যাক্সেস ----
function ss() { return SpreadsheetApp.openById(SHEET_ID); }
function getSheet(name) { return ss().getSheetByName(name); }
function getOrCreateSheet(name, headers) {
  var sh = ss().getSheetByName(name);
  if (!sh) {
    sh = ss().insertSheet(name);
    if (headers && headers.length) sh.appendRow(headers);
  }
  return sh;
}
function readRows(name) {
  var sh = getSheet(name);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var vals = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getDisplayValues();
  return vals;
}
function readRowsWithRowNo(name) {
  var rows = readRows(name);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var empty = true;
    for (var j = 0; j < r.length; j++) { if (String(r[j] || '').trim() !== '') { empty = false; break; } }
    if (!empty) out.push({ row: i + 2, values: r });
  }
  return out;
}
function appendRow_(name, row) { getOrCreateSheet(name).appendRow(row); }
function setCell_(name, rowNo, colNo, value) { getSheet(name).getRange(rowNo, colNo).setValue(value); }

// ---- ক্যাশ ----
function invalidateCache_() {
  try { CacheService.getScriptCache().remove(CACHE_KEY); } catch (e) { /* ক্যাশ না থাকলে কিছু করার নেই */ }
}
function cachePut_(data) {
  try { CacheService.getScriptCache().put(CACHE_KEY, JSON.stringify(data), CACHE_TTL); } catch (e) { /* ক্যাশ ব্যর্থ হলে পড়া চলবে */ }
}
function cacheGet_() {
  try {
    var raw = CacheService.getScriptCache().get(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

// ---- লক (concurrency safety) ----
// প্রতিটি লেখা এই helper-এর ভেতরে চলে। fn() লকের ভেতরে read-modify-write করে।
// লক না পেলে Bengali ত্রুটি ফেরে। UrlFetchApp কখনো লকের ভেতরে ডাকা হয় না।
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  var acquired = false;
  try { acquired = lock.tryLock(LOCK_WAIT_MS); } catch (e) { acquired = false; }
  if (!acquired) return fail(LOCK_BUSY_ERROR);
  try { return fn(); }
  catch (e) { return fail(e && e.message ? String(e.message) : 'লেখার সময় একটি সমস্যা হয়েছে।'); }
  finally { try { lock.releaseLock(); } catch (e2) { /* ইতিমধ্যে ছাড়া */ } }
}

// ---- অনুমতি / PIN ----
function currentEmail_() {
  try { return s(Session.getActiveUser().getEmail()); } catch (e) { return ''; }
}
function checkAuth_(token) {
  if (pinLockOn_()) requirePinToken_(token);
  return currentEmail_();
}
function getSettingsMap_() {
  var map = {};
  var rows = readRows('সেটিংস');
  rows.forEach(function (r) { if (s(r[0])) map[s(r[0])] = s(r[1]); });
  return map;
}
// সেটিংস লেখা — লকের ভেতর থেকে ডাকতে হয় (নিজে লক নেয় না)।
function setSettingRaw_(key, value) {
  var sh = getOrCreateSheet('সেটিংস', ['বিষয়', 'মান']);
  var vals = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getDisplayValues();
  for (var i = 0; i < vals.length; i++) {
    if (s(vals[i][0]) === key) { sh.getRange(i + 1, 2).setValue(value); return; }
  }
  sh.appendRow([key, value]);
}
function pinLockOn_() { return s(getSettingsMap_()['অ্যাপ PIN লক']) === 'চালু'; }
function requirePinToken_(token) {
  if (!pinLockOn_()) return true;
  if (!s(token)) throw new Error('PIN প্রয়োজন — প্রথমে PIN দিয়ে প্রবেশ করুন।');
  var email = currentEmail_() || 'anonymous';
  var stored = null;
  try { stored = CacheService.getScriptCache().get('PIN_TOKEN_' + s(token)); } catch (e) { stored = null; }
  if (stored === null || stored === undefined || stored !== email) throw new Error('PIN সেশন শেষ হয়েছে — আবার PIN দিয়ে প্রবেশ করুন।');
  return true;
}
function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { var v = (b < 0 ? b + 256 : b).toString(16); return v.length === 1 ? '0' + v : v; }).join('');
}
function randomToken_() {
  var chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  var out = '';
  for (var i = 0; i < 32; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}

// ---- বাংলা → লাতিন transliteration (রসিদের নামের জন্য) ----
var BN_TO_LATIN = {
  'অ': 'A', 'আ': 'A', 'ই': 'I', 'ঈ': 'I', 'উ': 'U', 'ঊ': 'U', 'ঋ': 'Ri', 'এ': 'E', 'ঐ': 'Oi', 'ও': 'O', 'ঔ': 'Ou',
  'ক': 'K', 'খ': 'Kh', 'গ': 'G', 'ঘ': 'Gh', 'ঙ': 'Ng', 'চ': 'Ch', 'ছ': 'Chh', 'জ': 'J', 'ঝ': 'Jh', 'ঞ': 'N',
  'ট': 'T', 'ঠ': 'Th', 'ড': 'D', 'ঢ': 'Dh', 'ণ': 'N', 'ত': 'T', 'থ': 'Th', 'দ': 'D', 'ধ': 'Dh', 'ন': 'N',
  'প': 'P', 'ফ': 'Ph', 'ব': 'B', 'ভ': 'Bh', 'ম': 'M', 'য': 'J', 'র': 'R', 'ল': 'L', 'শ': 'Sh', 'ষ': 'Sh',
  'স': 'S', 'হ': 'H', 'ড়': 'R', 'ঢ়': 'Rh', 'য়': 'Y', 'ৎ': 'T', 'ং': 'Ng', 'ঃ': 'h', 'ঁ': 'n',
  'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou', '্': '', '‌': '', '‍': ''
};
function transliterateBn_(name) {
  var src = s(name);
  if (!src) return '';
  if (!/[\u0980-\u09FF]/.test(src)) {
    return src.split(/\s+/).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }).join(' ');
  }
  var out = '';
  for (var i = 0; i < src.length; i++) {
    var ch = src.charAt(i);
    if (ch === ' ') { out += ' '; continue; }
    if (BN_TO_LATIN[ch] !== undefined) out += BN_TO_LATIN[ch];
  }
  out = out.replace(/\s+/g, ' ').trim();
  return out.split(' ').map(function (w) { return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w; }).join(' ');
}
// ---- টাকার অঙ্ক কথায় (ইংরেজি) ----
var ONES_EN = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
var TENS_EN = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function amountInWords_(amount) {
  var n = Math.round(num(amount));
  if (n === 0) return 'Zero Taka Only';
  if (n < 0) return 'Minus ' + amountInWords_(-n);
  function under1000(x) {
    var parts = [];
    if (x >= 100) { parts.push(ONES_EN[Math.floor(x / 100)] + ' Hundred'); x = x % 100; }
    if (x >= 20) { parts.push(TENS_EN[Math.floor(x / 10)] + (x % 10 ? ' ' + ONES_EN[x % 10] : '')); }
    else if (x > 0) { parts.push(ONES_EN[x]); }
    return parts.join(' ');
  }
  var parts = [];
  var crore = Math.floor(n / 10000000);
  if (crore > 0) { parts.push(under1000(crore) + ' Crore'); n = n % 10000000; }
  var lakh = Math.floor(n / 100000);
  if (lakh > 0) { parts.push(under1000(lakh) + ' Lakh'); n = n % 100000; }
  var thousand = Math.floor(n / 1000);
  if (thousand > 0) { parts.push(under1000(thousand) + ' Thousand'); n = n % 1000; }
  if (n > 0) parts.push(under1000(n));
  return parts.join(' ') + ' Taka Only';
}

// ---- মোবাইল / SMS সহায়ক ----
function normalizeMobile_(m) {
  var d = s(m).replace(/[^\d]/g, '');
  if (d.length === 11 && d.indexOf('01') === 0) return '88' + d;
  if (d.length === 13 && d.indexOf('8801') === 0) return d;
  if (d.length === 10 && d.indexOf('1') === 0) return '880' + d;
  return d;
}
function isValidBdMobile_(m) {
  var d = s(m).replace(/[^\d]/g, '');
  return (d.length === 11 && d.indexOf('01') === 0) || (d.length === 13 && d.indexOf('8801') === 0);
}
function smsSegments_(msg) {
  var text = s(msg);
  var unicode = /[^\x00-\x7F]/.test(text);
  var per = unicode ? 70 : 160;
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / per));
}
function replaceTags_(template, map) {
  var out = s(template);
  Object.keys(map).forEach(function (k) { out = out.split(k).join(String(map[k])); });
  return out;
}
// GreenWeb পাঠানো — লকের বাইরে ডাকতে হয়। ফেরত: {sent:bool, response, error?}
function sendGreenWebSms_(token, toList, message) {
  var payload = { to: toList.join(','), message: message, token: token };
  var options = { method: 'post', payload: payload, muteHttpExceptions: true };
  try {
    var resp = UrlFetchApp.fetch(SMS_SEND_URL, options);
    var code = resp.getResponseCode();
    var body = resp.getContentText();
    var okSend = code >= 200 && code < 300;
    try { var j = JSON.parse(body); if (j && (j.status === 'success' || j.success === true || j.status === 'SENT' || j.code === 200)) okSend = true; } catch (e) { /* JSON না হলেও HTTP 2xx-কে সফল ধরা হয় */ }
    return { sent: okSend, response: body, httpCode: code };
  } catch (e) { return { sent: false, error: String(e && e.message ? e.message : e) }; }
}
// SMS লগ লেখা — লকের ভেতর থেকে ডাকতে হয় (নিজে লক নেয় না)।
function logSmsRaw_(type, title, recipientName, mobile, message, segments, status) {
  getOrCreateSheet('SMS লগ', ['তারিখ', 'সময়', 'ধরন', 'শিরোনাম', 'প্রাপকের নাম', 'মোবাইল', 'মেসেজ', 'সেগমেন্ট', 'অবস্থা']);
  appendRow_('SMS লগ', [todayDhaka(), timeDhaka(), type, title, recipientName, mobile, message, segments, status]);
}

// ============================ ডেটা পড়া (read helpers) ============================
function feeSetupMap_() {
  var map = {};
  CLASS_ORDER.forEach(function (c) { map[c] = DEFAULT_FEES[c]; });
  readRows('ফি সেটআপ').forEach(function (r) {
    var cls = normalizeClass(r[0]);
    if (cls) map[cls] = num(r[1]) || DEFAULT_FEES[cls] || 0;
  });
  return map;
}
function feeSetupRows_() {
  return readRows('ফি সেটআপ').map(function (r) {
    return { className: normalizeClass(r[0]), monthlyFee: num(r[1]), admissionFee: num(r[2]), otherFee: num(r[3]), note: s(r[4]) };
  });
}
function listStudents_() {
  return readRowsWithRowNo('ছাত্র').map(function (item) {
    var r = item.values;
    return {
      row: item.row, name: s(r[0]), className: normalizeClass(r[1]), roll: s(r[2]),
      mobile: s(r[3]), monthlyFee: num(r[4]), admissionDate: s(r[5]), status: s(r[6]) || 'সক্রিয়',
      division: s(r[7]), program: s(r[8]), course: s(r[9]), uniqueId: s(r[10]),
      institution: s(r[11]), dob: s(r[12])
    };
  });
}
function getStudentByRow_(row) {
  var all = listStudents_();
  for (var i = 0; i < all.length; i++) if (all[i].row === parseInt(row, 10)) return all[i];
  return null;
}
function listTeachers_() {
  // সতর্কতা: টোকেন কলাম (C) কখনো পড়া হয় না — ইচ্ছাকৃতভাবে বাদ দেওয়া।
  return readRowsWithRowNo('শিক্ষক').map(function (item) {
    var r = item.values;
    return {
      row: item.row, name: s(r[0]), mobile: s(r[1]), monthlySalary: num(r[3]),
      employeeId: s(r[4]), email: s(r[5]), designation: s(r[6]), department: s(r[7]),
      joiningDate: s(r[8]), gender: s(r[9]), bloodGroup: s(r[10]), address: s(r[11]), photo: s(r[12])
    };
  });
}
function listSubjects_() {
  return readRowsWithRowNo('বিষয়').map(function (item) {
    var r = item.values;
    return { id: item.row, name: s(r[0]), code: s(r[1]), className: normalizeClass(r[2]), type: s(r[3]) || 'Theory' };
  });
}
function listFeeCategories_() {
  return readRows('ফি ক্যাটাগরি').map(function (r) { return { name: s(r[0]), status: s(r[1]), description: s(r[2]) }; });
}
function listExpenseCategories_() {
  return readRows('ব্যয় ক্যাটাগরি').map(function (r) { return { name: s(r[0]), status: s(r[1]), description: s(r[2]) }; });
}
function listPayments_() {
  return readRowsWithRowNo('বেতন').map(function (item) {
    var r = item.values;
    return {
      row: item.row, receiptNo: s(r[0]), date: s(r[1]), studentName: s(r[2]), roll: s(r[3]),
      className: normalizeClass(r[4]), month: s(r[5]), amount: num(r[6]), method: s(r[7]),
      note: s(r[8]), head: s(r[9]) || TUITION_HEAD, status: s(r[10])
    };
  });
}
function listExpenses_() {
  return readRowsWithRowNo('ব্যয়').map(function (item) {
    var r = item.values;
    return { row: item.row, date: s(r[0]), description: s(r[1]), head: s(r[2]), amount: num(r[3]), note: s(r[4]), vendor: s(r[5]), method: s(r[6]), voucherNo: s(r[7]), refNo: s(r[8]) };
  });
}
function readRoutineRows_() {
  return readRowsWithRowNo('রুটিন').map(function (item) {
    var r = item.values;
    return {
      row: item.row, className: normalizeClass(r[0]), day: s(r[1]), dayIndex: dayIndexFromName(r[1]),
      period: intNum(r[2]), start: s(r[3]), end: s(r[6]), subject: s(r[4]), teacher: s(r[5])
    };
  });
}
function buildRoutineData_() {
  var settings = getSettingsMap_();
  var rows = readRoutineRows_();
  var periodTimes = {};
  GLOBAL_PERIOD_TIMES.forEach(function (t) { periodTimes[t.period] = { period: t.period, start: t.start, end: t.end }; });
  rows.forEach(function (r) { if (r.start) periodTimes[r.period] = { period: r.period, start: r.start, end: r.end || '' }; });
  var savedCells = rows.map(function (r) {
    return { className: r.className, dayIndex: r.dayIndex, day: r.day, period: r.period, subject: r.subject, teacher: r.teacher, start: r.start, end: r.end };
  });
  var ptList = Object.keys(periodTimes).map(function (k) { return periodTimes[k]; }).sort(function (a, b) { return a.period - b.period; });
  return {
    savedCells: savedCells,
    periodTimes: ptList,
    rangeDays: parseInt(settings['রুটিনের দিন সংখ্যা'], 10) || 17,
    rangeStart: settings['রুটিনের শুরুর তারিখ'] || '2026-12-15'
  };
}
function logoDataUrl_() {
  if (!LOGO_FILE_ID) return null;
  try {
    var file = DriveApp.getFileById(LOGO_FILE_ID);
    var blob = file.getBlob();
    return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  } catch (e) { return null; }
}

// ============================ doGet ============================
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('স্কুল ম্যানেজমেন্ট সফটওয়্যার — QAP')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ============================ Bootstrap ============================
function apiBootstrap(token) {
  try {
    var settings = getSettingsMap_();
    var lockOn = s(settings['অ্যাপ PIN লক']) === 'চালু';
    var publicSettings = {
      instituteName: settings['প্রতিষ্ঠানের নাম'] || 'অনুসন্ধানী শিক্ষালয় পাবনা',
      address: settings['ঠিকানা'] || 'শিবপুর বাজার, আটঘরিয়া, পাবনা',
      phone: OFFICE_PHONE,
      email: INSTITUTE_EMAIL,
      session: settings['শিক্ষাবর্ষ'] || SESSION_YEAR
    };
    if (lockOn) {
      var authed = false;
      try { requirePinToken_(token); authed = true; } catch (e) { authed = false; }
      if (!authed) {
        return ok({ userEmail: currentEmail_(), pinLockOn: true, settings: publicSettings });
      }
    }
    var email = currentEmail_();
    var cached = cacheGet_();
    var data;
    if (cached) {
      data = cached;
    } else {
      data = {
        feeSetup: feeSetupMap_(),
        feeCategories: listFeeCategories_(),
        expenseCategories: listExpenseCategories_(),
        subjects: listSubjects_(),
        teachers: listTeachers_(),
        students: listStudents_(),
        routine: buildRoutineData_(),
        logoDataUrl: logoDataUrl_()
      };
      cachePut_(data);
    }
    return ok({
      userEmail: email,
      pinLockOn: lockOn,
      settings: publicSettings,
      classes: CLASS_ORDER.slice(),
      feeSetup: data.feeSetup,
      feeCategories: data.feeCategories,
      expenseCategories: data.expenseCategories,
      subjects: data.subjects,
      teachers: data.teachers,
      students: data.students,
      routine: data.routine,
      sms: {
        senderId: settings['SMS সেন্ডার আইডি'] || 'QAP',
        tokenSaved: !!s(settings['SMS API টোকেন']),
        autoFee: s(settings['SMS অটো ফি']) === 'চালু',
        autoAttendance: s(settings['SMS অটো হাজিরা']) === 'চালু',
        autoBirthday: s(settings['SMS জন্মদিন']) === 'চালু'
      },
      logoDataUrl: data.logoDataUrl
    });
  } catch (e) { return fail(e.message); }
}
function apiGetSettings(token) {
  try {
    checkAuth_(token);
    var m = getSettingsMap_();
    return ok({
      instituteName: m['প্রতিষ্ঠানের নাম'] || 'অনুসন্ধানী শিক্ষালয় পাবনা',
      address: m['ঠিকানা'] || 'শিবপুর বাজার, আটঘরিয়া, পাবনা',
      phone: OFFICE_PHONE,
      email: INSTITUTE_EMAIL,
      session: m['শিক্ষাবর্ষ'] || SESSION_YEAR,
      admissionFee: num(m['ভর্তি ফি']),
      smsSenderId: m['SMS সেন্ডার আইডি'] || 'QAP',
      smsTokenSaved: !!s(m['SMS API টোকেন']),
      smsFeeTemplate: m['SMS ফি টেমপ্লেট'] || '',
      smsCheckInTemplate: m['SMS চেক-ইন টেমপ্লেট'] || '',
      smsCheckOutTemplate: m['SMS চেক-আউট টেমপ্লেট'] || '',
      smsBirthdayTemplate: m['SMS জন্মদিন টেমপ্লেট'] || '',
      smsResultTemplate: m['SMS রেজাল্ট টেমপ্লেট'] || '',
      autoFee: s(m['SMS অটো ফি']) === 'চালু',
      autoAttendance: s(m['SMS অটো হাজিরা']) === 'চালু',
      autoBirthday: s(m['SMS অটো জন্মদিন']) === 'চালু',
      pinLockOn: s(m['অ্যাপ PIN লক']) === 'চালু',
      attendanceLat: num(m['হাজিরা ল্যাটিটিউড']) || 24.11144,
      attendanceLng: num(m['হাজিরা লংগিটিউড']) || 89.24211,
      attendanceRadius: num(m['হাজিরা দূরত্ব সীমা (মিটার)']) || 200,
      attendanceLateTime: m['হাজিরা দেরির সময়'] || '09:00',
      rangeDays: parseInt(m['রুটিনের দিন সংখ্যা'], 10) || 17,
      rangeStart: m['রুটিনের শুরুর তারিখ'] || '2026-12-15',
      sheetUrl: 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit'
    });
  } catch (e) { return fail(e.message); }
}

// ============================ PIN ============================
function apiVerifyPin(pin) {
  try {
    if (!s(pin)) return fail('PIN দিন।');
    var settings = getSettingsMap_();
    var salt = s(settings['অ্যাপ PIN সল্ট']);
    var hash = s(settings['অ্যাপ PIN হ্যাশ']);
    if (!salt || !hash) return fail('PIN এখনো সেট করা হয়নি।');
    var okPin = sha256Hex_(salt + s(pin)) === hash || sha256Hex_(s(pin) + salt) === hash || sha256Hex_(salt + ':' + s(pin)) === hash;
    if (!okPin) return fail('ভুল PIN। আবার চেষ্টা করুন।');
    var token = randomToken_();
    try { CacheService.getScriptCache().put('PIN_TOKEN_' + token, currentEmail_() || 'anonymous', 1800); } catch (e) { /* ক্যাশ ব্যর্থ হলে টোকেন যাচাই হবে না */ }
    return ok({ token: token });
  } catch (e) { return fail(e.message); }
}
function apiSetPin(currentPin, newPin, lockOn, token) {
  try { checkAuth_(token); } catch (e) { return fail(e.message); }
  if (!s(newPin) || s(newPin).length < 4) return fail('নতুন PIN কমপক্ষে ৪ সংখ্যার হতে হবে।');
  return withLock_(function () {
    var settings = getSettingsMap_();
    var existingHash = s(settings['অ্যাপ PIN হ্যাশ']);
    if (existingHash) {
      if (!s(currentPin)) throw new Error('বর্তমান PIN দিন।');
      var salt0 = s(settings['অ্যাপ PIN সল্ট']);
      var good = sha256Hex_(salt0 + s(currentPin)) === existingHash || sha256Hex_(s(currentPin) + salt0) === existingHash;
      if (!good) throw new Error('বর্তমান PIN ভুল।');
    }
    var salt = randomToken_() + randomToken_();
    var hash = sha256Hex_(salt + s(newPin));
    setSettingRaw_('অ্যাপ PIN সল্ট', salt);
    setSettingRaw_('অ্যাপ PIN হ্যাশ', hash);
    setSettingRaw_('অ্যাপ PIN লক', lockOn ? 'চালু' : 'বন্ধ');
    invalidateCache_();
    return ok({ pinLockOn: !!lockOn });
  });
}
function apiSetPinLockEnabled(on, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () {
    setSettingRaw_('অ্যাপ PIN লক', on ? 'চালু' : 'বন্ধ');
    invalidateCache_();
    return ok({ pinLockOn: !!on });
  });
}

// ============================ ফি লেজার ============================
function paidByMonth_(studentName, roll) {
  var map = {};
  listPayments_().forEach(function (p) {
    if (p.status === 'বাতিল') return;
    if (!isTuitionHead(p.head)) return;
    if (s(p.studentName) === s(studentName) && s(p.roll) === s(roll)) {
      map[p.month] = (map[p.month] || 0) + p.amount;
    }
  });
  return map;
}
function buildLedger_(student) {
  var year = currentYearStr();
  var curMonth = currentMonthStr();
  var admission = s(student.admissionDate) ? String(student.admissionDate).substring(0, 7) : year + '-01';
  var admissionMonth = admission;
  var monthlyFee = student.monthlyFee || feeSetupMap_()[student.className] || DEFAULT_FEES[student.className] || 0;
  var paidMap = paidByMonth_(student.name, student.roll);
  var months = [];
  var totalDue = 0;
  var paidThrough = '';
  for (var m = 1; m <= 12; m++) {
    var ym = year + '-' + pad2(m);
    var paid = paidMap[ym] || 0;
    var entry = { month: ym, labelBn: monthLabelBn(ym), labelEn: monthLabelEn(ym), paid: paid, due: 0, status: 'upcoming', hasCollect: false };
    if (ym < admissionMonth) { entry.status = 'not-admitted'; entry.hasCollect = false; }
    else if (ym > curMonth) { entry.status = 'upcoming'; entry.due = 0; entry.hasCollect = true; }
    else {
      if (paid >= monthlyFee && monthlyFee > 0) { entry.status = 'paid'; entry.due = 0; entry.hasCollect = false; paidThrough = ym; }
      else if (paid > 0) { entry.status = 'partly'; entry.due = monthlyFee - paid; entry.hasCollect = true; totalDue += entry.due; }
      else { entry.status = 'due'; entry.due = monthlyFee; entry.hasCollect = true; totalDue += monthlyFee; }
    }
    months.push(entry);
  }
  // paidThrough: ধারাবাহিকভাবে পরিশোধিত শেষ মাস
  var through = '';
  for (var i = 0; i < months.length; i++) {
    if (months[i].status === 'paid') through = months[i].month;
    else if (months[i].month >= admissionMonth && months[i].month <= curMonth) break;
  }
  return { admissionMonth: admissionMonth, monthlyFee: monthlyFee, months: months, paidThrough: through, totalDue: totalDue };
}
function apiGetLedger(studentRow, token) {
  try {
    checkAuth_(token);
    var st = getStudentByRow_(studentRow);
    if (!st) return fail('ছাত্র পাওয়া যায়নি।');
    return ok(buildLedger_(st));
  } catch (e) { return fail(e.message); }
}

// ============================ রসিদ ============================
function nextReceiptNo_() {
  var year = currentYearStr();
  var maxNo = 0;
  listPayments_().forEach(function (p) {
    if (s(p.date).substring(0, 4) === year) {
      var n = parseInt(s(p.receiptNo).replace(/[^\d]/g, ''), 10);
      if (!isNaN(n) && n > maxNo) maxNo = n;
    }
  });
  return maxNo + 1;
}
function buildReceiptObject_(receiptNo, dateStr, student, lines, method, note) {
  var total = lines.reduce(function (a, l) { return a + num(l.amount); }, 0);
  var ledger = buildLedger_(student);
  return {
    receiptNo: receiptNo,
    date: dateStr,
    instituteNameBn: 'অনুসন্ধানী শিক্ষালয় পাবনা',
    instituteDeptBn: 'আদর্শ কোচিং বিভাগ',
    addressBn: 'শিবপুর বাজার, আটঘরিয়া, পাবনা',
    phone: OFFICE_PHONE,
    sessionBn: 'শিক্ষাবর্ষ: ২০২৬',
    instituteNameEn: 'Quest Academy Pabna',
    addressEn: 'Shibpur Bazar, Atgharia, Pabna',
    email: INSTITUTE_EMAIL,
    sessionEn: 'Academic Session: 2026',
    studentNameEn: transliterateBn_(student.name),
    studentNameBn: student.name,
    uniqueId: student.uniqueId,
    roll: student.roll,
    className: student.className,
    classNameBn: classLabelBn(student.className),
    division: student.division,
    institution: student.institution,
    program: student.program,
    guardianMobile: student.mobile,
    paidThroughMonth: ledger.paidThrough ? monthLabelEn(ledger.paidThrough) : '',
    paidThroughMonthBn: ledger.paidThrough ? monthLabelBn(ledger.paidThrough) : '',
    lines: lines.map(function (l) { return { month: l.month, monthEn: monthLabelEn(l.month), monthBn: monthLabelBn(l.month), head: l.head, description: l.head === TUITION_HEAD || isTuitionHead(l.head) ? 'Monthly Tuition Fee' : l.head, amount: num(l.amount) }; }),
    total: total,
    totalInWords: amountInWords_(total),
    method: methodEn(method),
    methodBn: methodBn(method),
    note: s(note),
    totalDueAfter: ledger.totalDue,
    logoDataUrl: logoDataUrl_()
  };
}
function apiGetReceipt(receiptNo, token) {
  try {
    checkAuth_(token);
    var rows = listPayments_().filter(function (p) { return s(p.receiptNo) === s(receiptNo) && p.status !== 'বাতিল'; });
    if (!rows.length) return fail('এই নম্বরের রসিদ পাওয়া যায়নি।');
    var first = rows[0];
    var student = null;
    listStudents_().forEach(function (st) { if (s(st.name) === s(first.studentName) && s(st.roll) === s(first.roll)) student = st; });
    if (!student) student = { name: first.studentName, roll: first.roll, className: first.className, uniqueId: '', division: '', institution: '', program: '', mobile: '' };
    var lines = rows.map(function (p) { return { month: p.month, head: p.head, amount: p.amount }; });
    return ok(buildReceiptObject_(first.receiptNo, first.date, student, lines, first.method, first.note));
  } catch (e) { return fail(e.message); }
}
function apiListPayments(filter, token) {
  try {
    checkAuth_(token);
    filter = filter || {};
    var rows = listPayments_().filter(function (p) {
      if (filter.month && s(p.date).substring(0, 7) !== s(filter.month) && p.month !== s(filter.month)) return false;
      if (filter.className && p.className !== normalizeClass(filter.className)) return false;
      if (filter.head && p.head !== s(filter.head)) return false;
      return true;
    });
    rows.sort(function (a, b) { return s(b.date).localeCompare(s(a.date)); });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}

// ============================ পেমেন্ট ============================
function apiRecordPayment(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !d.studentRow) return fail('ছাত্র নির্বাচন করুন।');
  if (!d.lines || !d.lines.length) return fail('কমপক্ষে একটি মাস নির্বাচন করুন।');
  var method = s(d.method) || 'নগদ';
  var note = s(d.note);
  // লকের ভেতরে: গার্ড যাচাই + রসিদ নম্বর + লেখা। SMS লকের বাইরে।
  var locked = withLock_(function () {
    var student = getStudentByRow_(d.studentRow);
    if (!student) throw new Error('ছাত্র পাওয়া যায়নি।');
    var monthlyFee = student.monthlyFee || feeSetupMap_()[student.className] || DEFAULT_FEES[student.className] || 0;
    var paidMap = paidByMonth_(student.name, student.roll);
    var lines = d.lines.map(function (l) {
      return { month: s(l.month), head: s(l.head) || TUITION_HEAD, amount: num(l.amount) };
    });
    lines.forEach(function (l) {
      if (l.amount <= 0) throw new Error('টাকার পরিমাণ সঠিক নয়।');
      if (isTuitionHead(l.head)) {
        var already = paidMap[l.month] || 0;
        var remaining = monthlyFee - already;
        if (remaining <= 0) throw new Error('এই মাসের বেতন ইতিমধ্যে পুরো দেওয়া হয়েছে (' + monthLabelBn(l.month) + ')।');
        if (l.amount > remaining) throw new Error(monthLabelBn(l.month) + ' মাসের বাকি ' + remaining + ' টাকা — এর বেশি নেওয়া যাবে না।');
      }
    });
    var receiptNo = String(nextReceiptNo_());
    var dateStr = nowDhaka();
    lines.forEach(function (l) {
      appendRow_('বেতন', [receiptNo, dateStr, student.name, student.roll, student.className, l.month, l.amount, method, note, l.head, '']);
    });
    invalidateCache_();
    var receipt = buildReceiptObject_(receiptNo, dateStr, student, lines, method, note);
    var total = lines.reduce(function (a, l) { return a + l.amount; }, 0);
    var ledgerAfter = buildLedger_(student);
    return ok({
      receiptNo: receiptNo, date: dateStr, lines: lines, total: total,
      paidThrough: ledgerAfter.paidThrough, totalDueAfter: ledgerAfter.totalDue, receipt: receipt,
      _smsStudent: student, _smsLines: lines, _smsTotal: total, _smsDue: ledgerAfter.totalDue
    });
  });
  if (!locked.ok) return locked;
  // SMS — লক ছাড়ার পরে। ব্যর্থতা পেমেন্টকে ব্যর্থ করে না।
  var smsStatus = { sent: false, reason: 'auto-off' };
  try {
    var settings = getSettingsMap_();
    var autoFee = s(settings['SMS অটো ফি']) === 'চালু';
    var smsToken = s(settings['SMS API টোকেন']);
    var st = locked.data._smsStudent;
    if (autoFee && smsToken && st && isValidBdMobile_(st.mobile)) {
      var tpl = s(settings['SMS ফি টেমপ্লেট']) || 'প্রিয় [name], [month] মাসের ফি [amount] টাকা পেয়েছি। বাকি [due] টাকা। - QAP';
      var monthsBn = locked.data._smsLines.map(function (l) { return monthLabelBn(l.month); }).join(', ');
      var msg = replaceTags_(tpl, { '[name]': st.name, '[month]': monthsBn, '[amount]': String(locked.data._smsTotal), '[due]': String(locked.data._smsDue) });
      var res = sendGreenWebSms_(smsToken, [normalizeMobile_(st.mobile)], msg);
      smsStatus = { sent: !!res.sent, segments: smsSegments_(msg) };
      var logRes = withLock_(function () {
        logSmsRaw_('fee', 'ফি জমা', st.name, st.mobile, msg, smsSegments_(msg), res.sent ? 'পাঠানো হয়েছে' : 'ব্যর্থ');
        return ok({});
      });
      if (!logRes.ok) smsStatus.logError = logRes.error;
    } else if (autoFee && !smsToken) { smsStatus = { sent: false, reason: 'token-missing' }; }
  } catch (e) { smsStatus = { sent: false, reason: String(e && e.message ? e.message : e) }; }
  var out = locked.data;
  delete out._smsStudent; delete out._smsLines; delete out._smsTotal; delete out._smsDue;
  out.smsStatus = smsStatus;
  return ok(out);
}
function apiVoidPayment(receiptNo, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!s(receiptNo)) return fail('রসিদ নম্বর দিন।');
  return withLock_(function () {
    var sh = getSheet('বেতন');
    if (!sh) throw new Error('বেতন ট্যাব পাওয়া যায়নি।');
    var rows = readRowsWithRowNo('বেতন');
    var count = 0;
    rows.forEach(function (item) {
      if (s(item.values[0]) === s(receiptNo) && s(item.values[10]) !== 'বাতিল') {
        sh.getRange(item.row, 11).setValue('বাতিল');
        count++;
      }
    });
    if (!count) throw new Error('এই নম্বরের সক্রিয় রসিদ পাওয়া যায়নি।');
    invalidateCache_();
    return ok({ receiptNo: s(receiptNo), voidedRows: count });
  });
}

// ============================ ছাত্র ============================
function apiAddStudent(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.name)) return fail('ছাত্রের নাম দিন।');
  if (!s(d.className)) return fail('শ্রেণি নির্বাচন করুন।');
  return withLock_(function () {
    var className = normalizeClass(d.className);
    var fees = feeSetupMap_();
    var monthlyFee = d.monthlyFee !== undefined && d.monthlyFee !== '' && d.monthlyFee !== null ? num(d.monthlyFee) : (fees[className] || DEFAULT_FEES[className] || 0);
    var maxId = 0;
    listStudents_().forEach(function (st) {
      var n = parseInt(s(st.uniqueId).replace(/[^\d]/g, ''), 10);
      if (!isNaN(n) && n > maxId) maxId = n;
    });
    var uniqueId = 'QAP-' + pad4(maxId + 1);
    var sh = getOrCreateSheet('ছাত্র', ['নাম', 'শ্রেণি', 'রোল', 'মোবাইল', 'মাসিক বেতন (৳)', 'ভর্তির তারিখ', 'অবস্থা', 'বিভাগ', 'প্রোগ্রাম', 'কোর্স', 'ছাত্র আইডি', 'প্রতিষ্ঠান', 'জন্ম তারিখ']);
    sh.appendRow([s(d.name), className, s(d.roll), s(d.mobile), monthlyFee, s(d.admissionDate) || todayDhaka(), s(d.status) || 'সক্রিয়', s(d.division), s(d.program), s(d.course), uniqueId, s(d.institution), s(d.dob)]);
    var rowNo = sh.getLastRow();
    if (d.details) saveStudentDetailsRaw_(rowNo, d.details);
    invalidateCache_();
    return ok({ row: rowNo, uniqueId: uniqueId });
  });
}
function apiUpdateStudent(row, d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row) return fail('ছাত্র নির্বাচন করুন।');
  return withLock_(function () {
    var st = getStudentByRow_(row);
    if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
    var sh = getSheet('ছাত্র');
    var vals = [
      d.name !== undefined ? s(d.name) : st.name,
      d.className !== undefined ? normalizeClass(d.className) : st.className,
      d.roll !== undefined ? s(d.roll) : st.roll,
      d.mobile !== undefined ? s(d.mobile) : st.mobile,
      d.monthlyFee !== undefined && d.monthlyFee !== '' ? num(d.monthlyFee) : st.monthlyFee,
      d.admissionDate !== undefined ? s(d.admissionDate) : st.admissionDate,
      d.status !== undefined ? s(d.status) : st.status,
      d.division !== undefined ? s(d.division) : st.division,
      d.program !== undefined ? s(d.program) : st.program,
      d.course !== undefined ? s(d.course) : st.course,
      st.uniqueId,
      d.institution !== undefined ? s(d.institution) : st.institution,
      d.dob !== undefined ? s(d.dob) : st.dob
    ];
    sh.getRange(parseInt(row, 10), 1, 1, 13).setValues([vals]);
    if (d.details) saveStudentDetailsRaw_(parseInt(row, 10), d.details);
    invalidateCache_();
    return ok({ row: parseInt(row, 10) });
  });
}
function apiDeleteStudent(row, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row) return fail('ছাত্র নির্বাচন করুন।');
  return withLock_(function () {
    var st = getStudentByRow_(row);
    if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
    var hasActive = listPayments_().some(function (p) { return p.status !== 'বাতিল' && s(p.studentName) === s(st.name) && s(p.roll) === s(st.roll); });
    if (hasActive) {
      getSheet('ছাত্র').getRange(parseInt(row, 10), 7).setValue('নিষ্ক্রিয়');
      invalidateCache_();
      return ok({ madeInactive: true, message: 'এই ছাত্রের পেমেন্ট আছে, তাই মুছে ফেলা যায়নি — অবস্থা নিষ্ক্রিয় করা হয়েছে।' });
    }
    getSheet('ছাত্র').deleteRow(parseInt(row, 10));
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiGetStudentDetail(row, token) {
  try {
    checkAuth_(token);
    var st = getStudentByRow_(row);
    if (!st) return fail('ছাত্র পাওয়া যায়নি।');
    var payments = listPayments_().filter(function (p) { return s(p.studentName) === s(st.name) && s(p.roll) === s(st.roll); });
    payments.sort(function (a, b) { return s(b.date).localeCompare(s(a.date)); });
    var attendance = readRows('ছাত্র হাজিরা').filter(function (r) { return s(r[3]) === s(st.name) && s(r[4]) === s(st.roll); });
    var attSummary = { present: 0, late: 0, absent: 0, total: attendance.length };
    attendance.forEach(function (r) { if (s(r[5]) === 'উপস্থিত') attSummary.present++; else if (s(r[5]) === 'দেরি') attSummary.late++; else if (s(r[5]) === 'অনুপস্থিত') attSummary.absent++; });
    attSummary.rate = attSummary.total ? Math.round(((attSummary.present + attSummary.late) / attSummary.total) * 100) : 0;
    var marks = readRows('নম্বর').filter(function (r) { return s(r[3]) === s(st.name) && s(r[4]) === s(st.roll); })
      .map(function (r) { return { exam: s(r[0]), className: normalizeClass(r[1]), subject: s(r[2]), ct: num(r[5]), mt: num(r[6]), terminal: num(r[7]), mcq: num(r[8]), written: num(r[9]), practical: num(r[10]) }; });
    var details = getStudentDetailsRaw_(parseInt(row, 10));
    var documents = readRows('ছাত্র নথি').filter(function (r) { return parseInt(r[0], 10) === parseInt(row, 10); })
      .map(function (r) { return { title: s(r[1]), link: s(r[2]), date: s(r[3]) }; });
    var ledger = buildLedger_(st);
    var totalPaid = payments.filter(function (p) { return p.status !== 'বাতিল'; }).reduce(function (a, p) { return a + p.amount; }, 0);
    return ok({
      student: st, details: details, payments: payments, attendanceSummary: attSummary,
      marks: marks, documents: documents, ledger: ledger,
      totalPaid: totalPaid, totalDue: ledger.totalDue
    });
  } catch (e) { return fail(e.message); }
}

// ============================ ড্যাশবোর্ড ============================
function apiGetDashboard(month, token) {
  try {
    checkAuth_(token);
    var m = s(month) || currentMonthStr();
    var students = listStudents_();
    var active = students.filter(function (st) { return st.status !== 'নিষ্ক্রিয়'; });
    var teachers = listTeachers_();
    var payments = listPayments_().filter(function (p) { return p.status !== 'বাতিল'; });
    var fees = feeSetupMap_();
    var expected = 0, collected = 0, paidCount = 0, dueCount = 0, totalDueAmount = 0;
    var paidStudentsThisMonth = {};
    payments.forEach(function (p) {
      if (p.month === m && isTuitionHead(p.head)) { collected += p.amount; paidStudentsThisMonth[p.studentName + '|' + p.roll] = true; }
    });
    var pendingFees = [];
    active.forEach(function (st) {
      var fee = st.monthlyFee || fees[st.className] || DEFAULT_FEES[st.className] || 0;
      var ledger = buildLedger_(st);
      expected += fee;
      totalDueAmount += ledger.totalDue;
      if (paidStudentsThisMonth[st.name + '|' + st.roll]) paidCount++;
      else {
        dueCount++;
        pendingFees.push({ row: st.row, name: st.name, className: st.className, roll: st.roll, mobile: st.mobile, monthlyFee: fee, due: ledger.totalDue, paidThrough: ledger.paidThrough });
      }
    });
    var expenses = listExpenses_().filter(function (e) { return s(e.date).substring(0, 7) === m; });
    var totalExpenses = expenses.reduce(function (a, e) { return a + e.amount; }, 0);
    var teacherSalary = readRows('শিক্ষক বেতন').filter(function (r) { return s(r[3]) === m; }).reduce(function (a, r) { return a + num(r[4]); }, 0);
    var net = collected - totalExpenses - teacherSalary;
    var recentPayments = payments.slice().sort(function (a, b) { return s(b.date).localeCompare(s(a.date)); }).slice(0, 10);
    // শেষ ৭ দিনের হাজিরা
    var attendance7 = [];
    for (var i = 6; i >= 0; i--) {
      var dStr = addDaysStr(todayDhaka(), -i);
      var dayRows = readRows('ছাত্র হাজিরা').filter(function (r) { return s(r[0]) === dStr; });
      var present = dayRows.filter(function (r) { return s(r[5]) === 'উপস্থিত' || s(r[5]) === 'দেরি'; }).length;
      attendance7.push({ date: dStr, labelBn: dateLabelBn(dStr), present: present, total: dayRows.length });
    }
    // বছরের মাসভিত্তিক আদায়
    var year = m.substring(0, 4);
    var feeByMonth = [];
    for (var mm = 1; mm <= 12; mm++) {
      var ym = year + '-' + pad2(mm);
      var coll = payments.filter(function (p) { return p.month === ym && isTuitionHead(p.head); }).reduce(function (a, p) { return a + p.amount; }, 0);
      var pend = 0;
      active.forEach(function (st) {
        var adm = s(st.admissionDate) ? String(st.admissionDate).substring(0, 7) : year + '-01';
        if (ym >= adm && ym <= currentMonthStr()) {
          var fee = st.monthlyFee || fees[st.className] || 0;
          var paidM = (paidByMonth_(st.name, st.roll)[ym] || 0);
          pend += Math.max(0, fee - paidM);
        }
      });
      feeByMonth.push({ month: ym, labelBn: MONTHS_BN[mm - 1], collected: coll, pending: pend });
    }
    var classPerformance = CLASS_ORDER.map(function (cls) {
      var clsStudents = active.filter(function (st) { return st.className === cls; });
      var attRows = readRows('ছাত্র হাজিরা').filter(function (r) { return normalizeClass(r[1]) === cls; });
      var attRate = attRows.length ? Math.round(attRows.filter(function (r) { return s(r[5]) === 'উপস্থিত' || s(r[5]) === 'দেরি'; }).length / attRows.length * 100) : 0;
      var collCls = payments.filter(function (p) { return p.className === cls && p.month === m && isTuitionHead(p.head); }).reduce(function (a, p) { return a + p.amount; }, 0);
      return { className: cls, students: clsStudents.length, attendanceRate: attRate, collected: collCls };
    });
    var upcomingExams = readRows('পরীক্ষার রুটিন').map(function (r) { return { exam: s(r[0]), className: normalizeClass(r[1]), subject: s(r[2]), date: s(r[3]), room: s(r[4]), time: s(r[5]) }; })
      .filter(function (e) { return e.date >= todayDhaka(); }).sort(function (a, b) { return s(a.date).localeCompare(s(b.date)); }).slice(0, 10);
    return ok({
      activeStudents: active.length, totalStudents: students.length, totalTeachers: teachers.length,
      expected: expected, collected: collected, dueCount: dueCount, paidCount: paidCount,
      totalDueAmount: totalDueAmount, totalExpenses: totalExpenses, teacherSalaryForMonth: teacherSalary,
      net: net, recentPayments: recentPayments, attendance7: attendance7, feeByMonth: feeByMonth,
      classPerformance: classPerformance, upcomingExams: upcomingExams, pendingFees: pendingFees.slice(0, 50)
    });
  } catch (e) { return fail(e.message); }
}

// ============================ ব্যয় ============================
function apiAddExpense(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.description)) return fail('বিবরণ দিন।');
  if (num(d.amount) <= 0) return fail('টাকার পরিমাণ সঠিক নয়।');
  return withLock_(function () {
    var voucher = s(d.voucherNo);
    if (voucher) {
      var dup = listExpenses_().some(function (e) { return s(e.date) === s(d.date) && e.amount === num(d.amount) && s(e.voucherNo) === voucher; });
      if (dup) throw new Error('এই ভাউচার নম্বরের একই তারিখ ও টাকার ব্যয় ইতিমধ্যে আছে — ডুপ্লিকেট হিসেবে সংরক্ষণ করা হয়নি।');
    }
    var note = s(d.note);
    if (d.photoDriveUrl) note = (note ? note + ' ' : '') + 'ছবি: ' + s(d.photoDriveUrl);
    getOrCreateSheet('ব্যয়', ['তারিখ', 'বিবরণ', 'খাত', 'টাকা (৳)', 'মন্তব্য', 'ভেন্ডর', 'মাধ্যম', 'ভাউচার নং', 'রেফ নং']);
    var sh = getSheet('ব্যয়');
    sh.appendRow([s(d.date) || todayDhaka(), s(d.description), s(d.head), num(d.amount), note, s(d.vendor), s(d.method), voucher, s(d.refNo)]);
    invalidateCache_();
    return ok({ row: sh.getLastRow() });
  });
}
function apiUpdateExpense(row, d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row) return fail('ব্যয় নির্বাচন করুন।');
  return withLock_(function () {
    var all = listExpenses_();
    var cur = null;
    all.forEach(function (e) { if (e.row === parseInt(row, 10)) cur = e; });
    if (!cur) throw new Error('ব্যয় পাওয়া যায়নি।');
    var voucher = d.voucherNo !== undefined ? s(d.voucherNo) : cur.voucherNo;
    if (voucher) {
      var dup = all.some(function (e) {
        return e.row !== parseInt(row, 10) && s(e.date) === (d.date !== undefined ? s(d.date) : cur.date)
          && e.amount === (d.amount !== undefined ? num(d.amount) : cur.amount) && s(e.voucherNo) === voucher;
      });
      if (dup) throw new Error('এই ভাউচার নম্বরের একই তারিখ ও টাকার ব্যয় ইতিমধ্যে আছে।');
    }
    var note = d.note !== undefined ? s(d.note) : cur.note;
    if (d.photoDriveUrl) note = (note ? note + ' ' : '') + 'ছবি: ' + s(d.photoDriveUrl);
    getSheet('ব্যয়').getRange(parseInt(row, 10), 1, 1, 9).setValues([[
      d.date !== undefined ? s(d.date) : cur.date,
      d.description !== undefined ? s(d.description) : cur.description,
      d.head !== undefined ? s(d.head) : cur.head,
      d.amount !== undefined ? num(d.amount) : cur.amount,
      note,
      d.vendor !== undefined ? s(d.vendor) : cur.vendor,
      d.method !== undefined ? s(d.method) : cur.method,
      voucher,
      d.refNo !== undefined ? s(d.refNo) : cur.refNo
    ]]);
    invalidateCache_();
    return ok({ row: parseInt(row, 10) });
  });
}
function apiDeleteExpense(row, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row) return fail('ব্যয় নির্বাচন করুন।');
  return withLock_(function () {
    getSheet('ব্যয়').deleteRow(parseInt(row, 10));
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiListExpenses(filter, token) {
  try {
    checkAuth_(token);
    filter = filter || {};
    var rows = listExpenses_().filter(function (e) {
      if (filter.month && s(e.date).substring(0, 7) !== s(filter.month)) return false;
      if (filter.head && e.head !== s(filter.head)) return false;
      if (filter.search && (e.description + ' ' + e.vendor + ' ' + e.note).indexOf(s(filter.search)) < 0) return false;
      return true;
    });
    rows.sort(function (a, b) { return s(b.date).localeCompare(s(a.date)); });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}
function getOrCreateDriveFolder_(name) {
  var folders = DriveApp.getFoldersByName(name);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(name);
}
function apiUploadExpensePhoto(base64, fileName, mimeType, token) {
  try {
    checkAuth_(token);
    if (!base64) return fail('ছবি পাওয়া যায়নি।');
    var bytes = Utilities.base64Decode(String(base64).split(',').pop());
    var blob = Utilities.newBlob(bytes, mimeType || 'image/jpeg', fileName || ('receipt-' + Date.now() + '.jpg'));
    var folder = getOrCreateDriveFolder_('QAP ব্যয়ের রশিদ');
    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return ok({ url: file.getUrl(), fileId: file.getId() });
  } catch (e) { return fail(e.message); }
}

// ============================ শিক্ষক ============================
function apiAddTeacher(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.name)) return fail('শিক্ষকের নাম দিন।');
  return withLock_(function () {
    var maxN = 0;
    listTeachers_().forEach(function (t) {
      var n = parseInt(s(t.employeeId).replace(/[^\d]/g, ''), 10);
      if (!isNaN(n) && n > maxN) maxN = n;
    });
    var empId = 'QAP-T-' + pad2(maxN + 1);
    var sh = getOrCreateSheet('শিক্ষক', ['নাম', 'মোবাইল', 'টোকেন', 'মাসিক বেতন (৳)', 'কর্মী আইডি', 'ইমেইল', 'পদবি', 'বিভাগ', 'যোগদানের তারিখ', 'লিঙ্গ', 'রক্তের গ্রুপ', 'ঠিকানা', 'ছবি']);
    // টোকেন কলাম (C) ইচ্ছাকৃতভাবে খালি রাখা হয় — কখনো স্পর্শ করা হয় না।
    sh.appendRow([s(d.name), s(d.mobile), '', num(d.monthlySalary), empId, s(d.email), s(d.designation), s(d.department), s(d.joiningDate) || todayDhaka(), s(d.gender), s(d.bloodGroup), s(d.address), s(d.photo)]);
    invalidateCache_();
    return ok({ row: sh.getLastRow(), employeeId: empId });
  });
}
function apiUpdateTeacher(row, d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row) return fail('শিক্ষক নির্বাচন করুন।');
  return withLock_(function () {
    var cur = null;
    listTeachers_().forEach(function (t) { if (t.row === parseInt(row, 10)) cur = t; });
    if (!cur) throw new Error('শিক্ষক পাওয়া যায়নি।');
    var sh = getSheet('শিক্ষক');
    var r = parseInt(row, 10);
    var vals = {
      1: d.name !== undefined ? s(d.name) : cur.name,
      2: d.mobile !== undefined ? s(d.mobile) : cur.mobile,
      4: d.monthlySalary !== undefined ? num(d.monthlySalary) : cur.monthlySalary,
      5: cur.employeeId,
      6: d.email !== undefined ? s(d.email) : cur.email,
      7: d.designation !== undefined ? s(d.designation) : cur.designation,
      8: d.department !== undefined ? s(d.department) : cur.department,
      9: d.joiningDate !== undefined ? s(d.joiningDate) : cur.joiningDate,
      10: d.gender !== undefined ? s(d.gender) : cur.gender,
      11: d.bloodGroup !== undefined ? s(d.bloodGroup) : cur.bloodGroup,
      12: d.address !== undefined ? s(d.address) : cur.address,
      13: d.photo !== undefined ? s(d.photo) : cur.photo
    };
    Object.keys(vals).forEach(function (c) { sh.getRange(r, parseInt(c, 10)).setValue(vals[c]); });
    // কলাম ৩ (টোকেন) স্পর্শ করা হয় না।
    invalidateCache_();
    return ok({ row: r });
  });
}
function apiDeleteTeacher(row, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row) return fail('শিক্ষক নির্বাচন করুন।');
  return withLock_(function () {
    getSheet('শিক্ষক').deleteRow(parseInt(row, 10));
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiRecordTeacherSalary(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !d.teacherRow) return fail('শিক্ষক নির্বাচন করুন।');
  if (num(d.amount) <= 0) return fail('টাকার পরিমাণ সঠিক নয়।');
  return withLock_(function () {
    var teacher = null;
    listTeachers_().forEach(function (t) { if (t.row === parseInt(d.teacherRow, 10)) teacher = t; });
    if (!teacher) throw new Error('শিক্ষক পাওয়া যায়নি।');
    getOrCreateSheet('শিক্ষক বেতন', ['তারিখ', 'শিক্ষকের নাম', 'মোবাইল', 'মাস', 'টাকা (৳)', 'মাধ্যম', 'মন্তব্য']);
    var sh = getSheet('শিক্ষক বেতন');
    sh.appendRow([s(d.date) || todayDhaka(), teacher.name, teacher.mobile, s(d.month) || currentMonthStr(), num(d.amount), s(d.method) || 'নগদ', s(d.note)]);
    invalidateCache_();
    return ok({ row: sh.getLastRow() });
  });
}
function apiListTeacherSalaries(filter, token) {
  try {
    checkAuth_(token);
    filter = filter || {};
    var rows = readRowsWithRowNo('শিক্ষক বেতন').map(function (item) {
      var r = item.values;
      return { row: item.row, date: s(r[0]), teacherName: s(r[1]), mobile: s(r[2]), month: s(r[3]), amount: num(r[4]), method: s(r[5]), note: s(r[6]) };
    }).filter(function (e) {
      if (filter.month && e.month !== s(filter.month)) return false;
      if (filter.teacherName && e.teacherName !== s(filter.teacherName)) return false;
      if (filter.teacherRow) {
        var t = null;
        listTeachers_().forEach(function (x) { if (x.row === parseInt(filter.teacherRow, 10)) t = x; });
        if (t && e.teacherName !== t.name) return false;
      }
      return true;
    });
    rows.sort(function (a, b) { return s(b.date).localeCompare(s(a.date)); });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}
function apiSaveTeacherPermission(teacherRow, permissions, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () {
    var teacher = null;
    listTeachers_().forEach(function (t) { if (t.row === parseInt(teacherRow, 10)) teacher = t; });
    if (!teacher) throw new Error('শিক্ষক পাওয়া যায়নি।');
    var sh = getOrCreateSheet('শিক্ষক অনুমতি', ['শিক্ষক রো', 'শিক্ষকের নাম', 'অনুমতি']);
    var vals = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getDisplayValues();
    var found = false;
    for (var i = 1; i < vals.length; i++) {
      if (parseInt(vals[i][0], 10) === parseInt(teacherRow, 10)) {
        sh.getRange(i + 1, 3).setValue(JSON.stringify(permissions || {}));
        found = true;
      }
    }
    if (!found) sh.appendRow([parseInt(teacherRow, 10), teacher.name, JSON.stringify(permissions || {})]);
    invalidateCache_();
    return ok({});
  });
}
function apiGetTeacherPermissions(teacherRow, token) {
  try {
    checkAuth_(token);
    var rows = readRows('শিক্ষক অনুমতি');
    for (var i = 0; i < rows.length; i++) {
      if (parseInt(rows[i][0], 10) === parseInt(teacherRow, 10)) {
        try { return ok(JSON.parse(s(rows[i][2]) || '{}')); } catch (e) { return ok({}); }
      }
    }
    return ok({});
  } catch (e) { return fail(e.message); }
}

// ============================ হাজিরা ============================
function attendanceShiftFor_(dateStr, className) {
  var shifts = readRows('হাজিরা সূচি');
  var def = { shift: 'সকাল', onTimeStart: '07:00', onTimeEnd: '08:00', lateEnd: '09:00', absentFrom: '09:00', checkOutFrom: '09:00', classes: '' };
  // অভিযান (campaign) ওভাররাইড
  var campaigns = readRows('হাজিরা অভিযান');
  for (var i = 0; i < campaigns.length; i++) {
    var c = campaigns[i];
    if (s(c[10]) === 'স্থগিত' || s(c[10]) === 'হ্যাঁ') continue;
    if (dateStr >= s(c[1]) && dateStr <= s(c[2])) {
      var clsList = s(c[9]);
      if (!clsList || clsList.indexOf(className) >= 0 || clsList === 'সব') {
        return { shift: s(c[0]), onTimeStart: s(c[4]), onTimeEnd: s(c[5]), lateEnd: s(c[6]), absentFrom: s(c[7]), checkOutFrom: s(c[8]), classes: clsList, campaign: s(c[0]) };
      }
    }
  }
  if (shifts.length) {
    var r = shifts[0];
    return { shift: s(r[0]) || def.shift, onTimeStart: s(r[1]) || def.onTimeStart, onTimeEnd: s(r[2]) || def.onTimeEnd, lateEnd: s(r[3]) || def.lateEnd, absentFrom: s(r[4]) || def.absentFrom, checkOutFrom: s(r[5]) || def.checkOutFrom, classes: s(r[6]) };
  }
  return def;
}
function apiGetStudentAttendanceDay(className, date, token) {
  try {
    checkAuth_(token);
    var cls = normalizeClass(className);
    var dStr = s(date) || todayDhaka();
    var students = listStudents_().filter(function (st) { return st.className === cls && st.status !== 'নিষ্ক্রিয়'; });
    var saved = {};
    readRows('ছাত্র হাজিরা').forEach(function (r) {
      if (s(r[0]) === dStr && normalizeClass(r[1]) === cls) saved[s(r[4])] = { status: s(r[5]), checkIn: s(r[6]), checkOut: s(r[7]), source: s(r[8]) };
    });
    var entries = students.map(function (st) {
      var sv = saved[st.roll] || {};
      return { studentRow: st.row, name: st.name, roll: st.roll, status: sv.status || '', checkIn: sv.checkIn || '', checkOut: sv.checkOut || '' };
    });
    return ok({ date: dStr, className: cls, shift: attendanceShiftFor_(dStr, cls), entries: entries });
  } catch (e) { return fail(e.message); }
}
function apiSaveStudentAttendanceDay(className, date, entries, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!entries || !entries.length) return fail('কোনো হাজিরা দেওয়া হয়নি।');
  var cls = normalizeClass(className);
  var dStr = s(date) || todayDhaka();
  var shift = attendanceShiftFor_(dStr, cls);
  return withLock_(function () {
    var sh = getOrCreateSheet('ছাত্র হাজিরা', ['তারিখ', 'শ্রেণি', 'শাখা', 'ছাত্রের নাম', 'রোল', 'অবস্থা', 'চেক-ইন', 'চেক-আউট', 'উৎস']);
    var students = {};
    listStudents_().forEach(function (st) { students[st.row] = st; });
    var existing = readRowsWithRowNo('ছাত্র হাজিরা');
    var index = {};
    existing.forEach(function (item) {
      if (s(item.values[0]) === dStr && normalizeClass(item.values[1]) === cls) index[s(item.values[4])] = item.row;
    });
    entries.forEach(function (en) {
      var st = students[en.studentRow];
      if (!st) return;
      var status = s(en.status) || 'অনুপস্থিত';
      if (s(en.checkIn) && shift.lateEnd && s(en.checkIn) > shift.lateEnd && status !== 'ছুটি') status = 'দেরি';
      var rowVals = [dStr, cls, st.program || '', st.name, st.roll, status, s(en.checkIn), s(en.checkOut), 'হাতে'];
      if (index[st.roll]) sh.getRange(index[st.roll], 1, 1, 9).setValues([rowVals]);
      else sh.appendRow(rowVals);
    });
    invalidateCache_();
    return ok({ saved: entries.length, shift: shift });
  });
}
function apiMarkTeacherAttendance(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !d.teacherRow) return fail('শিক্ষক নির্বাচন করুন।');
  var settings = getSettingsMap_();
  var lateTime = s(settings['হাজিরা দেরির সময়']) || '09:00';
  return withLock_(function () {
    var teacher = null;
    listTeachers_().forEach(function (t) { if (t.row === parseInt(d.teacherRow, 10)) teacher = t; });
    if (!teacher) throw new Error('শিক্ষক পাওয়া যায়নি।');
    var dateStr = s(d.date) || todayDhaka();
    var timeStr = s(d.time) || timeDhaka();
    var status = s(d.status) || 'উপস্থিত';
    if (status !== 'ছুটি' && timeStr > lateTime) status = 'দেরি';
    var sh = getOrCreateSheet('শিক্ষক হাজিরা', ['তারিখ', 'শিক্ষকের নাম', 'মোবাইল', 'সময়', 'অবস্থা', 'দূরত্ব (মিটার)', 'কারণ']);
    var existing = readRowsWithRowNo('শিক্ষক হাজিরা');
    var foundRow = 0;
    existing.forEach(function (item) {
      if (s(item.values[0]) === dateStr && s(item.values[1]) === teacher.name) foundRow = item.row;
    });
    var vals = [dateStr, teacher.name, teacher.mobile, timeStr, status, s(d.distance) || '', s(d.reason) || ''];
    if (foundRow) sh.getRange(foundRow, 1, 1, 7).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({ status: status, date: dateStr });
  });
}
function apiListTeacherAttendance(date, token) {
  try {
    checkAuth_(token);
    var dStr = s(date) || todayDhaka();
    var rows = readRows('শিক্ষক হাজিরা').filter(function (r) { return s(r[0]) === dStr; })
      .map(function (r) { return { date: s(r[0]), teacherName: s(r[1]), mobile: s(r[2]), time: s(r[3]), status: s(r[4]), distance: s(r[5]), reason: s(r[6]) }; });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}

// ============================ বিষয় / শ্রেণি / সেকশন / সেশন / গ্রেড / ছাড় ============================
function apiSaveSubject(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.name)) return fail('বিষয়ের নাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('বিষয়', ['বিষয়', 'কোড', 'শ্রেণি', 'ধরন']);
    var className = normalizeClass(d.className);
    var rows = readRowsWithRowNo('বিষয়');
    var targetRow = 0;
    if (d.id) {
      rows.forEach(function (item) { if (item.row === parseInt(d.id, 10)) targetRow = item.row; });
    }
    if (!targetRow) {
      rows.forEach(function (item) {
        if (s(item.values[0]) === s(d.name) && normalizeClass(item.values[2]) === className) targetRow = item.row;
      });
    }
    var vals = [s(d.name), s(d.code), className, s(d.type) || 'Theory'];
    if (targetRow) sh.getRange(targetRow, 1, 1, 4).setValues([vals]);
    else { sh.appendRow(vals); targetRow = sh.getLastRow(); }
    invalidateCache_();
    return ok({ id: targetRow });
  });
}
function apiDeleteSubject(id, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!id) return fail('বিষয় নির্বাচন করুন।');
  return withLock_(function () {
    getSheet('বিষয়').deleteRow(parseInt(id, 10));
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiSaveClass(name, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  var cls = normalizeClass(name);
  if (!cls) return fail('শ্রেণির নাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('ক্লাস তালিকা', ['শ্রেণি', 'মন্তব্য']);
    var exists = readRows('ক্লাস তালিকা').some(function (r) { return normalizeClass(r[0]) === cls; });
    if (!exists) sh.appendRow([cls, '']);
    var feeSh = getOrCreateSheet('ফি সেটআপ', ['শ্রেণি', 'মাসিক বেতন (৳)', 'ভর্তি ফি (৳)', 'অন্যান্য ফি (৳)', 'মন্তব্য']);
    var feeExists = readRows('ফি সেটআপ').some(function (r) { return normalizeClass(r[0]) === cls; });
    if (!feeExists) feeSh.appendRow([cls, DEFAULT_FEES[cls] || 0, 0, 0, '']);
    invalidateCache_();
    return ok({ className: cls });
  });
}
function apiDeleteClass(name, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  var cls = normalizeClass(name);
  return withLock_(function () {
    var enrolled = listStudents_().some(function (st) { return st.className === cls; });
    if (enrolled) throw new Error('এই শ্রেণিতে ছাত্র ভর্তি আছে — আগে তাদের সরান, তারপর শ্রেণি মুছুন।');
    var feeUsed = readRows('ফি সেটআপ').some(function (r) { return normalizeClass(r[0]) === cls; });
    if (feeUsed) throw new Error('এই শ্রেণির ফি সেটআপ আছে — আগে ফি সেটআপ থেকে সরান।');
    var sh = getSheet('ক্লাস তালিকা');
    if (sh) {
      var rows = readRowsWithRowNo('ক্লাস তালিকা');
      rows.forEach(function (item) { if (normalizeClass(item.values[0]) === cls) sh.deleteRow(item.row); });
    }
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiSaveSection(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.section)) return fail('সেকশনের নাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('সেকশন', ['সেকশন', 'শ্রেণি', 'মন্তব্য']);
    var rows = readRowsWithRowNo('সেকশন');
    var target = 0;
    rows.forEach(function (item) { if (s(item.values[0]) === s(d.section) && normalizeClass(item.values[1]) === normalizeClass(d.className)) target = item.row; });
    var vals = [s(d.section), normalizeClass(d.className), s(d.note)];
    if (target) sh.getRange(target, 1, 1, 3).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({});
  });
}
function apiSaveSession(year, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!s(year)) return fail('শিক্ষাবর্ষ দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('সেশন', ['শিক্ষাবর্ষ', 'বর্তমান', 'মন্তব্য']);
    var exists = readRows('সেশন').some(function (r) { return s(r[0]) === s(year); });
    if (!exists) sh.appendRow([s(year), '', '']);
    invalidateCache_();
    return ok({ year: s(year) });
  });
}
function apiSetCurrentSession(year, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () {
    var sh = getOrCreateSheet('সেশন', ['শিক্ষাবর্ষ', 'বর্তমান', 'মন্তব্য']);
    var rows = readRowsWithRowNo('সেশন');
    var found = false;
    rows.forEach(function (item) {
      var isCur = s(item.values[0]) === s(year);
      sh.getRange(item.row, 2).setValue(isCur ? 'হ্যাঁ' : '');
      if (isCur) found = true;
    });
    if (!found) sh.appendRow([s(year), 'হ্যাঁ', '']);
    invalidateCache_();
    return ok({ year: s(year) });
  });
}
function apiSaveGrade(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.grade)) return fail('গ্রেড দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('গ্রেড', ['গ্রেড', 'পয়েন্ট', 'সর্বনিম্ন নম্বর', 'সর্বোচ্চ নম্বর', 'মন্তব্য']);
    var rows = readRowsWithRowNo('গ্রেড');
    var target = 0;
    rows.forEach(function (item) { if (s(item.values[0]) === s(d.grade)) target = item.row; });
    var vals = [s(d.grade), num(d.point), num(d.min), num(d.max), s(d.note)];
    if (target) sh.getRange(target, 1, 1, 5).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({});
  });
}
function apiGetGrades(token) {
  try {
    checkAuth_(token);
    var rows = readRows('গ্রেড');
    if (!rows.length) {
      return ok([
        { grade: 'A+', point: 5.00, min: 80, max: 100, note: '' },
        { grade: 'A', point: 4.00, min: 70, max: 79, note: '' },
        { grade: 'A-', point: 3.50, min: 60, max: 69, note: '' },
        { grade: 'B', point: 3.00, min: 50, max: 59, note: '' },
        { grade: 'C', point: 2.00, min: 40, max: 49, note: '' },
        { grade: 'F', point: 0.00, min: 0, max: 39, note: '' }
      ]);
    }
    return ok(rows.map(function (r) { return { grade: s(r[0]), point: num(r[1]), min: num(r[2]), max: num(r[3]), note: s(r[4]) }; }));
  } catch (e) { return fail(e.message); }
}
function apiSaveConcessionType(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.type)) return fail('ছাড়ের ধরন দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('ফি ছাড়', ['ছাত্র রো', 'ছাত্রের নাম', 'ধরন', 'শতাংশ']);
    // ধরন-মাত্র রেকর্ড: ছাত্র রো খালি রেখে ধরন সংরক্ষণ (টাইপ তালিকা হিসেবে)
    var exists = readRows('ফি ছাড়').some(function (r) { return s(r[0]) === '' && s(r[2]) === s(d.type); });
    if (!exists) sh.appendRow(['', '', s(d.type), num(d.percent)]);
    invalidateCache_();
    return ok({});
  });
}
function apiSetStudentConcession(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !d.studentRow) return fail('ছাত্র নির্বাচন করুন।');
  return withLock_(function () {
    var st = getStudentByRow_(d.studentRow);
    if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
    var sh = getOrCreateSheet('ফি ছাড়', ['ছাত্র রো', 'ছাত্রের নাম', 'ধরন', 'শতাংশ']);
    var rows = readRowsWithRowNo('ফি ছাড়');
    var target = 0;
    rows.forEach(function (item) { if (parseInt(item.values[0], 10) === parseInt(d.studentRow, 10)) target = item.row; });
    var vals = [parseInt(d.studentRow, 10), st.name, s(d.type), num(d.percent)];
    if (target) sh.getRange(target, 1, 1, 4).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({});
  });
}
function apiGetConcessions(token) {
  try {
    checkAuth_(token);
    var rows = readRows('ফি ছাড়').map(function (r) { return { studentRow: s(r[0]) ? parseInt(r[0], 10) : null, studentName: s(r[1]), type: s(r[2]), percent: num(r[3]) }; });
    var types = [];
    rows.forEach(function (r) { if (r.studentRow === null && r.type && types.indexOf(r.type) < 0) types.push(r.type); });
    return ok({ concessions: rows.filter(function (r) { return r.studentRow !== null; }), types: types });
  } catch (e) { return fail(e.message); }
}

// ============================ ফি সেটআপ / ক্যাটাগরি ============================
function apiSaveFeeSetup(className, monthlyFee, admissionFee, otherFee, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  var cls = normalizeClass(className);
  if (!cls) return fail('শ্রেণি নির্বাচন করুন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('ফি সেটআপ', ['শ্রেণি', 'মাসিক বেতন (৳)', 'ভর্তি ফি (৳)', 'অন্যান্য ফি (৳)', 'মন্তব্য']);
    var rows = readRowsWithRowNo('ফি সেটআপ');
    var target = 0;
    rows.forEach(function (item) { if (normalizeClass(item.values[0]) === cls) target = item.row; });
    var vals = [cls, num(monthlyFee), num(admissionFee), num(otherFee), ''];
    if (target) sh.getRange(target, 1, 1, 5).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({ className: cls, monthlyFee: num(monthlyFee) });
  });
}
function apiSaveFeeCategory(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.name)) return fail('ক্যাটাগরির নাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('ফি ক্যাটাগরি', ['নাম', 'অবস্থা', 'বিবরণ']);
    var rows = readRowsWithRowNo('ফি ক্যাটাগরি');
    var target = 0;
    rows.forEach(function (item) { if (s(item.values[0]) === s(d.name)) target = item.row; });
    var vals = [s(d.name), s(d.status) || 'সক্রিয়', s(d.description)];
    if (target) sh.getRange(target, 1, 1, 3).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({});
  });
}
function apiDeleteFeeCategory(name, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  var nm = s(name);
  if (nm === TUITION_HEAD || nm === 'বেতন') return fail('বেতন ক্যাটাগরি মোছা যাবে না।');
  return withLock_(function () {
    var used = listPayments_().some(function (p) { return p.head === nm; });
    if (used) throw new Error('এই ক্যাটাগরিতে রসিদ আছে — মোছা যাবে না।');
    var sh = getSheet('ফি ক্যাটাগরি');
    if (!sh) throw new Error('ফি ক্যাটাগরি ট্যাব পাওয়া যায়নি।');
    var rows = readRowsWithRowNo('ফি ক্যাটাগরি');
    var deleted = false;
    rows.forEach(function (item) { if (s(item.values[0]) === nm) { sh.deleteRow(item.row); deleted = true; } });
    if (!deleted) throw new Error('ক্যাটাগরি পাওয়া যায়নি।');
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiSaveExpenseCategory(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.name)) return fail('ক্যাটাগরির নাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('ব্যয় ক্যাটাগরি', ['নাম', 'অবস্থা', 'বিবরণ']);
    var rows = readRowsWithRowNo('ব্যয় ক্যাটাগরি');
    var target = 0;
    rows.forEach(function (item) { if (s(item.values[0]) === s(d.name)) target = item.row; });
    var vals = [s(d.name), s(d.status) || 'সক্রিয়', s(d.description)];
    if (target) sh.getRange(target, 1, 1, 3).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({});
  });
}
function apiDeleteExpenseCategory(name, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  var nm = s(name);
  return withLock_(function () {
    var used = listExpenses_().some(function (e) { return e.head === nm; });
    if (used) throw new Error('এই ক্যাটাগরিতে ব্যয় আছে — মোছা যাবে না।');
    var sh = getSheet('ব্যয় ক্যাটাগরি');
    if (!sh) throw new Error('ব্যয় ক্যাটাগরি ট্যাব পাওয়া যায়নি।');
    var rows = readRowsWithRowNo('ব্যয় ক্যাটাগরি');
    var deleted = false;
    rows.forEach(function (item) { if (s(item.values[0]) === nm) { sh.deleteRow(item.row); deleted = true; } });
    if (!deleted) throw new Error('ক্যাটাগরি পাওয়া যায়নি।');
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiSaveFeeAssignment(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.className)) return fail('শ্রেণি নির্বাচন করুন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('ফি অ্যাসাইনমেন্ট', ['সেশন', 'শ্রেণি', 'ক্যাটাগরি', 'মাস', 'টাকা (৳)', 'মন্তব্য']);
    var rows = readRowsWithRowNo('ফি অ্যাসাইনমেন্ট');
    var target = 0;
    rows.forEach(function (item) {
      if (s(item.values[0]) === s(d.session) && normalizeClass(item.values[1]) === normalizeClass(d.className)
        && s(item.values[2]) === s(d.category) && s(item.values[3]) === s(d.month)) target = item.row;
    });
    var vals = [s(d.session) || SESSION_YEAR, normalizeClass(d.className), s(d.category), s(d.month), num(d.amount), s(d.note)];
    if (target) sh.getRange(target, 1, 1, 6).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({});
  });
}

// ============================ রুটিন ============================
function apiSaveRoutine(diff, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!diff) return fail('রুটিনের পরিবর্তন পাওয়া যায়নি।');
  return withLock_(function () {
    var cells = diff.cells || [];
    var cleared = diff.cleared || [];
    var periodTimes = diff.periodTimes || [];
    var removedPeriods = diff.removedPeriods || [];
    // (1) শিক্ষক-সংঘর্ষ যাচাই — আগত সেল + বিদ্যমান সব সেল মিলিয়ে
    var existing = readRoutineRows_();
    var booking = {}; // dayIndex|period -> {teacher, className}
    var conflicts = [];
    function bookKey(dayIndex, period) { return dayIndex + '|' + period; }
    function noteBooking(dayIndex, period, teacher, className, source) {
      if (!teacher) return;
      var k = bookKey(dayIndex, period);
      if (booking[k] && booking[k].teacher === teacher && booking[k].className !== className) {
        conflicts.push({ teacher: teacher, dayIndex: dayIndex, day: dayNameFromIndex(dayIndex), period: period, classA: booking[k].className, classB: className, source: source });
      } else if (!booking[k]) {
        booking[k] = { teacher: teacher, className: className };
      }
    }
    // মুছে ফেলা / খালি করা সেলগুলো বাদ দিয়ে বিদ্যমান বুকিং তৈরি
    var clearedKeys = {};
    cleared.forEach(function (c) { clearedKeys[s(c.className) + '|' + c.dayIndex + '|' + c.period] = true; });
    var removedKeys = {};
    removedPeriods.forEach(function (rp) { removedKeys[s(rp.className) + '|' + rp.period] = true; });
    var incomingKeys = {};
    cells.forEach(function (c) { incomingKeys[s(c.className) + '|' + c.dayIndex + '|' + c.period] = true; });
    existing.forEach(function (r) {
      if (removedKeys[s(r.className) + '|' + r.period]) return;
      if (clearedKeys[s(r.className) + '|' + r.dayIndex + '|' + r.period]) return;
      if (incomingKeys[s(r.className) + '|' + r.dayIndex + '|' + r.period]) return; // আগত সেল দিয়ে প্রতিস্থাপিত হবে
      noteBooking(r.dayIndex, r.period, r.teacher, r.className, 'saved');
    });
    cells.forEach(function (c) {
      if (s(c.subject) || s(c.teacher)) noteBooking(parseInt(c.dayIndex, 10), parseInt(c.period, 10), s(c.teacher), s(c.className), 'incoming');
    });
    if (conflicts.length) {
      var msg = 'শিক্ষক-সংঘর্ষ: ' + conflicts.map(function (cf) {
        return cf.teacher + ' — ' + cf.day + ', পিরিয়ড ' + toBn(cf.period) + ' (' + cf.classA + ' ও ' + cf.classB + ')';
      }).join('; ');
      throw new Error(msg);
    }
    var sh = getOrCreateSheet('রুটিন', ['শ্রেণি', 'দিন', 'পিরিয়ড', 'সময়', 'বিষয়', 'শিক্ষকের নাম', 'শেষ সময়']);
    // (4) মুছে ফেলা পিরিয়ড — ওই শ্রেণি+পিরিয়ডের সব রো মুছে ফেলা (নিচ থেকে উপরে)
    if (removedPeriods.length) {
      var allRows = readRowsWithRowNo('রুটিন');
      var toDelete = [];
      allRows.forEach(function (item) {
        removedPeriods.forEach(function (rp) {
          if (normalizeClass(item.values[0]) === normalizeClass(rp.className) && intNum(item.values[2]) === parseInt(rp.period, 10)) toDelete.push(item.row);
        });
      });
      toDelete.sort(function (a, b) { return b - a; });
      toDelete.forEach(function (rn) { sh.deleteRow(rn); });
    }
    // (2) সেল upsert + খালি করা সেল (সময় রো রেখে বিষয়/শিক্ষক খালি)
    function findRow(className, dayIndex, period) {
      var rows = readRowsWithRowNo('রুটিন');
      for (var i = 0; i < rows.length; i++) {
        var v = rows[i].values;
        if (normalizeClass(v[0]) === normalizeClass(className) && dayIndexFromName(v[1]) === parseInt(dayIndex, 10) && intNum(v[2]) === parseInt(period, 10)) return rows[i].row;
      }
      return 0;
    }
    function timeFor(period) {
      for (var i = 0; i < periodTimes.length; i++) if (parseInt(periodTimes[i].period, 10) === parseInt(period, 10)) return periodTimes[i];
      for (var j = 0; j < GLOBAL_PERIOD_TIMES.length; j++) if (GLOBAL_PERIOD_TIMES[j].period === parseInt(period, 10)) return GLOBAL_PERIOD_TIMES[j];
      return { start: '', end: '' };
    }
    cleared.forEach(function (c) {
      var rn = findRow(c.className, c.dayIndex, c.period);
      if (rn) { sh.getRange(rn, 5).setValue(''); sh.getRange(rn, 6).setValue(''); }
    });
    cells.forEach(function (c) {
      var dayName = dayNameFromIndex(c.dayIndex);
      var t = timeFor(c.period);
      var rn = findRow(c.className, c.dayIndex, c.period);
      var vals = [s(c.className), dayName, parseInt(c.period, 10), s(t.start), s(c.subject), s(c.teacher), s(t.end)];
      if (rn) sh.getRange(rn, 1, 1, 7).setValues([vals]);
      else sh.appendRow(vals);
    });
    // (3) periodTimes — ওই পিরিয়ডের বিদ্যমান সব রোতে (সব শ্রেণি) একই সময় লেখা
    periodTimes.forEach(function (pt) {
      var rows = readRowsWithRowNo('রুটিন');
      rows.forEach(function (item) {
        if (intNum(item.values[2]) === parseInt(pt.period, 10)) {
          sh.getRange(item.row, 4).setValue(s(pt.start));
          sh.getRange(item.row, 7).setValue(s(pt.end));
        }
      });
    });
    // (5) rangeDays / rangeStart → সেটিংস
    if (diff.rangeDays !== undefined && diff.rangeDays !== null) {
      var rd = parseInt(diff.rangeDays, 10);
      if (rd >= 1 && rd <= 31) setSettingRaw_('রুটিনের দিন সংখ্যা', String(rd));
    }
    if (diff.rangeStart) setSettingRaw_('রুটিনের শুরুর তারিখ', s(diff.rangeStart));
    invalidateCache_();
    return ok({ routine: buildRoutineData_() });
  });
}
function apiGetRoutine(token) {
  try {
    checkAuth_(token);
    return ok(buildRoutineData_());
  } catch (e) { return fail(e.message); }
}
function apiGetTeacherRoutine(teacherName, token) {
  try {
    checkAuth_(token);
    var rows = readRoutineRows_().filter(function (r) { return s(r.teacher) === s(teacherName) && s(r.subject); });
    rows.sort(function (a, b) { return (a.dayIndex - b.dayIndex) || (a.period - b.period); });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}

// ============================ হোমওয়ার্ক / নোটিশ / ম্যাটেরিয়াল / চ্যাট ============================
function apiAddHomework(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.title)) return fail('শিরোনাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('হোমওয়ার্ক', ['তারিখ', 'শ্রেণি', 'বিষয়', 'শিরোনাম', 'বিবরণ', 'জমা দেওয়ার তারিখ', 'শিক্ষক']);
    sh.appendRow([s(d.date) || todayDhaka(), normalizeClass(d.className), s(d.subject), s(d.title), s(d.description), s(d.dueDate), s(d.teacher)]);
    invalidateCache_();
    return ok({ row: sh.getLastRow() });
  });
}
function apiDeleteHomework(row, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () { getSheet('হোমওয়ার্ক').deleteRow(parseInt(row, 10)); invalidateCache_(); return ok({ deleted: true }); });
}
function apiListHomework(filter, token) {
  try {
    checkAuth_(token);
    filter = filter || {};
    var rows = readRowsWithRowNo('হোমওয়ার্ক').map(function (item) {
      var r = item.values;
      return { row: item.row, date: s(r[0]), className: normalizeClass(r[1]), subject: s(r[2]), title: s(r[3]), description: s(r[4]), dueDate: s(r[5]), teacher: s(r[6]) };
    }).filter(function (e) { if (filter.className && e.className !== normalizeClass(filter.className)) return false; return true; });
    rows.sort(function (a, b) { return s(b.date).localeCompare(s(a.date)); });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}
function apiAddNotice(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.title)) return fail('শিরোনাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('নোটিশ', ['তারিখ', 'শিরোনাম', 'বিবরণ', 'শ্রোতা']);
    sh.appendRow([s(d.date) || todayDhaka(), s(d.title), s(d.description), s(d.audience) || 'everyone']);
    invalidateCache_();
    return ok({ row: sh.getLastRow() });
  });
}
function apiDeleteNotice(row, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () { getSheet('নোটিশ').deleteRow(parseInt(row, 10)); invalidateCache_(); return ok({ deleted: true }); });
}
function apiListNotices(token) {
  try {
    checkAuth_(token);
    var rows = readRowsWithRowNo('নোটিশ').map(function (item) {
      var r = item.values;
      return { row: item.row, date: s(r[0]), title: s(r[1]), description: s(r[2]), audience: s(r[3]) || 'everyone' };
    });
    rows.sort(function (a, b) { return s(b.date).localeCompare(s(a.date)); });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}
function apiAddMaterial(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.title)) return fail('শিরোনাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('স্টাডি ম্যাটেরিয়াল', ['তারিখ', 'শিরোনাম', 'শ্রেণি', 'বিষয়', 'লিংক', 'মন্তব্য']);
    sh.appendRow([s(d.date) || todayDhaka(), s(d.title), normalizeClass(d.className), s(d.subject), s(d.link), s(d.note)]);
    invalidateCache_();
    return ok({ row: sh.getLastRow() });
  });
}
function apiDeleteMaterial(row, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () { getSheet('স্টাডি ম্যাটেরিয়াল').deleteRow(parseInt(row, 10)); invalidateCache_(); return ok({ deleted: true }); });
}
function apiListMaterials(filter, token) {
  try {
    checkAuth_(token);
    filter = filter || {};
    var rows = readRowsWithRowNo('স্টাডি ম্যাটেরিয়াল').map(function (item) {
      var r = item.values;
      return { row: item.row, date: s(r[0]), title: s(r[1]), className: normalizeClass(r[2]), subject: s(r[3]), link: s(r[4]), note: s(r[5]) };
    }).filter(function (e) { if (filter.className && e.className !== normalizeClass(filter.className)) return false; return true; });
    rows.sort(function (a, b) { return s(b.date).localeCompare(s(a.date)); });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}
function apiSendChatMessage(sender, text, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!s(text)) return fail('বার্তা লিখুন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('চ্যাট', ['তারিখ', 'সময়', 'প্রেরক', 'বার্তা']);
    sh.appendRow([todayDhaka(), timeDhaka(), s(sender) || currentEmail_(), s(text)]);
    invalidateCache_();
    return ok({ row: sh.getLastRow() });
  });
}
function apiGetChat(token) {
  try {
    checkAuth_(token);
    var rows = readRows('চ্যাট').map(function (r) { return { date: s(r[0]), time: s(r[1]), sender: s(r[2]), text: s(r[3]) }; });
    return ok(rows.slice(-100));
  } catch (e) { return fail(e.message); }
}

// ============================ SMS ============================
function apiSendSms(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.message)) return fail('মেসেজ লিখুন।');
  if (!d.to || !d.to.length) return fail('প্রাপকের মোবাইল নম্বর দিন।');
  var settings = getSettingsMap_();
  var smsToken = s(settings['SMS API টোকেন']);
  if (!smsToken) return fail('SMS API টোকেন সেট করা নেই — সেটিংস থেকে টোকেন সংরক্ষণ করুন।');
  var mobiles = d.to.map(function (m) { return s(m); }).filter(function (m) { return isValidBdMobile_(m); });
  if (!mobiles.length) return fail('কোনো বৈধ বাংলাদেশি মোবাইল নম্বর পাওয়া যায়নি (01XXXXXXXXX)।');
  var message = s(d.message);
  var type = s(d.type) || 'custom';
  var title = s(d.title) || type;
  // পাঠানো — লকের বাইরে (UrlFetchApp লকের ভেতরে নয়)।
  var res = sendGreenWebSms_(smsToken, mobiles.map(function (m) { return normalizeMobile_(m); }), message);
  var segments = smsSegments_(message);
  // লগ — ছোট লক, শুধু লেখার জন্য।
  var logRes = withLock_(function () {
    mobiles.forEach(function (m) {
      logSmsRaw_(type, title, '', m, message, segments, res.sent ? 'পাঠানো হয়েছে' : 'ব্যর্থ');
    });
    return ok({});
  });
  var balance = null;
  if (res.sent) { var b = fetchSmsBalance_(smsToken); if (b.ok) balance = b.data.balance; }
  return ok({ sent: res.sent ? mobiles.length : 0, failed: res.sent ? 0 : mobiles.length, segments: segments, balance: balance, logSaved: logRes.ok, response: res.sent ? undefined : (res.error || res.response) });
}
function fetchSmsBalance_(token) {
  try {
    var url = SMS_BALANCE_URL + '?token=' + encodeURIComponent(token) + '&balance';
    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var body = resp.getContentText();
    var bal = null;
    try { var j = JSON.parse(body); bal = j.balance !== undefined ? j.balance : (j.data !== undefined ? j.data : body); } catch (e) { bal = body; }
    return { ok: true, data: { balance: bal, raw: body } };
  } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e) }; }
}
function apiGetSmsBalance(token) {
  try {
    checkAuth_(token);
    var token = s(getSettingsMap_()['SMS API টোকেন']);
    if (!token) return fail('SMS API টোকেন সেট করা নেই।');
    var r = fetchSmsBalance_(token);
    if (!r.ok) return fail(r.error);
    return ok(r.data);
  } catch (e) { return fail(e.message); }
}
function apiGetSmsReport(token) {
  try {
    checkAuth_(token);
    var today = todayDhaka();
    var month = currentMonthStr();
    var rows = readRows('SMS লগ').map(function (r) {
      return { date: s(r[0]), time: s(r[1]), type: s(r[2]), title: s(r[3]), recipientName: s(r[4]), mobile: s(r[5]), message: s(r[6]), segments: num(r[7]), status: s(r[8]) };
    });
    var todayRows = rows.filter(function (r) { return r.date === today; });
    var monthRows = rows.filter(function (r) { return s(r.date).substring(0, 7) === month; });
    var birthdays = listStudents_().filter(function (st) {
      return st.dob && s(st.dob).substring(5, 10) === today.substring(5, 10) && st.status !== 'নিষ্ক্রিয়';
    }).map(function (st) { return { row: st.row, name: st.name, className: st.className, roll: st.roll, mobile: st.mobile, dob: st.dob }; });
    return ok({
      todayCount: todayRows.length, monthCount: monthRows.length,
      todaySent: todayRows.filter(function (r) { return r.status === 'পাঠানো হয়েছে'; }).length,
      monthSent: monthRows.filter(function (r) { return r.status === 'পাঠানো হয়েছে'; }).length,
      latest: rows.slice(-100).reverse(),
      birthdaysToday: birthdays
    });
  } catch (e) { return fail(e.message); }
}

// ============================ সেটিংস সংরক্ষণ ============================
function apiSaveSettings(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d) return fail('সেটিংস পাওয়া যায়নি।');
  return withLock_(function () {
    if (d.instituteName !== undefined) setSettingRaw_('প্রতিষ্ঠানের নাম', s(d.instituteName));
    if (d.address !== undefined) setSettingRaw_('ঠিকানা', s(d.address));
    if (d.admissionFee !== undefined) setSettingRaw_('ভর্তি ফি', String(num(d.admissionFee)));
    if (d.smsSenderId !== undefined) setSettingRaw_('SMS সেন্ডার আইডি', s(d.smsSenderId) || 'QAP');
    if (d.clearToken) setSettingRaw_('SMS API টোকেন', '');
    else if (d.smsToken !== undefined && s(d.smsToken)) setSettingRaw_('SMS API টোকেন', s(d.smsToken));
    if (d.smsFeeTemplate !== undefined) setSettingRaw_('SMS ফি টেমপ্লেট', s(d.smsFeeTemplate));
    if (d.smsCheckInTemplate !== undefined) setSettingRaw_('SMS চেক-ইন টেমপ্লেট', s(d.smsCheckInTemplate));
    if (d.smsCheckOutTemplate !== undefined) setSettingRaw_('SMS চেক-আউট টেমপ্লেট', s(d.smsCheckOutTemplate));
    if (d.smsBirthdayTemplate !== undefined) setSettingRaw_('SMS জন্মদিন টেমপ্লেট', s(d.smsBirthdayTemplate));
    if (d.smsResultTemplate !== undefined) setSettingRaw_('SMS রেজাল্ট টেমপ্লেট', s(d.smsResultTemplate));
    if (d.autoFee !== undefined) setSettingRaw_('SMS অটো ফি', d.autoFee ? 'চালু' : 'বন্ধ');
    if (d.autoAttendance !== undefined) setSettingRaw_('SMS অটো হাজিরা', d.autoAttendance ? 'চালু' : 'বন্ধ');
    if (d.autoBirthday !== undefined) setSettingRaw_('SMS অটো জন্মদিন', d.autoBirthday ? 'চালু' : 'বন্ধ');
    if (d.attendanceLat !== undefined) setSettingRaw_('হাজিরা ল্যাটিটিউড', String(num(d.attendanceLat)));
    if (d.attendanceLng !== undefined) setSettingRaw_('হাজিরা লংগিটিউড', String(num(d.attendanceLng)));
    if (d.attendanceRadius !== undefined) setSettingRaw_('হাজিরা দূরত্ব সীমা (মিটার)', String(num(d.attendanceRadius)));
    if (d.attendanceLateTime !== undefined) setSettingRaw_('হাজিরা দেরির সময়', s(d.attendanceLateTime));
    if (d.rangeDays !== undefined) setSettingRaw_('রুটিনের দিন সংখ্যা', String(parseInt(d.rangeDays, 10)));
    if (d.rangeStart !== undefined) setSettingRaw_('রুটিনের শুরুর তারিখ', s(d.rangeStart));
    invalidateCache_();
    return ok({ saved: true });
  });
}

// ============================ পরীক্ষা / নম্বর / ফলাফল ============================
function gradeForMarks_(total, grades) {
  var g = grades || [];
  for (var i = 0; i < g.length; i++) {
    if (total >= g[i].min && total <= g[i].max) return g[i];
  }
  return { grade: 'F', point: 0 };
}
function apiSaveExam(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.name)) return fail('পরীক্ষার নাম দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('পরীক্ষা', ['পরীক্ষার নাম', 'শিক্ষাবর্ষ']);
    var exists = readRows('পরীক্ষা').some(function (r) { return s(r[0]) === s(d.name); });
    if (!exists) sh.appendRow([s(d.name), s(d.session) || SESSION_YEAR]);
    invalidateCache_();
    return ok({});
  });
}
function apiDeleteExam(name, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () {
    var sh = getSheet('পরীক্ষা');
    if (!sh) throw new Error('পরীক্ষা ট্যাব পাওয়া যায়নি।');
    var rows = readRowsWithRowNo('পরীক্ষা');
    var deleted = false;
    rows.forEach(function (item) { if (s(item.values[0]) === s(name)) { sh.deleteRow(item.row); deleted = true; } });
    if (!deleted) throw new Error('পরীক্ষা পাওয়া যায়নি।');
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiSaveMarkDistribution(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.exam) || !s(d.className) || !s(d.subject)) return fail('পরীক্ষা, শ্রেণি ও বিষয় দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('নম্বর বণ্টন', ['পরীক্ষা', 'শ্রেণি', 'বিষয়', 'ধরন', 'CT', 'MT', 'টার্মিনাল', 'MCQ', 'লিখিত', 'ব্যবহারিক', 'পাস নম্বর']);
    var rows = readRowsWithRowNo('নম্বর বণ্টন');
    var target = 0;
    rows.forEach(function (item) {
      if (s(item.values[0]) === s(d.exam) && normalizeClass(item.values[1]) === normalizeClass(d.className) && s(item.values[2]) === s(d.subject)) target = item.row;
    });
    var vals = [s(d.exam), normalizeClass(d.className), s(d.subject), s(d.type) || 'General', num(d.ct), num(d.mt), num(d.terminal), num(d.mcq), num(d.written), num(d.practical), num(d.passMark)];
    if (target) sh.getRange(target, 1, 1, 11).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({});
  });
}
function apiSaveMarks(exam, className, subject, entries, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!s(exam) || !s(className) || !s(subject)) return fail('পরীক্ষা, শ্রেণি ও বিষয় দিন।');
  if (!entries || !entries.length) return fail('কোনো নম্বর দেওয়া হয়নি।');
  var cls = normalizeClass(className);
  return withLock_(function () {
    var sh = getOrCreateSheet('নম্বর', ['পরীক্ষা', 'শ্রেণি', 'বিষয়', 'ছাত্রের নাম', 'রোল', 'CT', 'MT', 'টার্মিনাল', 'MCQ', 'লিখিত', 'ব্যবহারিক']);
    var students = {};
    listStudents_().forEach(function (st) { students[st.row] = st; });
    var existing = readRowsWithRowNo('নম্বর');
    var index = {};
    existing.forEach(function (item) {
      if (s(item.values[0]) === s(exam) && normalizeClass(item.values[1]) === cls && s(item.values[2]) === s(subject)) index[s(item.values[4])] = item.row;
    });
    entries.forEach(function (en) {
      var st = students[en.studentRow];
      if (!st) return;
      var vals = [s(exam), cls, s(subject), st.name, st.roll, num(en.ct), num(en.mt), num(en.terminal), num(en.mcq), num(en.written), num(en.practical)];
      if (index[st.roll]) sh.getRange(index[st.roll], 1, 1, 11).setValues([vals]);
      else sh.appendRow(vals);
    });
    invalidateCache_();
    return ok({ saved: entries.length });
  });
}
function apiSaveExamRoutineEntry(d, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!d || !s(d.exam) || !s(d.subject)) return fail('পরীক্ষা ও বিষয় দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('পরীক্ষার রুটিন', ['পরীক্ষা', 'শ্রেণি', 'বিষয়', 'তারিখ', 'কক্ষ', 'সময়']);
    var rows = readRowsWithRowNo('পরীক্ষার রুটিন');
    var target = 0;
    rows.forEach(function (item) {
      if (s(item.values[0]) === s(d.exam) && normalizeClass(item.values[1]) === normalizeClass(d.className) && s(item.values[2]) === s(d.subject)) target = item.row;
    });
    var vals = [s(d.exam), normalizeClass(d.className), s(d.subject), s(d.date), s(d.room), s(d.time)];
    if (target) sh.getRange(target, 1, 1, 6).setValues([vals]);
    else sh.appendRow(vals);
    invalidateCache_();
    return ok({});
  });
}
function apiDeleteExamRoutineEntry(exam, className, subject, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () {
    var sh = getSheet('পরীক্ষার রুটিন');
    if (!sh) throw new Error('পরীক্ষার রুটিন ট্যাব পাওয়া যায়নি।');
    var rows = readRowsWithRowNo('পরীক্ষার রুটিন');
    var deleted = false;
    rows.forEach(function (item) {
      if (s(item.values[0]) === s(exam) && normalizeClass(item.values[1]) === normalizeClass(className) && s(item.values[2]) === s(subject)) { sh.deleteRow(item.row); deleted = true; }
    });
    if (!deleted) throw new Error('রুটিন এন্ট্রি পাওয়া যায়নি।');
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiGetExamData(token) {
  try {
    checkAuth_(token);
    var gradesRes = apiGetGrades(token);
    return ok({
      exams: readRows('পরীক্ষা').map(function (r) { return { name: s(r[0]), session: s(r[1]) }; }),
      distributions: readRows('নম্বর বণ্টন').map(function (r) {
        return { exam: s(r[0]), className: normalizeClass(r[1]), subject: s(r[2]), type: s(r[3]), ct: num(r[4]), mt: num(r[5]), terminal: num(r[6]), mcq: num(r[7]), written: num(r[8]), practical: num(r[9]), passMark: num(r[10]) };
      }),
      examRoutine: readRows('পরীক্ষার রুটিন').map(function (r) { return { exam: s(r[0]), className: normalizeClass(r[1]), subject: s(r[2]), date: s(r[3]), room: s(r[4]), time: s(r[5]) }; }),
      grades: gradesRes.ok ? gradesRes.data : []
    });
  } catch (e) { return fail(e.message); }
}
function apiGetResults(exam, className, token) {
  try {
    checkAuth_(token);
    var cls = normalizeClass(className);
    var gradesRes = apiGetGrades(token);
    var grades = gradesRes.ok ? gradesRes.data : [];
    var distributions = {};
    readRows('নম্বর বণ্টন').forEach(function (r) {
      if (s(r[0]) === s(exam) && normalizeClass(r[1]) === cls) distributions[s(r[2])] = { type: s(r[3]), passMark: num(r[10]) };
    });
    var byStudent = {};
    readRows('নম্বর').forEach(function (r) {
      if (s(r[0]) !== s(exam) || normalizeClass(r[1]) !== cls) return;
      var key = s(r[3]) + '|' + s(r[4]);
      if (!byStudent[key]) byStudent[key] = { studentName: s(r[3]), roll: s(r[4]), subjects: [], total: 0, points: 0, subjectCount: 0, passedAll: true };
      var dist = distributions[s(r[2])] || { type: 'General', passMark: 40 };
      var total = 0;
      if (dist.type === 'Science') total = num(r[8]) + num(r[9]) + num(r[10]);
      else total = num(r[5]) + num(r[6]) + num(r[7]);
      var g = gradeForMarks_(total, grades);
      var passed = total >= dist.passMark && g.grade !== 'F';
      if (!passed) byStudent[key].passedAll = false;
      byStudent[key].subjects.push({ subject: s(r[2]), ct: num(r[5]), mt: num(r[6]), terminal: num(r[7]), mcq: num(r[8]), written: num(r[9]), practical: num(r[10]), total: total, grade: g.grade, point: g.point, passed: passed });
      byStudent[key].total += total;
      byStudent[key].points += g.point;
      byStudent[key].subjectCount++;
    });
    var results = Object.keys(byStudent).map(function (k) {
      var r = byStudent[k];
      var gpa = r.subjectCount ? r.points / r.subjectCount : 0;
      if (!r.passedAll) gpa = 0;
      var avg = r.subjectCount ? Math.round(r.total / r.subjectCount) : 0;
      var overall = gradeForMarks_(avg, grades);
      return {
        studentName: r.studentName, roll: r.roll, subjects: r.subjects,
        total: r.total, gpa: Math.round(gpa * 100) / 100,
        grade: r.passedAll ? overall.grade : 'F',
        passed: r.passedAll, average: avg
      };
    });
    results.sort(function (a, b) { return b.total - a.total; });
    results.forEach(function (r, i) { r.position = i + 1; });
    return ok({ exam: s(exam), className: cls, results: results });
  } catch (e) { return fail(e.message); }
}
function apiSendResultSms(exam, className, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  var resultsRes = apiGetResults(exam, className, token);
  if (!resultsRes.ok) return resultsRes;
  var settings = getSettingsMap_();
  var smsToken = s(settings['SMS API টোকেন']);
  if (!smsToken) return fail('SMS API টোকেন সেট করা নেই।');
  var tpl = s(settings['SMS রেজাল্ট টেমপ্লেট']) || 'প্রিয় [name], [exam] পরীক্ষায় আপনার ফলাফল: GPA [gpa], মোট নম্বর [marks]। - QAP';
  var students = listStudents_();
  var sent = 0, failed = 0;
  var logs = [];
  // প্রতিটি মেসেজ আলাদা করে পাঠানো হয় (লকের বাইরে); লগ এক লকে একসাথে।
  resultsRes.data.results.forEach(function (r) {
    var st = null;
    students.forEach(function (x) { if (s(x.name) === s(r.studentName) && s(x.roll) === s(r.roll)) st = x; });
    if (!st || !isValidBdMobile_(st.mobile)) { failed++; return; }
    var msg = replaceTags_(tpl, { '[name]': st.name, '[exam]': s(exam), '[gpa]': String(r.gpa), '[marks]': String(r.total) });
    var res = sendGreenWebSms_(smsToken, [normalizeMobile_(st.mobile)], msg);
    if (res.sent) sent++; else failed++;
    logs.push({ type: 'result', title: s(exam), name: st.name, mobile: st.mobile, message: msg, segments: smsSegments_(msg), status: res.sent ? 'পাঠানো হয়েছে' : 'ব্যর্থ' });
  });
  withLock_(function () {
    logs.forEach(function (l) { logSmsRaw_(l.type, l.title, l.name, l.mobile, l.message, l.segments, l.status); });
    return ok({});
  });
  return ok({ sent: sent, failed: failed });
}

// ============================ ছাত্র বিবরণ / নথি / ছবি ============================
var STUDENT_DETAIL_KEYS = ['fatherNameBn', 'fatherNameEn', 'fatherOccupation', 'fatherNid', 'fatherMobile', 'motherNameBn', 'motherNameEn', 'motherOccupation', 'motherNid', 'motherMobile', 'emergencyGuardian', 'emergencyMobile', 'presentVillage', 'presentPostOffice', 'presentDistrict', 'presentDivision', 'permanentVillage', 'permanentPostOffice', 'permanentDistrict', 'permanentDivision', 'photo', 'nameBn', 'gender', 'birthCertNo', 'religion'];
function getStudentDetailsRaw_(row) {
  var rows = readRows('ছাত্র বিবরণ');
  for (var i = 0; i < rows.length; i++) {
    if (parseInt(rows[i][0], 10) === parseInt(row, 10)) {
      var out = {};
      STUDENT_DETAIL_KEYS.forEach(function (k, idx) { out[k] = s(rows[i][idx + 1]); });
      return out;
    }
  }
  return {};
}
// লকের ভেতর থেকে ডাকতে হয়।
function saveStudentDetailsRaw_(row, details) {
  var sh = getOrCreateSheet('ছাত্র বিবরণ', ['ছাত্র রো', 'পিতার নাম (বাংলা)', 'পিতার নাম (ইংরেজি)', 'পিতার পেশা', 'পিতার NID', 'পিতার মোবাইল', 'মাতার নাম (বাংলা)', 'মাতার নাম (ইংরেজি)', 'মাতার পেশা', 'মাতার NID', 'মাতার মোবাইল', 'জরুরি অভিভাবক', 'জরুরি মোবাইল', 'বর্তমান গ্রাম', 'বর্তমান পোস্ট অফিস', 'বর্তমান জেলা', 'বর্তমান বিভাগ', 'স্থায়ী গ্রাম', 'স্থায়ী পোস্ট অফিস', 'স্থায়ী জেলা', 'স্থায়ী বিভাগ', 'ছবি', 'নাম (বাংলা)', 'লিঙ্গ', 'জন্ম সনদ নম্বর', 'ধর্ম']);
  var rows = readRowsWithRowNo('ছাত্র বিবরণ');
  var target = 0;
  rows.forEach(function (item) { if (parseInt(item.values[0], 10) === parseInt(row, 10)) target = item.row; });
  var vals = [parseInt(row, 10)];
  STUDENT_DETAIL_KEYS.forEach(function (k) { vals.push(details && details[k] !== undefined ? s(details[k]) : ''); });
  if (target) sh.getRange(target, 1, 1, vals.length).setValues([vals]);
  else sh.appendRow(vals);
}
function apiSaveStudentDetails(row, details, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row) return fail('ছাত্র নির্বাচন করুন।');
  return withLock_(function () {
    var st = getStudentByRow_(row);
    if (!st) throw new Error('ছাত্র পাওয়া যায়নি।');
    saveStudentDetailsRaw_(parseInt(row, 10), details || {});
    invalidateCache_();
    return ok({ row: parseInt(row, 10) });
  });
}
function apiAddStudentDocument(row, title, link, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row || !s(title) || !s(link)) return fail('শিরোনাম ও লিংক দিন।');
  return withLock_(function () {
    var sh = getOrCreateSheet('ছাত্র নথি', ['ছাত্র রো', 'শিরোনাম', 'লিংক', 'তারিখ']);
    sh.appendRow([parseInt(row, 10), s(title), s(link), todayDhaka()]);
    invalidateCache_();
    return ok({ row: sh.getLastRow() });
  });
}
function apiDeleteStudentDocument(row, link, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  return withLock_(function () {
    var sh = getSheet('ছাত্র নথি');
    if (!sh) throw new Error('ছাত্র নথি ট্যাব পাওয়া যায়নি।');
    var rows = readRowsWithRowNo('ছাত্র নথি');
    var deleted = false;
    rows.forEach(function (item) {
      if (parseInt(item.values[0], 10) === parseInt(row, 10) && s(item.values[2]) === s(link)) { sh.deleteRow(item.row); deleted = true; }
    });
    if (!deleted) throw new Error('নথি পাওয়া যায়নি।');
    invalidateCache_();
    return ok({ deleted: true });
  });
}
function apiUploadStudentPhoto(row, base64, fileName, mimeType, token) {
  try {
    checkAuth_(token);
    if (pinLockOn_()) requirePinToken_(token);
  } catch (e) { return fail(e.message); }
  if (!row || !base64) return fail('ছাত্র ও ছবি নির্বাচন করুন।');
  // Drive আপলোড প্রথমে (লকের বাইরে), তারপর ছোট লকে Sheet লেখা।
  var bytes = Utilities.base64Decode(String(base64).split(',').pop());
  var blob = Utilities.newBlob(bytes, mimeType || 'image/jpeg', fileName || ('student-' + row + '.jpg'));
  var folder = getOrCreateDriveFolder_('QAP ছাত্রের ছবি');
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var url = file.getUrl();
  var res = withLock_(function () {
    var details = getStudentDetailsRaw_(parseInt(row, 10));
    details.photo = url;
    saveStudentDetailsRaw_(parseInt(row, 10), details);
    invalidateCache_();
    return ok({ url: url });
  });
  return res;
}

// ============================ রিপোর্ট ============================
function apiGetReports(month, token) {
  try {
    checkAuth_(token);
    var m = s(month) || currentMonthStr();
    var payments = listPayments_().filter(function (p) { return p.status !== 'বাতিল' && s(p.date).substring(0, 7) === m; });
    payments.sort(function (a, b) { return s(a.date).localeCompare(s(b.date)); });
    var expenses = listExpenses_().filter(function (e) { return s(e.date).substring(0, 7) === m; });
    expenses.sort(function (a, b) { return s(a.date).localeCompare(s(b.date)); });
    var dayBook = [];
    payments.forEach(function (p) { dayBook.push({ date: s(p.date).substring(0, 10), type: 'আয়', description: p.studentName + ' — ' + monthLabelBn(p.month) + ' (' + p.head + ')', amount: p.amount }); });
    expenses.forEach(function (e) { dayBook.push({ date: s(e.date), type: 'ব্যয়', description: e.description + ' (' + e.head + ')', amount: -e.amount }); });
    dayBook.sort(function (a, b) { return s(a.date).localeCompare(s(b.date)); });
    var fees = feeSetupMap_();
    var classReport = CLASS_ORDER.map(function (cls) {
      var clsStudents = listStudents_().filter(function (st) { return st.className === cls && st.status !== 'নিষ্ক্রিয়'; });
      var collected = payments.filter(function (p) { return p.className === cls && isTuitionHead(p.head); }).reduce(function (a, p) { return a + p.amount; }, 0);
      var expected = clsStudents.reduce(function (a, st) { return a + (st.monthlyFee || fees[cls] || 0); }, 0);
      return { className: cls, students: clsStudents.length, expected: expected, collected: collected, due: Math.max(0, expected - collected) };
    });
    var defaulters = [];
    listStudents_().filter(function (st) { return st.status !== 'নিষ্ক্রিয়'; }).forEach(function (st) {
      var ledger = buildLedger_(st);
      if (ledger.totalDue > 0) defaulters.push({ row: st.row, name: st.name, className: st.className, roll: st.roll, mobile: st.mobile, due: ledger.totalDue, paidThrough: ledger.paidThrough });
    });
    defaulters.sort(function (a, b) { return b.due - a.due; });
    var attRows = readRows('ছাত্র হাজিরা').filter(function (r) { return s(r[0]).substring(0, 7) === m; });
    var attPresent = attRows.filter(function (r) { return s(r[5]) === 'উপস্থিত' || s(r[5]) === 'দেরি'; }).length;
    var attendanceReport = { total: attRows.length, present: attPresent, absent: attRows.filter(function (r) { return s(r[5]) === 'অনুপস্থিত'; }).length, rate: attRows.length ? Math.round(attPresent / attRows.length * 100) : 0 };
    var examResults = [];
    readRows('পরীক্ষা').forEach(function (r) {
      var examName = s(r[0]);
      CLASS_ORDER.forEach(function (cls) {
        var res = apiGetResults(examName, cls, token);
        if (res.ok && res.data.results.length) examResults.push({ exam: examName, className: cls, students: res.data.results.length, passed: res.data.results.filter(function (x) { return x.passed; }).length });
      });
    });
    var ledgerAll = listStudents_().filter(function (st) { return st.status !== 'নিষ্ক্রিয়'; }).map(function (st) {
      var l = buildLedger_(st);
      return { row: st.row, name: st.name, className: st.className, roll: st.roll, monthlyFee: l.monthlyFee, paidThrough: l.paidThrough, totalDue: l.totalDue };
    });
    return ok({ dayBook: dayBook, classReport: classReport, defaulters: defaulters, ledger: ledgerAll, attendanceReport: attendanceReport, examResults: examResults, month: m });
  } catch (e) { return fail(e.message); }
}
function apiGetUsers(token) {
  try {
    checkAuth_(token);
    var rows = readRows('ব্যবহারকারী').map(function (r) { return { name: s(r[0]), mobile: s(r[1]), email: s(r[2]), role: s(r[3]), status: s(r[4]) }; });
    return ok(rows);
  } catch (e) { return fail(e.message); }
}
