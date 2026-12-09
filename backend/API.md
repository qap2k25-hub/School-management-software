# QAP School Management API — Contract for the Frontend

Base URL (development): `http://localhost:4000`
Source: `backend/src/` (Express + TypeScript + Prisma + PostgreSQL).
This file is the exact contract the Next.js frontend builds against. If the
API and this file ever disagree, the API is wrong — fix the API, not the file.

## Conventions

- **Envelope.** Every response is JSON: success `{ "ok": true, "data": <...> }`,
  error `{ "ok": false, "error": "<Bengali message>" }`. Business errors
  (not found, refused payment, teacher conflict, …) return **HTTP 400** with
  that envelope. Unknown paths return **HTTP 404** `{ ok:false, error:"পাওয়া যায়নি।" }`.
- **Auth.** Login is required for every `/api/*` path **except**
  `/api/health`, `/api/auth/*` and `/api/public/*`. Sessions are
  `qap_session` cookies (httpOnly, 7 days). Unauthenticated requests get
  **HTTP 401** `{ ok:false, error:"লগইন করুন।" }`. Roles are
  `SUPER_ADMIN` and `ADMIN`; `GET`/`POST /api/settings` and
  `GET`/`POST /api/fee-setup` require `SUPER_ADMIN` and return
  **HTTP 403** `{ ok:false, error:"এই কাজের অনুমতি নেই।" }` for ADMIN.
  All other management endpoints accept either role. There is no PIN
  lock. No SMS is ever sent
  (`smsStatus: { sent:false, reason:"sms-not-configured" }` on payments).
  First run: `POST /api/auth/setup` creates the first SUPER_ADMIN
  (only when no users exist yet).
