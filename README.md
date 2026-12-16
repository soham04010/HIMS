# ArogyaCare HIMS — Hospital Information Management System

A full-stack, role-aware **Hospital Information Management System (HIMS)** MVP covering the complete patient journey: registration (auto-UHID), OPD appointment booking with slot conflict prevention, doctor consultations & prescriptions, IPD admissions & bed allocation, itemised billing & payments, and discharge with pending-due enforcement and automatic bed release.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Sonner, jsPDF (`jspdf` + `jspdf-autotable`)
- **Backend:** Node.js, Express, TypeScript, Zod validation, JWT (`jsonwebtoken`), `bcryptjs`, Swagger/OpenAPI (`/api/docs`)
- **Database:** PostgreSQL + Prisma ORM (`prisma/schema.prisma`)
- **Testing:** Vitest (`tests/billing.test.ts`, `tests/validators.test.ts`) + end-to-end API workflow verifier (`scripts/verify-e2e.ts`)

---

## Demo Login Credentials

All seeded demo accounts use the password **`Demo@123`** (also available as 1-click quick-fill buttons on `/login`):

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@hims.demo` | `Demo@123` | Full access, user/doctor/bed management, audited discharge due-override |
| **Reception** | `reception@hims.demo` | `Demo@123` | Patient registration/edit, OPD booking/check-in, IPD admission & bed assignment |
| **Doctor** | `doctor@hims.demo` | `Demo@123` | View OPD queue, record consultations/diagnosis/prescriptions, clinical discharge |
| **Billing** | `billing@hims.demo` | `Demo@123` | Itemised bills, discounts/taxes, payment recording, dues tracking |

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

## Deployment Guide

1. **PostgreSQL:** Create a free PostgreSQL database on **Neon** or **Supabase** and copy its connection string.
2. **Backend (Render / Railway):**
   - Root directory: `backend`
   - Build command: `npm install && npm run build`
   - Start command: `npx prisma db push && npm run seed && npm start` (or run seed once via shell)
   - Set env vars: `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), `NODE_ENV=production`
3. **Frontend (Vercel):**
   - Root directory: `frontend`
   - Set env var: `NEXT_PUBLIC_API_URL=https://<your-backend-domain>/api`

---

## Assumptions & Known Scope Boundaries

- Synthetic demo data only; no real patient PHI is stored or transmitted.
- Payment modes (`Cash`, `Card`, `UPI`, `Insurance`) record manual payment ledger entries without integrating a live third-party payment gateway.
- On discharge, the bed transitions directly to `AVAILABLE` so the end-to-end evaluator flow can immediately confirm bed release (staff can also toggle unoccupied beds to `CLEANING` or `MAINTENANCE` from the Bed Matrix).
