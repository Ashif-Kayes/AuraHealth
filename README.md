# AuraHealth — Aesthetic Personal Health Intelligence & Telemedicine Suite

A production-grade digital healthcare platform engineered with **Next.js (App Router)**, **Tailwind CSS**, **Prisma ORM (SQLite / PostgreSQL)**, **WebRTC Telemedicine**, **Recharts**, and **jsPDF**. Designed for seamless web execution and **Google Play Store packaging** via Capacitor / TWA.

---

## 🌟 Key Highlights & Feature Matrix

### 🩺 Module A: Patient Health Dashboard
* **Interactive SVG Anatomical Body Map (FR-05, NFR-17):** Clickable human body regions (Head, Chest, Abdomen, Skin, Spine, ENT) providing primary medical triage guidance, symptom tagging, and instant doctor specialty matching.
* **Dynamic Vital Tracker & Trend Analytics (FR-03, FR-04):** Real-time logging of Blood Pressure (Systolic/Diastolic), Blood Glucose, Body Weight, and Heart Rate with chronological Recharts trend lines.
* **Encrypted Medical Vault & Digital Timeline (FR-06, NFR-07, NFR-09):** Chronological timeline of lab reports, diagnostic scans, and prescriptions with strict mime-type allowlists and size limits.

### 🏥 Module B: Smart Telemedicine & Appointment Engine
* **Doctor Finder with Multi-Filter Search (FR-07, FR-15):** Filter by medical department/specialty, consultation fee limit, minimum ratings, and availability. Displays official BMDC Verified Badges.
* **Conflict-Free Slot Booking (FR-08, NFR-03):** Prevents double-booking collisions with atomic database verification and audit logging.
* **Encrypted WebRTC Video Consultation & Live Chat (FR-09):** Low-latency peer-to-peer browser/app video call with in-session messaging and connection status indicators.
* **Fast-Typing E-Prescription Builder & PDF Engine (FR-10, FR-11):** Doctors generate structured digital prescriptions with multi-medicine regimens, automatically archived in the patient's vault with downloadable official PDFs.

### 💊 Module C: Routine Tracker
* **Medication Pill-Box (FR-12, NFR-18):** Color-coded drawer-style cards, dosage tracking, adherence confirmation, and audio/browser notification alerts.

### 🛡️ Module D: Admin Governance Portal
* **BMDC Verification Workflow (FR-13, FR-14):** Self-registration for physicians with BMDC registration numbers starting in `PENDING` status. Admin review and approval workflow with audit logging (NFR-15).
* **Doctor & Clinic Analytics (FR-16):** Weekly patient volume breakdown and revenue charts.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
* **Node.js**: v18.0.0 or higher (v20+ recommended)
* **npm**: v9.0.0 or higher

### 2. Installation
```bash
npm install
```

### 3. Database Initialization & Seeding
```bash
# Push schema to SQLite database (dev.db)
npx prisma db push

# Seed 13 realistic Bangladeshi doctors, Admin, Patient, vitals, and pill schedules
node prisma/seed.js
```

### 4. Running the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔑 Pre-Configured Test Accounts

| Role | Email | Password | Access Highlights |
| :--- | :--- | :--- | :--- |
| **Patient** | `patient@aurahealth.com` | `password123` | Vitals charts, Body Map, Doctor booking, Pill-Box, Vault |
| **Doctor** | `dr.rashid@aurahealth.com` | `password123` | Teleconsultation video room, E-Prescription builder |
| **Admin** | `admin@aurahealth.com` | `admin123` | BMDC verification review, approve/reject doctor profiles, analytics |

---

## 📱 Google Play Store Android Build Setup

This repository includes `capacitor.config.json` and `public/manifest.json` for Android release packaging:
```bash
# 1. Add Android platform
npx cap add android

# 2. Build Next.js export & copy assets
npm run build
npx cap copy

# 3. Open in Android Studio to generate signed APK/AAB for Play Store
npx cap open android
```

---

## ⚖️ Compliance & Medical Safety Notice (NFR-17)
The symptom triage advice and vital trend analytics provided by AuraHealth are for preliminary guidance and educational reference only. They do not substitute professional medical diagnosis or emergency care.