- **`row` is the record id.** Every record is identified by a numeric `row`
  (the database id, exposed as `row`). Always take `row` from a list /
  bootstrap response — never hard-code it, and never assume it equals a
  Sheet row number. (Seed note: after a re-seed, tusar's `row` is 2, not 1.)
- **Dates.** All dates are Asia/Dhaka strings: dates `"YYYY-MM-DD"`,
  datetimes `"YYYY-MM-DD HH:mm"`, months `"YYYY-MM"`. The ledger and
  dashboard use the **current** Dhaka month/year.
- **Class names** are English words: `Five, Six, Seven, Eight, Nine, Ten`.
  The API also accepts `5..10` and Bengali ordinals (`নবম` …) and normalises
  them. Class labels in Bengali: পঞ্চম, ষষ্ঠ, সপ্তম, অষ্টম, নবম, দশম.
- **Money** is integer Taka (৳). No decimals.
- **Fee heads.** Tuition head is `"Tuition Fee"` (Bengali `"বেতন"` is treated
  the same). **Only** a tuition head counts toward monthly tuition/dues.
  Other heads (exam fee, etc.) are recorded on receipts but never affect
  the ledger or dues.
- **CORS.** Allowed origins: `http://localhost:3000`, `http://127.0.0.1:3000`.
  Credentials are enabled (`credentials:true`) so the browser sends the
  `qap_session` cookie cross-origin. On Vercel the cookie is
  `SameSite=None; Secure`; locally it is `SameSite=Lax` (plain http).

## Business rules (server-enforced)

1. **12-month ledger** (`GET /api/ledger/:studentRow`): January–December of
   the current year. Months before the admission month are `not-admitted`
   (no collect). Months after the current running month are `upcoming`
   (collect allowed, never due). Dues count **only** from the admission
   month through the current running month.
2. **Paid month has NO collect option.** `POST /api/payments` refuses a
   tuition payment for a fully-paid month:
   `এই মাসের বেতন ইতিমধ্যে পুরো দেওয়া হয়েছে (<Bengali month>)।`
   It also refuses any amount above the month's remaining due:
   `<Bengali month> মাসের বাকি <n> টাকা — এর বেশি নেওয়া যাবে না।`
   Partial payments are allowed (`partly` status, remaining stays due).
3. **Receipt numbers** auto-increment from the highest **active**
   (non-void) receipt of the current year + 1. Voided receipts do not
   consume numbers. After the seed (active receipts 2, 3, 4) the next
   receipt is **5**.
4. **Receipts** include the total in English words (`totalInWords`,
   e.g. `"One Hundred Taka Only"`) and the student's transliterated name.
5. **Routine period times are GLOBAL**: one start/end per period number for
   all classes. Saving `periodTimes` for a period updates that period's
   time on every class's cells.
6. **Teacher-conflict guard** on `POST /api/routine`: the same teacher in
   the same day + period in two different classes is refused with
   `শিক্ষক-সংঘর্ষ: <teacher> — <Bengali day>, পিরিয়ড <n> (<classA> ও <classB>)`.
7. **Routine day index**: 0 = Saturday … 6 = Friday.
8. Deleting a student who has active payments does **not** delete — it sets
   status to `নিষ্ক্রিয়` and returns `{ madeInactive:true, … }`.
9. `DELETE /api/classes/:name` refuses when students are enrolled in it.
   `DELETE /api/fee-categories/:name` refuses for `Tuition Fee` / `বেতন`
   and for any category that has receipts. `DELETE
   /api/expense-categories/:name` refuses when expenses use it.
10. Duplicate expenses (same date + amount + voucherNo) are refused.

## Seed data (what the DB starts with)

- 1 student: tusar, Class Nine, roll 56, mobile `01300925241`,
  ৳100/month, `QAP-0002`, Science / Adarsha Coaching / Madrasa,
  admitted `2026-09-01`, status `সক্রিয়`.
- 17 payment rows (3 active: receipts 2 = Sep, 3 = Oct, 4 = Nov 2026,
  each ৳100, head `Tuition Fee`, method `নগদ`; the other 14 are voided,
  `status: "বাতিল"`, `void: true`).
- 4 teachers: MD. Rakibul Islam (৳8000/mo, no employeeId), Tawhidul Islam
  (`QAP-T-01`), Ashik (`QAP-T-02`), Abu Talha (`QAP-T-03`).
- 83 subjects (Five 8, Six 15, Seven 15, Eight 15, Nine 14, Ten 15, plus
  1 with empty className: `গণিত`).
- Fee setup: Five 500, Six 600, Seven 700, Eight 800, Nine 1000, Ten 1000.
- Settings: institute `অনুসন্ধানী শিক্ষালয় পাবনা`, address
  `শিবপুর বাজার, আটঘরিয়া, পাবনা`, phone `০১৭৭৬-৯৯৭৬৮৮`,
  email `qap2k25@gmail.com`, session `2026`, SMS sender ID `QAP`,
  routine `rangeDays: 17`, `rangeStart: "2026-12-15"`.
- 5 routine cells (see `GET /api/routine`).

---

## Endpoints

### Auth

Session cookie: `qap_session` (httpOnly, 7-day expiry, only the sha256
digest is stored server-side). All user objects returned here are
`{ id, name, username, role, active }` (+ `createdAt` on list) — the
password hash is never returned.

#### `GET /api/auth/status` (public)
- **Response `data`:** `{ "setupNeeded": true, "user": null }` when no users exist yet; `{ "setupNeeded": false, "user": {...} | null }` otherwise (the current session user, if logged in). The login page uses this single call instead of `/me` + `/status` in sequence, so a cold start is paid only once.

#### `POST /api/auth/setup` (public)
Creates the first SUPER_ADMIN. Refused with **403** once any user exists.
- **Body:** `{ "name": (required), "username": (required, ≥3 chars, lowercased), "password": (required, ≥6 chars) }`
- **Response `data`:** `{ "user": {...} }` — also sets the session cookie.

#### `POST /api/auth/login` (public)
- **Body:** `{ "username", "password" }` (username is lowercased).
- **Response `data`:** `{ "user": {...} }` — also sets the session cookie.
- **Errors:** **401** `ভুল ইউজারনেম বা পাসওয়ার্ড।` (unknown user, inactive user, or wrong password).

#### `POST /api/auth/logout` (auth)
Deletes the session row and clears the cookie.
- **Response `data`:** `{ "ok": true }`

#### `GET /api/auth/me` (auth)
- **Response `data`:** `{ "user": {...} }`

#### `GET /api/auth/users` (SUPER_ADMIN)
- **Response `data`:** array of users, newest first, without password hashes.

#### `POST /api/auth/users` (SUPER_ADMIN)
Creates an **ADMIN** (role is always `ADMIN` — a SUPER_ADMIN cannot be
created here).
- **Body:** `{ "name": (required), "username": (required, ≥3 chars, lowercased), "password": (required, ≥6 chars) }`
- **Response `data`:** `{ "user": {...} }`
- **Errors:** `এই ইউজারনেম ইতিমধ্যে ব্যবহৃত হচ্ছে।` (400) when the username is taken.

#### `PATCH /api/auth/users/:id` (SUPER_ADMIN)
- **Body:** `{ "active"?: boolean, "password"?: string (≥6 chars, re-hashed) }`
- **Response `data`:** `{ "user": {...} }`
- **Errors:** **403** when trying to disable your own account.

### Public (no login)

#### `GET /api/public/info`
- **Response `data`:** `{ instituteName, address, phone, email, session, classes: [{ className, monthlyFee, admissionFee }], teachers: [{ name, designation, department }], rangeDays, rangeStart }`. Teachers expose name/designation/department only — no mobile, salary, email, address or photo.

#### `GET /api/public/notices`
- **Response `data`:** active notices, newest first: `[{ id, title, body, date }]`.

#### `GET /api/public/routine`
- **Response `data`:** same shape as `GET /api/routine` (`savedCells`, `periodTimes`, `rangeDays`, `rangeStart`) — subjects + teacher names only.

### Meta / bootstrap / settings

#### `GET /api/bootstrap`
Everything the app needs on first load, in one call.
- **Response `data`:**
```json
{
  "pinLockOn": false,
  "mode": "postgres",
  "settings": { "instituteName": "অনুসন্ধানী শিক্ষালয় পাবনা", "address": "শিবপুর বাজার, আটঘরিয়া, পাবনা", "phone": "০১৭৭৬-৯৯৭৬৮৮", "email": "qap2k25@gmail.com", "session": "2026" },
  "classes": ["Five", "Six", "Seven", "Eight", "Nine", "Ten"],
  "feeSetup": { "Five": 500, "Six": 600, "Seven": 700, "Eight": 800, "Nine": 1000, "Ten": 1000 },
  "feeCategories": [{ "row": 1, "name": "Tuition Fee", "status": "সক্রিয়", "description": "" }],
  "expenseCategories": [{ "row": 1, "name": "Stationery & Printing", "status": "সক্রিয়", "description": "" }],
  "subjects": [{ "id": 1, "row": 1, "name": "গণিত", "code": "", "className": "Five", "type": "Theory" }],
  "teachers": [{ "row": 1, "name": "MD. Rakibul Islam", "mobile": "01300949251", "monthlySalary": 8000, "employeeId": "", "email": "", "designation": "", "department": "", "joiningDate": "", "gender": "", "bloodGroup": "", "address": "", "photo": "" }],
  "students": [{ "row": 2, "name": "tusar", "className": "Nine", "roll": "56", "mobile": "01300925241", "monthlyFee": 100, "admissionDate": "2026-09-01", "status": "সক্রিয়", "division": "Science", "program": "Adarsha Coaching", "course": "", "uniqueId": "QAP-0002", "institution": "Madrasa", "dob": "" }],
  "routine": { "savedCells": [ { "className": "Nine", "dayIndex": 5, "day": "বৃহস্পতিবার", "period": 1, "subject": "", "teacher": "", "start": "07:10", "end": "07:50" } ], "periodTimes": [ { "period": 1, "start": "07:10", "end": "07:50" } ], "rangeDays": 17, "rangeStart": "2026-12-15" },
  "sms": { "senderId": "QAP", "tokenSaved": false, "autoFee": false, "autoAttendance": false, "autoBirthday": false }
}
```

#### `GET /api/settings` (SUPER_ADMIN)
- **Response `data`:** `{ instituteName, address, phone, email, session, admissionFee, smsSenderId, smsTokenSaved:false, smsFeeTemplate, smsCheckInTemplate, smsCheckOutTemplate, smsBirthdayTemplate, smsResultTemplate, autoFee, autoAttendance, autoBirthday, rangeDays, rangeStart, sheetUrl:"", dataMode:"postgres" }`. (`sheetUrl` is always `""` — there is no Google Sheet in this build.)

#### `POST /api/settings` (SUPER_ADMIN)
- **Body (all optional):** `{ instituteName?, address?, admissionFee?, smsSenderId?, smsFeeTemplate?, smsCheckInTemplate?, smsCheckOutTemplate?, smsBirthdayTemplate?, smsResultTemplate?, autoFee?:boolean, autoAttendance?:boolean, autoBirthday?:boolean, rangeDays?:number (1–31), rangeStart?:"YYYY-MM-DD" }`
- **Response `data`:** `{ "saved": true }`

#### `GET /api/dashboard?month=YYYY-MM`
`month` defaults to the current Dhaka month.
- **Response `data`:**
```json
{
  "activeStudents": 1, "totalStudents": 1, "totalTeachers": 4,
  "expected": 100, "collected": 0, "dueCount": 1, "paidCount": 0,
  "totalDueAmount": 100, "totalExpenses": 0, "teacherSalaryForMonth": 0, "net": 0,
  "recentPayments": [ { "row": 3, "receiptNo": "3", "date": "2026-11-29 11:45", "studentName": "tusar", "roll": "56", "className": "Nine", "month": "2026-10", "amount": 100, "method": "নগদ", "note": "", "head": "Tuition Fee", "status": "", "void": false } ],
  "feeByMonth": [ { "month": "2026-01", "labelBn": "জানুয়ারি", "collected": 0, "pending": 0 } ],
  "classPerformance": [ { "className": "Nine", "students": 1, "collected": 0 } ],
  "pendingFees": [ { "row": 2, "name": "tusar", "className": "Nine", "roll": "56", "mobile": "01300925241", "monthlyFee": 100, "due": 100, "paidThrough": "2026-11" } ]
}
```
`expected` = sum of active students' monthly fees for the month;
`collected` = tuition payments with `month` = requested month;
`pendingFees` = active students with no tuition payment that month (max 50).

#### `GET /api/dues?month=YYYY-MM`
- **Response `data`:** the dashboard's `pendingFees` array (same shape as above).

#### `GET /api/reports?month=YYYY-MM`
`month` defaults to the current Dhaka month.
- **Response `data`:** `{ "month": "2026-12", "dayBook": [ { "date": "2026-12-01", "type": "আয়"|"ব্যয়", "description": "...", "amount": 100 } ], "classReport": [ { "className": "Nine", "students": 1, "expected": 100, "collected": 0, "due": 100 } ], "defaulters": [ { "row": 2, "name": "tusar", "className": "Nine", "roll": "56", "mobile": "01300925241", "due": 100, "paidThrough": "2026-11" } ] }`. `dayBook` amounts are positive for income, negative for expenses.

### Students

#### `GET /api/students?q=&className=&status=`
- **Query:** `q` (matches name/roll/class/mobile, case-insensitive),
  `className`, `status` (e.g. `সক্রিয়`).
- **Response `data`:** array of student objects (same shape as in bootstrap).

#### `GET /api/students/:row`
- **Response `data`:** `{ "student": {...}, "payments": [payment…] (newest first, includes voided), "ledger": {...}, "totalPaid": 300, "totalDue": 100 }`. `totalPaid` counts active payments only.

#### `POST /api/students`
- **Body:** `{ "name": (required), "className": (required), "roll"?, "mobile"?, "monthlyFee"?, "admissionDate"?: "YYYY-MM-DD" (default today), "status"?: "সক্রিয়", "division"?, "program"?, "course"?, "institution"?, "dob"? }`. `monthlyFee` defaults to the class fee from fee setup. `uniqueId` is auto-assigned (`QAP-0003`, …).
- **Response `data`:** `{ "row": 3, "uniqueId": "QAP-0003" }`
- **Errors:** `ছাত্রের নাম দিন।`, `শ্রেণি নির্বাচন করুন।`

#### `PUT /api/students/:row`
- **Body:** any subset of the POST fields (same names).
- **Response `data`:** `{ "row": 3 }`
- **Errors:** `ছাত্র পাওয়া যায়নি।`

#### `DELETE /api/students/:row`
- **Response `data`:** `{ "deleted": true }` — or, if the student has active
  payments, `{ "madeInactive": true, "message": "এই ছাত্রের পেমেন্ট আছে, তাই মুছে ফেলা যায়নি — অবস্থা নিষ্ক্রিয় করা হয়েছে।" }` (student stays, status becomes `নিষ্ক্রিয়`).
- **Errors:** `ছাত্র পাওয়া যায়নি।`

#### `GET /api/ledger/:studentRow`
- **Response `data`:**
```json
{
  "admissionMonth": "2026-09", "monthlyFee": 100, "paidThrough": "2026-11", "totalDue": 100,
  "months": [
    { "month": "2026-01", "labelBn": "জানুয়ারি ২০২৬", "labelEn": "January 2026", "paid": 0, "due": 0, "status": "not-admitted", "hasCollect": false },
    { "month": "2026-09", "labelBn": "সেপ্টেম্বর ২০২৬", "labelEn": "September 2026", "paid": 100, "due": 0, "status": "paid", "hasCollect": false },
    { "month": "2026-12", "labelBn": "ডিসেম্বর ২০২৬", "labelEn": "December 2026", "paid": 0, "due": 100, "status": "due", "hasCollect": true }
  ]
}
```
`status` is one of `not-admitted | upcoming | paid | partly | due`.
`hasCollect` is `false` exactly for `paid` and `not-admitted` months.
`paidThrough` is the last consecutive paid month, or `""` if none.
- **Errors:** `ছাত্র পাওয়া যায়নি।`

### Payments & receipts

#### `GET /api/payments?month=&className=&head=`
- **Query:** `month` (`YYYY-MM`, matches payment date or `month` field),
  `className`, `head`. Includes voided rows. Newest first.
- **Response `data`:** array of `{ row, receiptNo, date, studentName, roll, className, month, amount, method, note, head, status, void }`. `status` is `""` (active) or `"বাতিল"` (voided); `void` mirrors it.

#### `POST /api/payments`
Collect one or more months in a single receipt.
- **Body:**
```json
{ "studentRow": 2, "lines": [ { "month": "2026-12", "head": "Tuition Fee", "amount": 100 } ], "method": "নগদ", "note": "" }
```
`method` defaults to `নগদ`; `head` per line defaults to `Tuition Fee`.
All lines share one new `receiptNo` and timestamp.
- **Response `data`:** `{ "receiptNo": "5", "date": "2026-12-01 23:42", "lines": [...], "total": 100, "paidThrough": "2026-12", "totalDueAfter": 0, "receipt": { …receipt object, see below… }, "smsStatus": { "sent": false, "reason": "sms-not-configured" } }`
- **Errors:** `ছাত্র নির্বাচন করুন।`, `কমপক্ষে একটি মাস নির্বাচন করুন।`,
  `ছাত্র পাওয়া যায়নি।`, `টাকার পরিমাণ সঠিক নয়।`,
  `এই মাসের বেতন ইতিমধ্যে পুরো দেওয়া হয়েছে (<Bengali month>)।`,
  `<Bengali month> মাসের বাকি <n> টাকা — এর বেশি নেওয়া যাবে না।`

#### `POST /api/payments/:receiptNo/void`
Voids **all** lines of the receipt (sets `status: "বাতিল"`, `void: true`).
- **Response `data`:** `{ "receiptNo": "5", "voidedRows": 1 }`
- **Errors:** `এই নম্বরের সক্রিয় রসিদ পাওয়া যায়নি।`

#### `GET /api/receipt/:receiptNo`
Only active (non-void) lines are included; a fully-voided receipt is not found.
- **Response `data`:**
```json
{
  "receiptNo": "2", "date": "2026-11-29 11:27",
  "instituteNameBn": "অনুসন্ধানী শিক্ষালয় পাবনা", "instituteDeptBn": "আদর্শ কোচিং বিভাগ",
  "addressBn": "শিবপুর বাজার, আটঘরিয়া, পাবনা", "phone": "০১৭৭৬-৯৯৭৬৮৮", "sessionBn": "শিক্ষাবর্ষ: ২০২৬",
  "instituteNameEn": "Quest Academy Pabna", "addressEn": "Shibpur Bazar, Atgharia, Pabna",
  "email": "qap2k25@gmail.com", "sessionEn": "Academic Session: 2026",
  "studentNameEn": "Tusar", "studentNameBn": "tusar", "uniqueId": "QAP-0002", "roll": "56",
  "className": "Nine", "classNameBn": "নবম", "division": "Science", "institution": "Madrasa",
  "program": "Adarsha Coaching", "guardianMobile": "01300925241",
  "paidThroughMonth": "November 2026", "paidThroughMonthBn": "নভেম্বর ২০২৬",
  "lines": [ { "month": "2026-09", "monthEn": "September 2026", "monthBn": "সেপ্টেম্বর ২০২৬", "head": "Tuition Fee", "description": "Monthly Tuition Fee", "amount": 100 } ],
  "total": 100, "totalInWords": "One Hundred Taka Only",
  "method": "Cash", "methodBn": "নগদ", "note": "", "totalDueAfter": 100
}
```
- **Errors:** `এই নম্বরের রসিদ পাওয়া যায়নি।`

### Routine

#### `GET /api/routine`
- **Response `data`:** `{ "savedCells": [ { "className": "Nine", "dayIndex": 5, "day": "বৃহস্পতিবার", "period": 1, "subject": "", "teacher": "", "start": "07:10", "end": "07:50" } ], "periodTimes": [ { "period": 1, "start": "07:10", "end": "07:50" }, { "period": 2, "start": "07:51", "end": "08:30" }, { "period": 3, "start": "08:31", "end": "09:10" } ], "rangeDays": 17, "rangeStart": "2026-12-15" }`. `dayIndex` 0 = Saturday … 6 = Friday. `savedCells` contains only cells that exist in the DB (empty slots are absent — the frontend renders the grid).

#### `POST /api/routine`
Save-gated diff: the frontend stages edits, then posts the diff.
- **Body:**
```json
{
  "cells": [ { "className": "Nine", "dayIndex": 1, "period": 1, "subject": "বাংলা", "teacher": "MD. Rakibul Islam" } ],
  "cleared": [ { "className": "Nine", "dayIndex": 0, "period": 2 } ],
  "periodTimes": [ { "period": 1, "start": "07:10", "end": "07:50" } ],
  "removedPeriods": [ { "className": "Nine", "period": 3 } ],
  "rangeDays": 17,
  "rangeStart": "2026-12-15"
}
```
All fields optional. `cells` are upserted (empty subject+teacher still
creates/keeps the time row). `cleared` keeps the time row but empties
subject/teacher. `removedPeriods` deletes every cell of that class+period.
`periodTimes` apply to **all classes** for that period number.
`rangeDays` must be 1–31.
- **Response `data`:** `{ "routine": { …same shape as GET /api/routine… } }`
- **Errors:** teacher conflict — `শিক্ষক-সংঘর্ষ: <teacher> — <day>, পিরিয়ড <n> (<classA> ও <classB>)`. On conflict **nothing** is saved.

#### `GET /api/routine/teacher/:name`
- **Response `data`:** array of that teacher's non-empty cells, sorted by
  day then period: `[ { "row": 3, "className": "Ten", "day": "বৃহস্পতিবার", "dayIndex": 5, "period": 2, "subject": "বাংলা", "teacher": "MD. Rakibul Islam", "start": "07:51", "end": "08:30" } ]`. URL-encode the name.

### Teachers

#### `GET /api/teachers`
- **Response `data`:** array of teacher objects (shape as in bootstrap).
  `employeeId` is `""` when unset.

#### `POST /api/teachers`
- **Body:** `{ "name": (required), "mobile"?, "monthlySalary"?, "email"?, "designation"?, "department"?, "joiningDate"? (default today), "gender"?, "bloodGroup"?, "address"?, "photo"? }`. `employeeId` is auto-assigned (`QAP-T-04`, …).
- **Response `data`:** `{ "row": 5, "employeeId": "QAP-T-04" }`
- **Errors:** `শিক্ষকের নাম দিন।`

#### `PUT /api/teachers/:row`
- **Body:** any subset of the POST fields (except `employeeId`).
- **Response `data`:** `{ "row": 5 }`
- **Errors:** `শিক্ষক পাওয়া যায়নি।`

#### `DELETE /api/teachers/:row`
- **Response `data`:** `{ "deleted": true }`. (Salary records are kept;
  their `teacherRow` becomes `null`.)

#### `POST /api/teachers/:row/salary`
- **Body:** `{ "amount": (required, > 0), "month"?: "YYYY-MM" (default current), "date"?: "YYYY-MM-DD" (default today), "method"?: "নগদ", "note"? }`
- **Response `data`:** `{ "row": 1 }`
- **Errors:** `টাকার পরিমাণ সঠিক নয়।`, `শিক্ষক পাওয়া যায়নি।`

#### `GET /api/teacher-salaries?month=&teacherName=`
- **Response `data`:** array of `{ row, date, teacherName, mobile, month, amount, method, note, teacherRow }`, newest first.

### Expenses

#### `GET /api/expenses?month=&head=&search=`
- **Query:** `month` (`YYYY-MM` on `date`), `head` (category name),
  `search` (substring of description/vendor/note). Newest first.
- **Response `data`:** array of `{ row, date, description, head, amount, note, vendor, method, voucherNo, refNo, photoUrl, dataUrl }`.

#### `POST /api/expenses`
- **Body:** `{ "description": (required), "amount": (required, > 0), "date"?: "YYYY-MM-DD" (default today), "head"?, "note"?, "vendor"?, "method"?, "voucherNo"?, "refNo"?, "photoUrl"?, "dataUrl"? }`
- **Response `data`:** `{ "row": 1 }`
- **Errors:** `বিবরণ দিন।`, `টাকার পরিমাণ সঠিক নয়।`, duplicate-voucher
  error (same date + amount + voucherNo already exists).

#### `PUT /api/expenses/:row`
- **Body:** any subset of the POST fields.
- **Response `data`:** `{ "row": 1 }`
- **Errors:** `ব্যয় পাওয়া যায়নি।`, duplicate-voucher error.

#### `DELETE /api/expenses/:row`
- **Response `data`:** `{ "deleted": true }`

#### `POST /api/expenses/photo`
Accepts **either** a multipart file upload (field `photo`, PNG/JPEG only,
max 10 MB) **or** a JSON body `{ "base64": "<base64 or data URL>", "fileName"?, "mimeType"? }`. Returns a data URL for the client to attach to
an expense via `photoUrl`/`dataUrl` on `POST /api/expenses`. The image is
**not** stored server-side.
- **Response `data`:** `{ "url": "data:image/jpeg;base64,…", "fileName": "receipt-….jpg" }`
- **Errors:** `ছবি পাওয়া যায়নি।`, `শুধু PNG বা JPEG ছবি দেওয়া যাবে।`

#### `GET /api/expense-categories`
- **Response `data`:** array of `{ row, name, status, description }`.

#### `POST /api/expense-categories`
- **Body:** `{ "name": (required), "status"?: "সক্রিয়", "description"? }`.
  Upserts by name.
- **Response `data`:** `{}`

#### `DELETE /api/expense-categories/:name`
- **Response `data`:** `{ "deleted": true }`
- **Errors:** `এই ক্যাটাগরিতে ব্যয় আছে — মোছা যাবে না।`, `ক্যাটাগরি পাওয়া যায়নি।`

### Fee categories / fee setup / classes / subjects

#### `GET /api/fee-categories`
- **Response `data`:** array of `{ row, name, status, description }`.

#### `POST /api/fee-categories`
- **Body:** `{ "name": (required), "status"?: "সক্রিয়", "description"? }`.
  Upserts by name.
- **Response `data`:** `{}`

#### `DELETE /api/fee-categories/:name`
- **Response `data`:** `{ "deleted": true }`
- **Errors:** `বেতন ক্যাটাগরি মোছা যাবে না।` (for `Tuition Fee` / `বেতন`),
  `এই ক্যাটাগরিতে রসিদ আছে — মোছা যাবে না।`, `ক্যাটাগরি পাওয়া যায়নি।`

#### `GET /api/fee-setup` (SUPER_ADMIN)
- **Response `data`:** array of `{ row, className, monthlyFee, admissionFee, otherFee, note }`, ordered by className.

#### `POST /api/fee-setup` (SUPER_ADMIN)
- **Body:** `{ "className": (required), "monthlyFee"?, "admissionFee"?, "otherFee"? }`. Upserts by className. Missing amounts default to 0 — send the full set when updating.
- **Response `data`:** `{ "className": "Nine", "monthlyFee": 1000 }`
- **Errors:** `শ্রেণি নির্বাচন করুন।`

#### `GET /api/classes`
- **Response `data`:** array of class name strings, e.g. `["Five","Six","Seven","Eight","Nine","Ten"]`.

#### `POST /api/classes`
- **Body:** `{ "name": "Nine" }`. Creates the class and a fee-setup row
  (default fee for the class) if missing.
- **Response `data`:** `{ "className": "Nine" }`
- **Errors:** `শ্রেণির নাম দিন।`

#### `DELETE /api/classes/:name`
- **Response `data`:** `{ "deleted": true }`
- **Errors:** `এই শ্রেণিতে ছাত্র ভর্তি আছে — আগে তাদের সরান, তারপর শ্রেণি মুছুন।`

#### `GET /api/subjects?className=`
- **Response `data`:** array of `{ id, row, name, code, className, type }`.
  (`id` and `row` are the same value.)

#### `POST /api/subjects`
- **Body:** `{ "name": (required), "code"?, "className"?, "type"?: "Theory", "id"? }`. Upserts by `id` if given, otherwise by (name, className).
- **Response `data`:** `{ "id": 84 }`
- **Errors:** `বিষয়ের নাম দিন।`

#### `DELETE /api/subjects/:id`
- **Response `data`:** `{ "deleted": true }`

### Attendance (Phase 1, 2026-12-09) — teacher login + manual marking + RFID

One `AttendanceRecord` per student per day (`status` is lowercase
English: `present` | `absent` | `late`; the UI renders the Bengali
label). Re-marking a day UPDATES the row, never duplicates it. Teacher
sessions use their own cookie (`qap_teacher_session`, 7 days) — the
admin and student logins never mix.

#### `POST /api/public/teacher/login` (public)
- **Body:** `{ "mobile", "password" }`.
- **Response `data`:** `{ "teacher": { id, name, mobile, employeeId, designation, classes: ["Nine"] } }`.
- **Errors:** unknown mobile, wrong password, inactive teacher, or a
  teacher with no password all return the same 401
  `ভুল মোবাইল নম্বর বা পাসওয়ার্ড।` (no enumeration).

#### `POST /api/public/teacher/logout` (public)
- **Response `data`:** `{ "ok": true }`.

#### `GET /api/teacher/me` (teacher session)
- **Response `data`:** `{ "teacher": { id, name, mobile, employeeId, designation, classes } }`.

#### `GET /api/teacher/classes` (teacher session)
- **Response `data`:** `{ "classes": [{ "className": "Nine", "studentCount": 20 }] }` (active students only).

#### `GET /api/teacher/class/:className/students?date=YYYY-MM-DD` (teacher session)
- **Response `data`:** `{ "className", "date", "students": [{ "id", "name", "roll", "photo", "status": "present"|"absent"|"late"|null, "time", "markedVia" }] }`.
  `date` defaults to today (Dhaka). 403 when the class is not assigned
  to this teacher.

#### `POST /api/teacher/attendance` (teacher session)
- **Body:** `{ "className", "date": "YYYY-MM-DD", "marks": [{ "studentId", "status": "present"|"absent"|"late" }] }`.
  Date must not be in the future; every student must be an active
  student of that class; the class must be assigned to the teacher (else
  403). One transaction; `time` is the current Dhaka `HH:mm`.
- **Response `data`:** `{ "date", "className", "records": [{ id, studentId, studentName, roll, className, date, status, time, markedBy, markedByType, markedVia }] }`.

#### `POST /api/teacher/change-password` (teacher session)
- **Body:** `{ "currentPassword", "newPassword" }` (new min 6 chars).
  Deletes all OTHER sessions of this teacher.
- **Response `data`:** `{ "ok": true }`.
- **Errors:** `বর্তমান পাসওয়ার্ড ভুল।`

#### `GET /api/attendance/teachers` (SUPER_ADMIN / ADMIN)
- **Response `data`:** array of `{ id, name, mobile, employeeId, designation, active, hasPassword, classes: string[] }`.

#### `POST /api/attendance/teachers` (SUPER_ADMIN / ADMIN)
- **Body:** `{ "teacherId"? | "name", "mobile", "designation"?, "password" (min 6, required), "classes": ["Nine"] }`.
  With `teacherId` it enables login on that existing teacher; without it
  it creates a new teacher (employeeId `QAP-T-N`, same scheme as the HR
  route). Duplicate mobile among login-enabled teachers is rejected.
- **Response `data`:** `{ "teacher": { id, name, mobile, employeeId, designation, active, hasPassword, classes } }`.

#### `PUT /api/attendance/teachers/:row` (SUPER_ADMIN / ADMIN)
- **Body:** any of `{ "name", "mobile", "designation", "active", "password" (min 6), "classes" }`. Never returns a password hash.
- **Response `data`:** `{ "teacher": { … } }` (same shape as above).

#### `POST /api/attendance/teachers/:row/reset-password` (SUPER_ADMIN / ADMIN)
- Resets the password to the teacher's mobile number (same convention
  as the student reset) and deletes ALL of that teacher's sessions.
