# QAP School Management — Website

Quest Academy Pabna (অনুসন্ধানী শিক্ষালয় পাবনা), আদর্শ কোচিং বিভাগ —
Shibpur Bazar, Atgharia, Pabna. A standalone website rebuild of the QAP
school management app (fees, receipts, ledger, dues, routine, teachers,
expenses, reports). Bengali UI.

**Data is separate by design:** this website keeps its own PostgreSQL
database, seeded from the Sheet snapshot of 2026-11-29. It does **not**
sync with the Google Sheet or the Muse app.

## Stack

| Part | Tech |
|---|---|
| Backend | Express.js + TypeScript + Prisma, port **4000** (fixed) |
| Database | PostgreSQL 16 (local install; any hosted Postgres works too) |
| Frontend | Next.js 14 + TypeScript + Tailwind, port **3000** |

Backend API contract: [`backend/API.md`](backend/API.md) — the frontend
builds against that file.

## Project layout

```
qap-website/
├── README.md            # this file
├── backend/
│   ├── API.md           # full API contract (method, path, bodies, shapes, errors)
│   ├── package.json     # scripts: dev, build, start, prisma:migrate, prisma:seed
│   ├── tsconfig.json
│   ├── .env.example     # placeholders — copy to .env, never commit .env
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.ts          # resets the DB to the seed snapshot
│   │   ├── seed-data.json   # seed snapshot (Sheet data as of 2026-11-29)
│   │   └── migrations/      # `init` migration
│   ├── scripts/
│   │   └── setup-engines.sh # Prisma engine mirror setup (see below)
│   ├── prisma-mirror-cache/ # local Prisma engine binaries (gitignored, ~24 MB)
│   └── src/
│       ├── index.ts         # Express app, port 4000, CORS for :3000
│       ├── lib/             # helpers (Bengali, Dhaka dates, words), prisma client, serializers
│       ├── services/qap.ts  # ledger, receipt, routine guard, dashboard (ported from Code.gs / AI Studio service.js)
│       └── routes/          # one module per resource
└── frontend/                # Next.js app (see "Frontend" below)
```

## Run locally

### 1. PostgreSQL

Local (this VM, Ubuntu 24.04, PostgreSQL 16 — already installed):

```bash
sudo apt-get install -y postgresql
sudo pg_ctlcluster 16 main start
sudo -u postgres psql -c "CREATE USER qap_app WITH PASSWORD '<password>';"
sudo -u postgres psql -c "CREATE DATABASE qap_website OWNER qap_app;"
sudo -u postgres psql -c "ALTER USER qap_app CREATEDB;"   # needed for Prisma's shadow DB during migrate
```

### 2. Backend

```bash
cd backend
cp .env.example .env   # then set DATABASE_URL with the real password
npm install
# NOTE on this VM: Node's downloads from binaries.prisma.sh are reset by the
# egress proxy, so plain `npm install` fails in @prisma/engines postinstall
# and `prisma generate`/`migrate` fail the same way. The engine binaries are
# already cached in backend/prisma-mirror-cache/ and served locally:
bash scripts/setup-engines.sh   # starts the mirror on 127.0.0.1:8901 + runs prisma generate
npm run prisma:migrate          # prisma migrate dev (creates tables)
npm run prisma:seed             # load the seed snapshot (resets all tables)
npm run build                   # tsc
npm start                       # node dist/index.js — http://localhost:4000
# dev mode instead: npm run dev   (tsx watch src/index.ts)
```

Verify: `curl http://localhost:4000/api/health` →
`{"ok":true,"data":{"status":"ok","mode":"postgres"}}`, and
`curl http://localhost:4000/api/bootstrap` shows 1 student, 4 teachers,
83 subjects, 5 routine cells.

To restart the server later: `cd backend && npm start` (it must stay
running on port 4000 while the frontend is developed). The server does
**not** auto-restart after a VM reboot — restart PostgreSQL
(`sudo pg_ctlcluster 16 main start`) and the backend by hand.

