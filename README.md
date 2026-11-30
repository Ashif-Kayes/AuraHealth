# 🏥 AuraHealth — Aesthetic Personal Health Intelligence & Telemedicine Suite

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-18.3-blue?style=for-the-badge&logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![WebRTC](https://img.shields.io/badge/WebRTC-PeerJS-333333?style=for-the-badge&logo=webrtc)](https://peerjs.com/)

**AuraHealth** is a modern, production-grade digital clinic and personal health intelligence platform. Inspired by the clean, minimal aesthetic of Apple Health and advanced fintech dashboards, it unites real-time patient biomarker tracking, WebRTC telemedicine, digital e-prescriptions, hospital ICU bed tracking with live GPS distance, 24/7 rapid emergency care, and AI-powered diagnostic report interpretation.

---

## 📑 Table of Contents

- [🌟 Key Platform Capabilities](#-key-platform-capabilities)
- [📦 Installation & Local Setup Guide](#-installation--local-setup-guide)
  - [1. Prerequisites](#1-prerequisites)
  - [2. Clone the Repository](#2-clone-the-repository)
  - [3. Install Dependencies](#3-install-dependencies)
  - [4. Environment Variables](#4-environment-variables)
  - [5. Database Initialization & Seeding](#5-database-initialization--seeding)
  - [6. Start the Application](#6-start-the-application)
- [🔑 Pre-Configured Demo Accounts](#-pre-configured-demo-accounts)
- [📚 Full Documentation Suite](#-full-documentation-suite)
- [📱 Mobile App Packaging (Android APK / PWA)](#-mobile-app-packaging-android-apk--pwa)
- [📂 Project Directory Structure](#-project-directory-structure)
- [🛡️ Security, Privacy & Compliance (NFR-17)](#️-security-privacy--compliance-nfr-17)
- [👨‍💻 Author & Repository](#-author--repository)

---

## 🌟 Key Platform Capabilities

### 1. 🩺 Patient Health Canvas & Dynamic Vitals
* **Interactive Anatomical Body Map:** Clickable vector body canvas (Head, Chest, Abdomen, Spine, Limbs) providing instant symptom guidance, triage urgency, and relevant specialist matching.
* **Dynamic Biomarker Analytics:** Log Blood Pressure (Systolic/Diastolic), Blood Glucose, Body Weight, and Resting Heart Rate with interactive, chronological Recharts trend lines.
* **Encrypted Medical Vault:** Categorized digital timeline (Prescriptions, Lab Reports, Discharge Summaries) with integrated browser report viewer.

### 2. 🏥 Smart Telemedicine & Doctor Discovery Engine
* **Multi-Filter Specialist Search:** Filter certified practitioners by medical department, maximum consultation fee (BDT), minimum rating (★), and hospital affiliation.
* **Conflict-Free Slot Booking:** Atomic slot reservation that prevents double-booking collisions with automated telemedicine room creation.
* **Peer-to-Peer WebRTC Video Call & Live Chat:** HD browser-to-browser encrypted video consultation, mic/camera controls, screen sharing, and real-time DataChannel chat powered by Google STUN servers.
* **E-Prescription Builder & PDF Engine:** Fast-typing clinical prescription builder with multi-drug regimens, auto-saved to the patient's vault with server-side downloadable official PDFs.

### 3. 🚨 Emergency Hospital Bed Radar & Pre-Arrival Hold
* **Live ICU/CCU Bed Availability:** Real-time monitoring of ICU (with ventilator), CCU, NICU, HDU, and general beds across major hospitals.
* **Dynamic GPS Distance & Travel ETA:** Automatic Haversine formula calculation computing exact geodesic distance (in km) and ambulance travel time from the patient's live coordinates.
* **30-Minute Priority Bed Hold:** Emergency reservation token with synchronized 30-minute countdown timer and one-click Google Maps GPS navigation to the hospital gate.

### 4. 🪪 Digital Emergency Medical ID Card
* **Paramedic QR Code Passport:** High-contrast QR code detailing Blood Group, Emergency SOS Contacts, Chronic Allergies, and Organ Donor status.
* **Zero-Login Emergency Access:** First responders can scan the QR code to view critical life-saving medical data without requiring platform credentials.

### 5. 🆘 24/7 Rapid Emergency Care & SOS Broadcast
* **1-Tap Emergency Panic Button:** Activates a dual-tone audio siren and broadcasts live GPS coordinates via pre-formatted WhatsApp and SMS messages.
* **Emergency Blood Donor Radar:** Voluntary donor search by blood group (A+, B+, AB+, O+) and urgent blood request network.

### 6. 💊 E-Pharmacy & Generic Medicine Price Comparator
* **Certified Medicine Store:** Search thousands of pharmaceutical items by brand or generic name with shopping cart and prescription upload.
* **Generic Drug Comparator:** Enter expensive brand-name medications (e.g. Napa, Sergel, Seclo) and view DGDA-approved bio-equivalent alternatives with exact monetary savings in BDT (30% - 60% cheaper).

### 7. 🔬 Home Diagnostics & AI Lab Report Explainer
* **Home Sample Collection Booking:** Book certified phlebotomists for doorstep blood and specimen collection for major pathology tests.
* **AI Report Explainer:** Translates complex diagnostic lab sheets (Cholesterol, Liver enzymes, Blood counts) into plain conversational Bengali and English with personalized dietary advice.

### 8. ⏰ Routine Medication Pill-Box
* **Time-Segmented Drawers:** Morning, Noon, Evening, and Night pill organizers.
* **Adherence Confirmation:** "Take Dose" tracking with Web Audio API chime sound confirmation.

### 9. 🛡️ Admin Governance & Physician Verification
* **BMDC Compliance Workflow:** Verify doctor credentials against the official BMDC registry; toggle status between `VERIFIED` and `REJECTED`.
* **Clinic Analytics & Audit Trails:** Real-time Recharts tracking weekly consultations, platform revenue, and immutable audit logs.

---

## 📦 Installation & Local Setup Guide

Follow these steps to clone and run AuraHealth on your local machine:

### 1. Prerequisites
Ensure you have the following installed:
* **Node.js**: `v18.17.0` or higher (`v20.x` recommended) — [Download Node.js](https://nodejs.org/)
* **Git**: [Download Git](https://git-scm.com/)
* **npm**: `v9.x` or higher (bundled with Node.js)

---

### 2. Clone the Repository
Open your terminal (PowerShell, Command Prompt, or Bash) and clone the repository:

```bash
# Clone the repository
git clone https://github.com/Ashif-Kayes/AuraHealth.git

# Navigate into the project directory
cd AuraHealth
```

---

### 3. Install Dependencies
Install all required project packages:

```bash
npm install
```

---

### 4. Environment Variables
Create a local environment configuration file by copying `.env.example`:

```bash
# On Windows (PowerShell):
Copy-Item .env.example .env.local

# On macOS / Linux:
cp .env.example .env.local
```

Open `.env.local` in your editor and configure your environment variables:
```env
DATABASE_URL="file:./prisma/dev.db"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
JWT_SECRET="your-super-secret-jwt-key"

# Email Verification (Gmail SMTP)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-gmail-app-password"
EMAIL_FROM="AuraHealth <noreply@aurahealth.com>"
```

---

### 5. Database Initialization & Seeding
Initialize the SQLite database with Prisma ORM and seed it with realistic medical data (Bangladeshi specialist doctors, patient vitals, hospitals, medicines, and diagnostic tests):

```bash
# 1. Generate Prisma Client
npx prisma generate

# 2. Push database schema
npx prisma db push

# 3. Seed demo accounts, doctors, hospitals, medicines, and vitals
node prisma/seed.js
node prisma/seed-pharmacy.js
node prisma/seed-diagnostics.js
```

---

### 6. Start the Application
Run the Next.js development server:

```bash
npm run dev
```

Open your browser and navigate to:
👉 **`http://localhost:3000`**

To create an optimized production build:
```bash
npm run build
npm run start
```

---

## 🔑 Pre-Configured Demo Accounts

For instant testing and evaluation, the database is pre-seeded with accounts across all three platform roles.  
Default password for all demo accounts: **`password123`**

| Role | Name | Email | Password | Primary Features to Test |
| :--- | :--- | :--- | :--- | :--- |
| **PATIENT** | Tanvir Hasan | `patient@aurahealth.com` | `password123` | Vitals trend charts, Body Map, Doctor Booking, Video Call, Medical Vault, Pill-Box, Emergency ID |
| **DOCTOR** | Prof. Dr. M. A. Rashid | `dr.rashid@aurahealth.com` | `password123` | Cardiologist Portal, Teleconsultation room, E-Prescription builder, Consultation history |
| **DOCTOR** | Dr. Tabassum Kabir | `sanjidaakter2310@gmail.com` | `password123` | Neurologist Portal, Availability & Fee settings (`/doctor/profile`), WebRTC Calling |
| **ADMIN** | Ashif Kayes | `ashifsarkar28@gmail.com` | `password123` | BMDC Verification Queue (`/admin`), Doctor Approvals/Rejections, Revenue & Clinic Analytics |

---

## 📚 Full Documentation Suite

Detailed architectural and user documentation is located in the **`docs/`** directory:

* **[🌟 Beginner Quick-Start Guide (`docs/BEGINNER_QUICK_START.md`)](file:///d:/ip%20project/docs/BEGINNER_QUICK_START.md):** 5-minute step-by-step walkthrough in plain language explaining exactly how to run and test every feature.
* **[🧪 Testing & Evaluation Manual (`docs/TESTING_AND_USER_GUIDE.md`)](file:///d:/ip%20project/docs/TESTING_AND_USER_GUIDE.md):** Detailed module-by-module test cases (1 to 14), input values, expected outputs, and concurrency/security test cases.
* **[📖 Feature Documentation (`docs/FEATURE_DOCUMENTATION.md`)](file:///d:/ip%20project/docs/FEATURE_DOCUMENTATION.md):** Comprehensive technical specifications of all 14 platform modules, data models, and clinical workflows.
* **[📋 Documentation Index (`docs/README.md`)](file:///d:/ip%20project/docs/README.md):** High-level overview and index of all project documentation.

---

## 📱 Mobile App Packaging (Android APK / PWA)

AuraHealth is fully PWA-compliant and configured with **Capacitor** for deployment to the Google Play Store:

```bash
# 1. Build Next.js static export
npm run build

# 2. Add Android native platform (first-time setup)
npx cap add android

# 3. Sync web assets with native project
npx cap sync android

# 4. Open in Android Studio to build signed APK / AAB
npx cap open android
```

---

## 📂 Project Directory Structure

```text
AuraHealth/
├── docs/                               # Comprehensive project documentation
│   ├── README.md                       # Documentation index
│   ├── BEGINNER_QUICK_START.md         # 5-minute user walkthrough
│   ├── FEATURE_DOCUMENTATION.md        # Technical feature specifications
│   └── TESTING_AND_USER_GUIDE.md       # Step-by-step test manual
├── prisma/                             # Database schema and seed scripts
│   ├── schema.prisma                   # Relational database models (SQLite / PostgreSQL)
│   ├── seed.js                         # Core users, doctors, and vitals seed
│   ├── seed-pharmacy.js                # Medicine catalog seed
│   └── seed-diagnostics.js             # Pathology lab test seed
├── public/                             # Static assets, mock PDFs, and icons
├── src/
│   ├── app/                            # Next.js 14 App Router routes
│   │   ├── admin/                      # BMDC verification & platform analytics
│   │   ├── api/                        # RESTful backend API routes
│   │   │   ├── admin/                  # Doctor verification & analytics endpoints
│   │   │   ├── appointments/           # Slot booking & availability endpoints
│   │   │   ├── auth/                   # Login, register & email OTP verification
│   │   │   ├── diagnostics/            # Lab bookings & AI explainer API
│   │   │   ├── emergency/              # SOS alerts, blood donors & requests
│   │   │   ├── hospitals/              # Live ICU/CCU bed radar & GPS distance
│   │   │   ├── pharmacy/               # Medicine catalog & generic comparator
│   │   │   ├── prescriptions/          # E-Prescription builder & PDF generator
│   │   │   ├── routine/                # Medication pill-box schedule API
│   │   │   └── vault/                  # Medical records & document storage API
│   │   ├── consult/[appointmentId]/    # WebRTC HD video consultation room
│   │   ├── dashboard/                  # Patient & Doctor dynamic dashboards
│   │   ├── diagnostics/                # Home sample booking & AI report explainer
│   │   ├── doctor/profile/             # Doctor schedule & fee management
│   │   ├── doctors/                    # Multi-filter doctor discovery & booking
│   │   ├── emergency/                  # 24/7 SOS broadcast & blood bank
│   │   ├── followup/                   # Post-consultation doctor chat & AI triage
│   │   ├── hospitals/                  # Live bed occupancy radar & bed hold
│   │   ├── medical-id/[id]/            # Public emergency medical ID QR passport
│   │   ├── pharmacy/                   # Online pharmacy & generic price comparator
│   │   ├── prescriptions/              # E-Prescriptions & PDF viewer
│   │   └── routine/                    # Medication pill-box routine tracker
│   ├── components/                     # Reusable UI & clinical components
│   │   ├── BodyMap.tsx                 # Interactive anatomical vector body map
│   │   ├── DigitalMedicalIdModal.tsx   # Emergency QR medical ID modal
│   │   ├── Navbar.tsx                  # Role-aware glassmorphic navigation bar
│   │   ├── PillBox.tsx                 # Daily medication drawers & chime sound
│   │   ├── VideoConsultation.tsx       # WebRTC peer-to-peer video & chat engine
│   │   └── VitalTracker.tsx            # Vitals entry & Recharts trend lines
│   └── lib/                            # Shared utilities, Prisma client, types
│       ├── auth.ts                     # Password hashing & session cookies
│       ├── mailer.ts                   # Nodemailer SMTP email service
│       ├── prisma.ts                   # Singleton Prisma client instance
│       └── types.ts                    # TypeScript interface definitions
├── capacitor.config.json               # Mobile wrapper configuration
├── package.json                        # Node.js dependencies and scripts
└── tailwind.config.js                  # Custom glassmorphic & neon styling
```

---

## 🛡️ Security, Privacy & Compliance (NFR-17)

* **Password Protection (NFR-05):** Passwords are cryptographically salted and hashed using `bcryptjs`. No plaintext passwords are ever stored.
* **Role-Based Access Control (NFR-06):** Strict authorization checks verify patient, doctor, and admin privileges on every protected API route.
* **Medical Privacy (NFR-07):** Patient medical vault records, prescriptions, and diagnostic reports are strictly isolated and accessible only to the authenticated patient and authorized attending physicians.
* **Concurrency Protection (NFR-03):** Telehealth appointment slot booking uses atomic transaction checks to prevent double-booking collisions.
* **Medical Disclaimer Notice (NFR-17):** Health trend analytics, anatomical body-map guidance, and AI report explanations are for educational reference and preliminary triage only. They do not constitute official clinical diagnosis or replace emergency medical intervention.

---

## 👨‍💻 Author & Repository

* **Lead Developer:** [Ashif-Kayes](https://github.com/Ashif-Kayes)
* **GitHub Repository:** [https://github.com/Ashif-Kayes/AuraHealth](https://github.com/Ashif-Kayes/AuraHealth)
* **License:** MIT License — Open for academic, personal, and clinical software development.