- **Response `data`:** `{ "ok": true }`.
- **Errors:** `এই শিক্ষকের মোবাইল নম্বর নেই — পাসওয়ার্ড রিসেট করা যাবে না।`

#### `GET /api/attendance/settings` (SUPER_ADMIN / ADMIN)
- **Response `data`:** `{ "lateAfterMinutes": 15, "startTime": "07:00" }` (defaults when no row exists yet).

#### `PUT /api/attendance/settings` (SUPER_ADMIN / ADMIN)
- **Body:** `{ "lateAfterMinutes": 0–120, "startTime": "HH:mm" }`. Creates the row (id=1) on first save.
- **Response `data`:** `{ "lateAfterMinutes", "startTime" }`.

#### `GET /api/attendance/cards` (SUPER_ADMIN / ADMIN)
- **Response `data`:** array of `{ id, cardUid, studentId, studentName, roll, className, active }`.

#### `POST /api/attendance/cards` (SUPER_ADMIN / ADMIN)
- **Body:** `{ "cardUid", "studentId" }`. Rejects an unknown/inactive
  student, a duplicate UID (case-insensitive), or a student who already
  has a different active card. The UID is stored as given (trimmed).
- **Response `data`:** `{ id, cardUid, studentId, studentName, roll, className, active }`.