### Environment variables (`backend/.env`)

| Var | Meaning |
|---|---|
| `DATABASE_URL` | `postgresql://qap_app:<password>@localhost:5432/qap_website?schema=public` |
| `PORT` | `4000` (fixed — the frontend relies on it) |
| `FRONTEND_ORIGIN` | CORS origins, comma-separated (default `http://localhost:3000,http://127.0.0.1:3000`) |
| `PRISMA_ENGINES_MIRROR` | Optional; `http://127.0.0.1:8901` on this VM (see the note above) |

No real credentials are committed anywhere in this repo (`.env` is
gitignored; `.env.example` has placeholders only).

## Pointing at a hosted PostgreSQL (Supabase / Neon / Railway)

1. Create the database in the provider and copy its connection string.
   It must accept direct TCP connections (not only a pooler) for
   `prisma migrate`.
2. In `backend/.env`, set `DATABASE_URL` to the hosted string, e.g.
   `postgresql://<user>:<password>@<host>:5432/<db>?schema=public`
   (Supabase: use the Session pooler host on port 5432, or the direct
   host; add `?sslmode=require` if the provider demands TLS).
3. `cd backend && npm run prisma:migrate && npm run prisma:seed && npm run build && npm start`.
4. No code changes are needed — the provider, port and host all come from
   `DATABASE_URL`. For a hosted deploy, set `PORT` from the platform if
   it assigns one, and update `FRONTEND_ORIGIN` to the deployed frontend
   origin. Keep the database credentials in the platform's secret store,
   never in the repo.

## Business rules (summary — full detail in `backend/API.md`)

- 12-month ledger (Jan–Dec); dues count only from the admission month
  through the current running month.
- A paid month has no collect option — the server refuses re-payment and
  overpayment in Bengali.
- Only head `Tuition Fee` / `বেতন` counts toward monthly tuition/dues.
- Receipt numbers auto-increment from the highest **active** receipt of
  the current year (after seed: next is 5). Receipts include the amount
  in English words.
- Routine period times are global (one start/end per period for all
  classes); a teacher-conflict guard blocks the same teacher in the same
  day+period in two classes.
- No PIN, no SMS sending, no attendance links, no Google Sheet sync.

## Frontend

Next.js 14 (App Router) + TypeScript + Tailwind CSS app in `frontend/`,
talking to the backend on `http://localhost:4000` per `backend/API.md`.
Bengali UI, light navy theme (`#1e3a5f` / `#16294a`), QAP logo in the
header and on receipts. No PIN lock, no SMS sending, no attendance links.

Pages: ড্যাশবোর্ড `/`, ছাত্রছাত্রী `/students` (+ detail `/students/[row]`
with the 12-month ledger), ফি আদায় `/collect`, বকেয়া তালিকা `/dues`,
আদায়ের ইতিহাস `/payments`, ফি রশিদ `/receipt/[no]` (A4 landscape,
Office/Student copies), ব্যয়ের হিসাব `/expenses` (PNG/JPEG receipt-photo
upload with review-then-save), শিক্ষক `/teachers` (incl. monthly salary),
রুটিন `/routine` (save-gated draft, global period times, teacher-conflict
guard), বিষয় ও শ্রেণি `/subjects`, রিপোর্ট `/reports`, সেটিংস `/settings`
(institute, fee setup, classes, SMS fields — SMS "not configured").

### Run the frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # already created; NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev                  # http://localhost:3000 (dev)
# or production:
npm run build
npm start                    # http://localhost:3000
```

The backend must be running on port 4000 first (see above); the
frontend calls it directly at `NEXT_PUBLIC_API_URL` (CORS allows
`http://localhost:3000`).

### Environment variables (`frontend/.env.local`)

| Var | Meaning |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend base URL, `http://localhost:4000` |

No real credentials are committed anywhere in this repo (`.env.local`
is gitignored; `.env.example` has the placeholder only).
