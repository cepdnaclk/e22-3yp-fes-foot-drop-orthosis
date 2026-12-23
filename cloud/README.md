# StrideX Smart FES System — Clinician & Onboarding Web Application

Full-stack **Next.js (App Router, TypeScript, Tailwind CSS) + PostgreSQL (Prisma ORM)** web application designed for deployment on **Vercel.com**, serving both the **Doctor Workspace**, **Clinic Operator Onboarding Portal**, and **Patient Mobile App / Bluetooth (BLE) Backend APIs** from a single unified deployment.

## Key Features Implemented

### 1. Role-Based Access Control (RBAC)
- **Doctor Role (`/doctor`)**:
  - Views only assigned patients (`Doctor` isolation enforced on API & middleware).
  - Instant search by Patient ID (`SX-PT-XXXX`), Full Name, or Hardware Serial.
  - Longitudinal gait recovery charts (Recharts): Peak Dorsiflexion Angle (°), Step Cadence (steps/min), Stride Symmetry (%), 4-channel insole FSR strike sequence distribution, current-vs-dorsiflexion motor carryover overlay, and 5-minute unassisted baseline test logs.
  - Over-the-Air FES Prescription Editor with strict server-side parameter clamping (`10–60 mA`, `100–450 µs` highlighting `120–220 µs`, `15–50 Hz` highlighting `25–35 Hz`, and comfort min/max bounds), live biphasic charge-balanced trapezoidal waveform preview, and HMAC-SHA256 cryptographic signing.
  - Physiotherapy Exercise Assignment (preset foot-drop exercises mapped to Mobile App animated figures + custom exercises, `Wear StrideX` vs `Without Device`).
  - Delivered stimulation telemetry, fault alerts (`HIGH_IMPEDANCE`, `LOOSE_STRAP`, `MUSCLE_FATIGUE`, `BLE_DISCONNECT`), immutable prescription audit log, and **one-click PDF (jsPDF) & CSV clinical report export**.
  - Cannot create or modify user login credentials.
- **Operator Role (`/operator`)**:
  - Registers new patients with Full Name, Age, Affected Leg, searchable alphabetical **A–Z Doctor Dropdown**, StrideX hardware serial ID & BLE MAC binding, and initial Mobile App `username` + `temporary_password`.
  - Enters doctor-ordered initial starting pulse parameters (`created_by_role = OPERATOR_INITIAL`).
  - Cannot view clinical recovery analytics or edit prescriptions after registration.

### 2. Automatic Database Initialization & Seeding
- On first backend access (`/api/health`, `/api/auth/login`, `/api/doctors`, `/api/patients`, `/api/mobile/login`), `ensureDatabaseSeeded()` automatically populates demo Doctors, Clinic Operator, Patients, Prescriptions, Audit Logs, Exercises, Gait Sessions, and Fault Logs if the database is empty.

## Demo Credentials (Auto-Seeded)
- **Doctor 1**: `dr.anil` / `Doctor@123`
- **Doctor 2**: `dr.bijit` / `Doctor@123`
- **Clinic Operator**: `operator1` / `Operator@123`
- **Patient (Mobile API)**: `patient.arjun` / `Patient@123`

## Patient Mobile App & BLE Sync API Endpoints

All `/api/mobile/*` routes support CORS and Bearer JWT authentication (`Authorization: Bearer <token>`):

- `POST /api/mobile/login` — Authenticates patient with `username` & `password`; returns JWT token, `mustChangePassword`, bound `deviceSerial` / `bleMacAddress`, active signed prescription, and assigned exercises.
- `POST /api/mobile/password` — Updates temporary password on first mobile login.
- `GET /api/mobile/sync` — Fetches latest signed prescription (marks `syncedToMobile = true`) and active exercises for BLE ESP32 synchronization.
- `POST /api/mobile/sync` — Reports exercise completion (`{ exerciseId }`).
- `POST /api/mobile/sessions` — Uploads gait & stimulation telemetry collected from the StrideX ESP32 over Bluetooth, including 4-FSR percentages, dorsiflexion/cadence/symmetry, 5-min unassisted baseline flag, and fault alerts.

## Deploying to Vercel.com

1. Push this directory to a GitHub/GitLab/Bitbucket repository.
2. Import the repository in **Vercel** (`vercel.com`).
3. Connect a **PostgreSQL** database (e.g., **Neon**, **Supabase**, or **Vercel Storage Postgres**) so `DATABASE_URL` is set in Vercel Environment Variables.
4. Add environment variables in Vercel Project Settings:
   - `DATABASE_URL`
   - `JWT_SECRET` (random 64-char secret)
   - `PRESCRIPTION_SIGNING_SECRET` (random 64-char secret)
5. Vercel runs `npm run vercel-build` (`prisma generate && (prisma db push --skip-generate || true) && next build`) automatically.

## Local Development

```bash
cp .env.example .env
# Set DATABASE_URL & DIRECT_URL to your PostgreSQL instance
npm install
npx prisma db push
npm run dev
```