#### `DELETE /api/attendance/cards/:row` (SUPER_ADMIN / ADMIN)
- Unlinks the card (deletes the row; attendance records stay).
- **Response `data`:** `{ "deleted": true }`.

#### `GET /api/attendance/rfid-key` (SUPER_ADMIN / ADMIN)
- **Response `data`:** `{ "key": "<64-hex>"|null, "hasKey": true|false }`. The key is returned to the admin (to program into the RFID machine); it is never logged.

#### `POST /api/attendance/rfid-key/regenerate` (SUPER_ADMIN / ADMIN)
- Generates a fresh 32-byte hex key and stores it as Setting `rfidKey`.
- **Response `data`:** `{ "key": "<64-hex>" }`.

#### `GET /api/attendance/records?className=&date=&month=` (SUPER_ADMIN / ADMIN)
- Day view `?date=YYYY-MM-DD` (optional `className` filter):
  **Response `data`:** `{ "date", "className", "records": [{ id, studentId, studentName, roll, className, date, status, time, markedBy, markedByType, markedVia }] }`.
- Month view `?month=YYYY-MM` (`className` REQUIRED):
  **Response `data`:** `{ "month", "className", "summary": [{ studentId, name, roll, className, present, absent, late, total, percent }] }`
  (`percent` = attended days — present + late — out of marked days).

