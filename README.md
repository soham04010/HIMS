# ArogyaCare HIMS — Hospital Information Management System

A full-stack, role-aware **Hospital Information Management System (HIMS)** MVP covering the complete patient journey: registration (auto-UHID), OPD appointment booking with slot conflict prevention, doctor consultations & prescriptions, IPD admissions & bed allocation, itemised billing & payments, and discharge with pending-due enforcement and automatic bed release.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Sonner, jsPDF (`jspdf` + `jspdf-autotable`)
- **Backend:** Node.js, Express, TypeScript, Zod validation, JWT (`jsonwebtoken`), `bcryptjs`, Swagger/OpenAPI (`/api/docs`)
- **Database:** PostgreSQL + Prisma ORM (`prisma/schema.prisma`)
- **Testing:** Vitest (`tests/billing.test.ts`, `tests/validators.test.ts`) + end-to-end API workflow verifier (`scripts/verify-e2e.ts`)

---

## Demo / Reviewer Login Credentials

All seeded accounts use the password **`Demo@123`** (sign in at `/login`; roles are fetched automatically from the database):

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@hims.demo` | `Demo@123` | Full access, user/doctor/bed management, audit trail & discharge due-override |
| **Reception** | `reception@hims.demo` | `Demo@123` | Patient registration/edit, OPD booking/check-in, IPD admission & bed assignment |
| **Doctor** | `doctor@hims.demo` | `Demo@123` | View OPD queue, record consultations/diagnosis/prescriptions, clinical discharge |
| **Billing** | `billing@hims.demo` | `Demo@123` | Itemised bills, discounts/taxes, payment recording, dues tracking |

> Staff can also self-register new `RECEPTION`, `DOCTOR`, or `BILLING` accounts at `/register` (`ADMIN` self-registration is blocked for security).

---

## Local Setup Instructions

### Prerequisites
- Node.js 20+
- PostgreSQL 15+ (or Docker Desktop to run the included `docker-compose.yml`)

### 1. Start PostgreSQL
Either point `backend/.env` to your local/cloud PostgreSQL instance, or start the bundled Docker container:

```bash
docker compose up -d
```

### 2. Configure Environment Variables

**Backend (`backend/.env`):** copy `backend/.env.example` to `backend/.env`:
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/hims_db?schema=public"
JWT_SECRET="replace-with-a-strong-64-char-random-secret"
JWT_EXPIRES_IN="7d"
CLIENT_URL="http://localhost:3000"
```

**Frontend (`frontend/.env.local`):** copy `frontend/.env.example` to `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL="http://localhost:5000/api"
```

### 3. Install, Push Schema, Seed & Run Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run seed
npm run dev
```

- Backend API runs on `http://localhost:5000`
- Interactive Swagger/OpenAPI docs run on `http://localhost:5000/api/docs`

### 4. Install & Run Frontend

```bash
cd frontend
npm install
npm run dev
```

- Frontend runs on `http://localhost:3000`

### 5. Run Verification & Tests

```bash
cd backend
npm run typecheck
npm test

# With backend server running + seeded DB:
npx tsx scripts/verify-e2e.ts
```

---

## Key API Endpoints

Interactive OpenAPI documentation is available at **`GET /api/docs`** and a Postman collection is provided at [`HIMS.postman_collection.json`](./HIMS.postman_collection.json).

- `POST /api/auth/login`, `POST /api/auth/register` *(non-Admin roles only)*, `GET /api/auth/me`
- `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id/toggle`, `GET /api/audit-logs` *(Admin)*
- `GET /api/dashboard`
- `GET /api/patients`, `GET /api/patients/:id`, `POST /api/patients`, `PUT /api/patients/:id`
- `GET /api/doctors`, `POST /api/doctors`, `PUT /api/doctors/:id`
- `GET /api/appointments`, `POST /api/appointments`, `PATCH /api/appointments/:id/status`
- `GET /api/consultations/appointment/:appointmentId`, `POST /api/consultations` *(Doctor / Admin)*
- `GET /api/beds`, `POST /api/beds`, `PATCH /api/beds/:id/status`
- `GET /api/admissions`, `GET /api/admissions/:id`, `POST /api/admissions`
- `GET /api/bills`, `GET /api/bills/:id`, `POST /api/bills`, `POST /api/bills/:id/items`, `DELETE /api/bills/:id/items/:itemId`, `PATCH /api/bills/:id`, `POST /api/bills/:id/payments`
- `GET /api/discharges`, `POST /api/discharges`

---

## Core Integrity & Business Rules Implemented

1. **Auto-generated UHID & Bill Numbers:** Atomic sequence counters (`UHID-YYYY-0001`, `BILL-YYYY-0001`).
2. **Duplicate Booking Prevention:** Server rejects (`409 Conflict`) booking an appointment for the same doctor, date, and time slot if an active (non-cancelled) booking already exists.
3. **Atomic Bed Allocation:** Admissions run inside a Prisma transaction (`updateMany` where `status = AVAILABLE`) so two concurrent requests can never double-allocate the same bed.
4. **Server-Side Billing Calculation:** Subtotal, discount clamping, tax %, grand total, paid amount, balance, and payment status (`UNPAID`, `PARTIALLY_PAID`, `PAID`) are computed atomically on the backend.
5. **Discharge Due Gate & Audited Override:** Finalizing discharge blocks (`400`) when any linked bill has a positive balance unless an `ADMIN` supplies `overrideDue: true` with an `overrideReason`, which is recorded in `AuditLog`. Successful discharge atomically marks the admission `DISCHARGED` and returns the bed to `AVAILABLE`.

---

## Deployment Guide (Neon PostgreSQL + Render + Vercel)

1. **PostgreSQL Database (Neon):**
   - Create a free project on [Neon](https://neon.tech) and copy the pooled/direct PostgreSQL `DATABASE_URL` (with `?sslmode=require`).
2. **Backend API (Render Web Service):**
   - Connect your GitHub repository and set **Root Directory** to `backend`.
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npx prisma db push && npm run seed:prod && npm start`
   - **Environment Variables:**
     - `NODE_ENV=production`
     - `DATABASE_URL=<your-neon-postgresql-url>`
     - `JWT_SECRET=<generate-a-long-random-string>`
     - `JWT_EXPIRES_IN=7d`
     - `CLIENT_URL=http://localhost:3000,https://<your-vercel-domain>.vercel.app`
3. **Frontend (Vercel):**
   - Import the same GitHub repository on [Vercel](https://vercel.com) and set **Root Directory** to `frontend`.
   - **Environment Variable:**
     - `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com/api`
   - Deploy, then add your live Vercel URL to `CLIENT_URL` on Render so CORS allows browser requests.

---

## Assumptions & Known Scope Boundaries

- Synthetic demo data only; no real patient PHI is stored or transmitted.
- Payment modes (`Cash`, `Card`, `UPI`, `Insurance`) record manual payment ledger entries without integrating a live third-party payment gateway.
- On discharge, the bed transitions directly to `AVAILABLE` so the end-to-end evaluator flow can immediately confirm bed release (staff can also toggle unoccupied beds to `CLEANING` or `MAINTENANCE` from the Bed Matrix).