#### `POST /api/attendance/records` (SUPER_ADMIN / ADMIN)
- Admin mark / correct — same upsert rules as the teacher endpoint
  (`markedBy` = admin user id, `markedByType` = `admin`).
- **Body:** `{ "className", "date": "YYYY-MM-DD", "marks": [{ "studentId", "status" }] }`.
- **Response `data`:** `{ "date", "className", "records": […] }` (same record shape as above).

#### `POST /api/public/attendance/rfid-tap` (public, key-authenticated)
- **Body:** `{ "cardUid", "key", "time"?: "HH:mm" }`. The key must equal
  Setting `rfidKey`. Unknown/unlinked/inactive card or a wrong/missing
  key all return the same 400 `কার্ডটি যুক্ত নয় বা কী ভুল।`. On success
  the student's record for today is upserted: `present`, or `late` when
  the tap time is after `startTime + lateAfterMinutes` (defaults 07:00
  + 15 min); `time` is the tap time or the current Dhaka `HH:mm`.
- **Response `data`:** `{ "name": "<student name>" }`.

#### `GET /api/student/attendance?month=YYYY-MM` (student session)
- Own attendance only (resolved from the session, never from a
  client-supplied id). `month` defaults to the current month.
- **Response `data`:** `{ "month", "summary": { present, absent, late, total, percent }, "days": [{ "date", "status", "time", "markedVia" }] }`
  sorted by date.

### Result system (Phase 1, 2026-12-09) — exams + marks + publish

Marks only — no GPA / grades / positions anywhere. The admin creates
EVERY exam (no auto-generation, no schedule): `weekly` (সাপ্তাহিক
পরীক্ষা), `monthly` (মাসিক পরীক্ষা), `model` (মডেল টেস্ট). Full marks
are set per subject per exam — never hardcoded. A weekly exam can be
disabled (`status` `disabled`): it rejects new marks and is hidden
from the student view. Re-entering a mark CORRECTS it (upsert, never
duplicate). There is no teacher-subject assignment — a teacher may
enter marks for ANY subject of an exam in their assigned classes.

Publish flow: marks stay draft until the admin confirms completeness
and publishes. `publishStatus` is `draft` | `scheduled` | `published`
(default `draft`); `publishAt` is a UTC datetime. Visibility is
TIME-BASED, not a cron/job: a student sees an exam only when
`status = active` AND (`publishStatus = published` OR
(`publishStatus = scheduled` AND `publishAt <= now`)). Draft exams and
future-scheduled exams are hidden from students entirely. Admin and
teacher endpoints see all states. Once published (or a scheduled
time has passed), TEACHERS can no longer enter or correct marks; the
ADMIN may still correct a mark at any time (students read live from
the DB, so the correction shows immediately).

Every exam object: `{ id, type, name, className, label, examDate,
status, publishStatus, publishAt: "<ISO UTC>"|null, subjects:
[{ subject, fullMarks }], createdAt, updatedAt }`.

#### `POST /api/exams` (SUPER_ADMIN / ADMIN)
- **Body:** `{ "type": "weekly"|"monthly"|"model", "className": "Nine", "name"?: "সাপ্তাহিক পরীক্ষা" (defaults to the type's Bengali name), "label": "2026-12 সপ্তাহ ১", "examDate"?: "YYYY-MM-DD", "subjects": [{ "name"|"subject", "fullMarks": 100 }] }`.
  At least one subject; every `fullMarks` must be > 0.
- **Response `data`:** the created exam object (above). New exams
  start `status: "active"`, `publishStatus: "draft"`, `publishAt: null`.

#### `GET /api/exams?className=&type=&status=` (SUPER_ADMIN / ADMIN)
- **Response `data`:** array of exam objects, newest first.
  Includes `publishStatus` + `publishAt` for the admin view.

#### `PATCH /api/exams/:id` (SUPER_ADMIN / ADMIN)
- **Body:** any of `{ "name", "label", "examDate", "subjects": [{ "name"|"subject", "fullMarks" }] }`.
  Replacing `subjects` upserts the given set; a subject is deleted
  only when it has NO marks yet — removing a subject that already has
  marks is rejected with
  `"…" বিষয়ের নম্বর ইতিমধ্যে দেওয়া হয়েছে — বিষয়টি সরানো যাবে না।`
- **Response `data`:** the updated exam object.

#### `POST /api/exams/:id/toggle` (SUPER_ADMIN / ADMIN)
- Flips `status` `active` <-> `disabled`.
- **Response `data`:** the updated exam object.

#### `POST /api/exams/:id/publish` (SUPER_ADMIN / ADMIN)
- **Body:** `{ "publishAt"?: "<ISO datetime>" | null }`. No `publishAt`
  (or a past time) = publish immediately (`publishStatus: "published"`,
  `publishAt: now`). A future `publishAt` = schedule it
  (`publishStatus: "scheduled"`); the result becomes visible
  automatically at that time. `publishAt` accepts an ISO datetime
  WITH an offset (`2026-12-15T10:00:00+06:00`, `…Z`) or a
  `YYYY-MM-DDTHH:mm` local string, interpreted as Asia/Dhaka (+06:00,
  no DST). Before confirming, completeness is REQUIRED: every active
  student of the class must have a mark for every subject — otherwise
  400 `সব নম্বর এখনো দেওয়া হয়নি — N জন ছাত্রের M টি বিষয়ের নম্বর বাকি আছে। সব নম্বর দেওয়ার পর প্রকাশ করা যাবে।`
  (teachers enter 0 for an absent student, so a missing row means
  genuinely not entered). An already-published exam cannot be
  re-scheduled to the future.
- **Response `data`:** the updated exam object.

#### `POST /api/exams/:id/publish-now` (SUPER_ADMIN / ADMIN)
- Publish immediately (same as `POST /publish` with no `publishAt`).
  Same completeness check.
- **Response `data`:** the updated exam object.

#### `PATCH /api/exams/:id/schedule` (SUPER_ADMIN / ADMIN)
- **Body:** `{ "publishAt": "<ISO datetime>" }` (required, must be a
  future time). Changes the scheduled time of a `scheduled` exam, or
  schedules a `draft` exam. Rejected once published:
  `ফলাফল ইতিমধ্যে প্রকাশ হয়েছে — প্রকাশের সময় আর বদলানো যাবে না।`
- **Response `data`:** the updated exam object.

#### `GET /api/exams/:id/marks` (SUPER_ADMIN / ADMIN)
- **Response `data`:** `{ "exam": { …exam object… }, "students": [{ "studentId", "name", "roll", "marks": { "<subject>": <number>|null } }] }`
  — every active student of the class in roll order, `null` = not yet
  entered.

#### `POST /api/exams/:id/marks` (SUPER_ADMIN / ADMIN)
- **Body:** `{ "marks": [{ "studentId", "subject", "marks" }] }` (a
  bare array is also accepted). Re-entry CORRECTS the mark. Validates:
  the student belongs to the exam's class, the subject is in the exam,
  `0 <= marks <= fullMarks`. Rejected when the exam is disabled:
  `এই পরীক্ষাটি বন্ধ আছে — নম্বর দেওয়া যাবে না।` The admin may
  correct marks even after publishing. One transaction.
- **Response `data`:** the same marks view as `GET …/marks`.

#### `GET /api/teacher/exams?className=` (teacher session)
- Exams for the teacher's classes (include `status` + `publishStatus`
  so the UI can lock disabled / published ones). `?className=` filters
  to one assigned class; 403 for a class that is not assigned.
- **Response `data`:** `{ "exams": [ { …exam object… } ] }`, newest first.

#### `GET /api/teacher/exams/:id/marks` (teacher session)
- Marks for that exam (teacher's class only; 403 otherwise). Same
  shape as the admin marks view.

#### `POST /api/teacher/exams/:id/marks` (teacher session)
- Same validation as the admin marks endpoint, plus the teacher-class
  scope and the publish gate: once published (or a scheduled time has
  passed) the teacher is rejected with
  `এই পরীক্ষার ফলাফল প্রকাশ হয়ে গেছে — আর নম্বর দেওয়া বা বদলানো যাবে না।`
- **Response `data`:** the same marks view as `GET …/marks`.

#### `GET /api/student/results` (student session)
- The student's OWN results only (resolved from the session, never
  from a client-supplied id). FULLY AUTO-DYNAMIC: reads exams +
  subjects + marks live from the database at open time — any exam the
  admin creates appears automatically, with its subjects and marks,
  with no code change and no new deploy. Only PUBLISHED exams of the
  student's own class are listed (draft, future-scheduled and disabled
  exams are hidden entirely).
- **Response `data`:** `{ "studentId", "className", "results": [{ "id", "type", "name", "className", "label", "examDate", "status", "subjects": [{ "subject", "fullMarks", "marks": <number>|null }], "totalObtained", "totalFull" }] }`,
  newest first. `marks: null` = not yet entered; `totalObtained`
  sums entered marks only, `totalFull` sums every subject's fullMarks.

#### `GET /api/student/results/:examId` (student session)
- One exam's detail for the print view (same own-record + published
  rules). 404 `পরীক্ষা পাওয়া যায়নি।` for a missing exam, another
  class's exam, a disabled exam, a draft exam, or a not-yet-published
  scheduled exam.
- **Response `data`:** one result object (same shape as one entry of
  `GET /api/student/results`).

### Health / root (extra, not part of the reference API)

- `GET /` → `{ ok:true, data:{ message:"QAP School Management API.", mode:"postgres" } }`
- `GET /api/health` → `{ ok:true, data:{ status:"ok", mode:"postgres" } }`

## Notes for the frontend agent

- Start the backend first (`backend/README` in `../README.md`): it must be
  running on port 4000 before the frontend dev server.
- The dashboard/ledger "current month" is the **server's** Dhaka date
  (2026-12-01 at build time). Pass `?month=YYYY-MM` explicitly when the UI
  lets the user pick a month; otherwise the server default is used.
- `GET /api/payments?month=2026-12` returns 4 rows in the seed, all voided
  December rows — the filter matches voided rows too.
  Use `void:false` / `status:""` client-side to show active only.
- Receipt `method` comes back in English (`Cash`/`bKash`/`Bank`) with
  `methodBn` alongside; the ledger/payment `method` stays as entered
  (`নগদ` etc.).
- `POST /api/routine` is the only routine write path; there is no
  per-cell endpoint. The UI must stage edits and send one diff.

## Deployment note (Vercel)
- The Vercel build MUST run `npx prisma generate` before `npm run build`:
  the generated Prisma Client is cached between deploys, so after any
  schema change `tsc` fails with "Property '…' does not exist on type
  'PrismaClient'" until the client is regenerated. The permanent build
  command should therefore be `npx prisma generate && npm run build`.
  (Migration 20261201201605_auth_roles was applied to Neon via a temporary
  build command that also ran `prisma migrate deploy`.)
